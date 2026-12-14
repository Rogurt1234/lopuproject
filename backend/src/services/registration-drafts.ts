import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { Device, OnboardingDraft, Prisma } from '@prisma/client';
import {
  draftAction,
  draftIdSchema,
  draftLayout,
  draftPreview,
  draftStep,
  draftStepChange,
  draftStepData,
  draftTokenSchema,
} from '../api/registration-drafts.js';
import { orderedFavourites } from '../api/stop-picker.js';
import { screenSchema } from '../api/device-types.js';
import { db } from '../db/client.js';
import { AppError } from '../lib/errors.js';
import { logger } from '../logger.js';
import { secretToken, tokenHash } from './account-security.js';
import {
  announcePhoneClaim,
  attachPhoneDevice,
  boundPhoneSetup,
  lockDevice,
  phoneHash,
  setupDetails,
} from './phone-setup.js';
import { publishDeviceStream } from './stream.js';
import {
  defaultPreferences,
  getPreferences,
  normalizePreferences,
  persistPreferencesTransaction,
} from './preferences.js';
import { openIntegration, sealIntegration } from './integration-crypto.js';
import {
  calendarPreview,
  fetchDraftCalendar,
  promoteDraftCalendar,
  readDraftCalendar,
  writeDraftCalendar,
} from './draft-calendars.js';
import { onboardingPreview } from './onboarding-preview.js';
import { batchDepartures } from './transport-live.js';
import { getWeather, weatherDataSchema } from './weather.js';

const lifetime = 24 * 3600000;
const expired = () =>
  new AppError(404, 'DRAFT_NOT_FOUND', 'The registration draft is unavailable.');
const draftHash = (token: string) => tokenHash('onboarding:draft:' + token);
const addressScope = (id: string) => 'onboarding-draft:' + id + ':address';
type Step = z.infer<typeof draftStep>;
type Input = z.infer<typeof draftStepChange>;
const selections = z.object(draftStepData).partial();
const progressSchema = z.partialRecord(
  draftStep,
  z.object({
    startedAt: z.number(),
    completed: z.boolean(),
    skipped: z.boolean(),
    latest: draftAction,
  }),
);

async function lockDraft(tx: Prisma.TransactionClient, id: string, token: string) {
  const rows = await tx.$queryRaw<{ id: string }[]>`
    SELECT id FROM "OnboardingDraft" WHERE id = ${id}::uuid AND "tokenHash" = ${draftHash(token)}
      AND "expiresAt" > (CURRENT_TIMESTAMP AT TIME ZONE 'UTC') FOR UPDATE`;
  if (!rows.length) throw expired();
  return tx.onboardingDraft.findUniqueOrThrow({ where: { id } });
}

async function notifyDraft(
  device: Device,
  id: string,
  step: 'draft_created' | 'draft_updated',
  at = new Date(),
) {
  await publishDeviceStream(
    'setup.progress',
    {
      deviceId: device.id,
      generation: device.generation,
      updatedAt: at.toISOString(),
      step,
      draftId: id,
    },
    device.id,
    device.generation,
  ).catch(() => logger.warn({ deviceId: device.id }, 'Draft preview event delivery failed'));
}

function stillLinked(draft: OnboardingDraft, device: Device | null) {
  return Boolean(
    device &&
      !device.ownerId &&
      draft.deviceId === device.id &&
      draft.generation === device.generation &&
      draft.bootId === device.setupBootId &&
      draft.setupPhoneHash === device.setupPhoneHash &&
      +(device.setupPhoneUntil ?? 0) > Date.now(),
  );
}

export async function createDraft(phone?: string) {
  const id = randomUUID(),
    token = secretToken(),
    expiresAt = new Date(Date.now() + lifetime);
  const device = await db.$transaction(async (tx) => {
    const binding = phone ? await boundPhoneSetup(tx, phoneHash(phone)) : null;
    await tx.onboardingDraft.create({
      data: {
        id,
        tokenHash: draftHash(token),
        expiresAt,
        deviceId: binding?.device.id,
        setupPhoneHash: binding?.device.setupPhoneHash,
        generation: binding?.device.generation,
        bootId: binding?.device.setupBootId,
      },
    });
    return binding?.device;
  });
  if (device) await notifyDraft(device, id, 'draft_created');
  return { draftId: id, draftToken: token };
}

export async function readDraft(id: string, secret: unknown, deviceId?: string) {
  const token = draftTokenSchema.safeParse(secret);
  if (!draftIdSchema.safeParse(id).success || (!token.success && !deviceId)) throw expired();
  const row = await db.onboardingDraft.findFirst({
    where: {
      id,
      expiresAt: { gt: new Date() },
      ...(deviceId ? { deviceId } : { tokenHash: draftHash(token.data!) }),
    },
    include: { device: true },
  });
  if (!row || (deviceId && !stillLinked(row, row.device))) throw expired();
  return row;
}

function preferencePatch(row: OnboardingDraft) {
  const answers = selections.parse(row.answers);
  const patch: Record<string, unknown> = {
    ...answers,
    ...(answers.location && row.addressSecret
      ? {
          location: {
            ...answers.location,
            homeAddress: z.string().parse(openIntegration(row.addressSecret, addressScope(row.id))),
          },
        }
      : {}),
    ...(answers.transport
      ? { transport: { favouriteStops: answers.transport.favourites.map(({ stopId }) => stopId) } }
      : {}),
    ...(answers.display
      ? { display: { theme: answers.display.theme, language: answers.display.language } }
      : {}),
    ...(answers.display?.panels
      ? { features: { enabled: answers.display.panels, hidden: [] } }
      : {}),
  };
  delete patch.calendar;
  return { patch, selection: answers.transport };
}

async function updateDraft(
  id: string,
  token: string,
  step: Step,
  input: Input,
  calendarSecret?: string,
) {
  const result = await db.$transaction(async (tx) => {
    const row = await lockDraft(tx, id, token);
    const now = new Date();
    const progress = progressSchema.parse(row.progress);
    const previous = progress[step];
    const status = input.action;
    const started = previous ? 0 : 1;
    const completed = status === 'completed' && !previous?.completed ? 1 : 0;
    const skipped = status === 'skipped' && !previous?.skipped ? 1 : 0;
    const elapsed = BigInt(
      (completed || skipped) && !previous?.completed && !previous?.skipped
        ? +now - (previous?.startedAt ?? +now)
        : 0,
    );
    if (started || completed || skipped)
      await tx.onboardingFunnel.upsert({
        where: { step },
        create: { step, started, completed, skipped, totalDurationMs: elapsed },
        update: {
          started: { increment: started },
          completed: { increment: completed },
          skipped: { increment: skipped },
          totalDurationMs: { increment: elapsed },
        },
      });
    progress[step] = {
      startedAt: previous?.startedAt ?? +now,
      latest: status,
      completed: Boolean(previous?.completed || completed),
      skipped: Boolean(previous?.skipped || skipped),
    };
    const answers: Record<string, unknown> = selections.parse(row.answers);
    let addressSecret = row.addressSecret;
    if (status === 'skipped') {
      delete answers[step];
      if (step === 'calendar') calendarSecret = undefined;
      if (step === 'location') addressSecret = null;
    } else if (input.action === 'completed') {
      const data = draftStepData[step].parse(input.data);
      if (step === 'location') {
        const { homeAddress, ...location } = draftStepData.location.parse(data);
        addressSecret = homeAddress ? sealIntegration(homeAddress, addressScope(id)) : null;
        answers.location = location;
      } else {
        if (step === 'calendar' && !calendarSecret && !row.calendarSecret)
          throw new AppError(
            400,
            'VALIDATION_ERROR',
            'Test a calendar link before completing this step.',
          );
        answers[step] = data;
      }
    }
    const updated = await tx.onboardingDraft.update({
      where: { id },
      data: {
        answers: selections.parse(answers),
        progress,
        addressSecret,
        calendarSecret: step === 'calendar' && status === 'skipped' ? null : calendarSecret,
        revision: { increment: 1 },
      },
      include: { device: true },
    });
    if (status === 'completed' && step !== 'calendar')
      await normalizePreferences(await defaultPreferences(), preferencePatch(updated).patch, true);
    return updated;
  });
  if (stillLinked(result, result.device))
    await notifyDraft(result.device!, id, 'draft_updated', result.updatedAt);
  return {
    step,
    status: input.action,
    revision: result.revision,
    updatedAt: result.updatedAt.toISOString(),
  };
}

export const changeDraftStep = updateDraft;

export function draftFavourites(row: OnboardingDraft) {
  return selections.parse(row.answers).transport ?? { favourites: [] };
}

export async function testDraftCalendar(
  row: OnboardingDraft,
  token: string,
  input: Parameters<typeof fetchDraftCalendar>[0],
) {
  const calendar = await fetchDraftCalendar(input);
  await updateDraft(
    row.id,
    token,
    'calendar',
    { action: 'completed', data: {} },
    writeDraftCalendar(row.id, calendar),
  );
  return {
    items: calendarPreview(calendar, row.id, 'et', false),
    available: true,
    updatedAt: calendar.fetchedAt,
    stale: false,
  };
}

export async function previewDraft(
  row: OnboardingDraft,
  layout: z.infer<typeof draftLayout>,
  wall: boolean,
) {
  if (wall) {
    const now = new Date();
    const update = await db.device.updateMany({
      where: {
        id: row.deviceId!,
        ownerId: null,
        generation: row.generation!,
        setupBootId: row.bootId,
        setupPhoneHash: row.setupPhoneHash,
        setupPhoneUntil: { gt: now },
        OR: [{ setupPreviewedAt: null }, { setupPreviewedAt: { lte: new Date(+now - 1000) } }],
      },
      data: { setupPreviewedAt: now },
    });
    if (!update.count)
      throw new AppError(429, 'RATE_LIMITED', 'Refresh the display preview once per second.');
  }
  const { patch, selection } = preferencePatch(row);
  const preferences = await normalizePreferences(await defaultPreferences(), patch, true);
  const stops = selection?.favourites.slice(0, 5) ?? [];
  const [sample, transport] = await Promise.all([
    onboardingPreview(preferences, {}),
    stops.length ? batchDepartures(stops.map(({ stopId }) => stopId)).catch(() => null) : null,
  ]);
  const weather =
    sample.weather ??
    (await getWeather(preferences.city, preferences.language)
      .then(({ current, hourly, daily }) => weatherDataSchema.parse({ current, hourly, daily }))
      .catch(() => null));
  const departures = transport && {
    ...transport,
    stops: transport.stops.map((entry) => {
      const filter = stops.find((item) => item.stopId === entry.stop.id);
      return {
        ...entry,
        departures: entry.departures
          .filter(
            (item) =>
              (!filter?.lineId || filter.lineId === item.lineId) &&
              (filter?.direction === undefined || String(filter.direction) === item.directionId),
          )
          .slice(0, 5),
      };
    }),
  };
  return draftPreview.parse({
    layout,
    revision: row.revision,
    city: preferences.city,
    theme: preferences.display.theme,
    weather,
    electricity: sample.electricity,
    departures,
    news: sample.news.items,
    agenda: calendarPreview(
      readDraftCalendar(row.id, row.calendarSecret),
      row.id,
      preferences.language,
      wall,
    ),
    updatedAt: new Date().toISOString(),
    stale: sample.stale || Boolean(transport?.stale),
  });
}

export async function consumeDraft(
  tx: Prisma.TransactionClient,
  resolved: OnboardingDraft,
  token: string,
  userId: string,
) {
  const row = await lockDraft(tx, resolved.id, token);
  const { patch, selection } = preferencePatch(row);
  const preferences = await normalizePreferences(await defaultPreferences(), patch, true);
  if (preferences.features.enabled.includes('markets') && !preferences.markets.watchlist.length) {
    const watchlist = ['TAL1T', 'LHV1T', 'EFT1T'];
    preferences.markets.watchlist = watchlist;
    preferences.watchlist = watchlist;
  }
  await persistPreferencesTransaction(tx, userId, preferences);
  for (const item of selection?.favourites ?? [])
    await tx.favoriteStop.update({
      where: { userId_stopId: { userId, stopId: item.stopId } },
      data: {
        lineIds: item.lineId ? [item.lineId] : [],
        directionIds: item.direction === undefined ? [] : [String(item.direction)],
      },
    });
  await promoteDraftCalendar(tx, userId, row.id, row.calendarSecret);
  if (row.deviceId && row.setupPhoneHash && row.bootId) {
    const { device, setup } = await boundPhoneSetup(tx, row.setupPhoneHash);
    if (!stillLinked(row, device)) throw expired();
    const info = setupDetails(setup, device);
    await tx.pendingSetupClaim.deleteMany({
      where: { deviceId: device.id, expiresAt: { lte: new Date() } },
    });
    if (await tx.pendingSetupClaim.findUnique({ where: { deviceId: device.id } }))
      throw new AppError(
        409,
        'SETUP_IN_USE',
        'A registration is already awaiting verification for this display.',
      );
    await tx.pendingSetupClaim.create({
      data: {
        userId,
        deviceId: device.id,
        generation: device.generation,
        bootId: row.bootId,
        phoneHash: row.setupPhoneHash,
        orientation: info.orientation,
        screenSize: info.screenSize,
        expiresAt: row.expiresAt,
      },
    });
  }
  await tx.onboardingDraft.delete({ where: { id: row.id } });
}

export async function registerDraftByToken(token: string) {
  const row = await db.onboardingDraft.findUnique({ where: { tokenHash: draftHash(token) } });
  if (!row || +row.expiresAt <= Date.now()) throw expired();
  return row;
}

export async function confirmPendingDraft(tx: Prisma.TransactionClient, userId: string) {
  const pending = await tx.pendingSetupClaim.findUnique({ where: { userId } });
  if (!pending) return null;
  const device = await lockDevice(tx, pending.deviceId);
  if (
    +pending.expiresAt <= Date.now() ||
    device.ownerId ||
    device.generation !== pending.generation ||
    device.setupBootId !== pending.bootId ||
    device.setupPhoneHash !== pending.phoneHash
  ) {
    await tx.pendingSetupClaim.deleteMany({ where: { userId } });
    return null;
  }
  const { transport } = await getPreferences(userId, tx);
  const rows = await tx.favoriteStop.findMany({ where: { userId } });
  const selection = orderedFavourites.parse({
    favourites: transport.favouriteStops.map((stopId) => {
      const row = rows.find((item) => item.stopId === stopId);
      const lines = z.array(z.string()).parse(row?.lineIds ?? []);
      const directions = z.array(z.string()).parse(row?.directionIds ?? []);
      return {
        stopId,
        lineId: lines[0],
        direction: directions[0] === undefined ? undefined : Number(directions[0]),
      };
    }),
  });
  return attachPhoneDevice(
    tx,
    device,
    userId,
    {
      screenSize: screenSchema.parse(pending.screenSize),
      orientation: draftLayout.parse(pending.orientation),
    },
    { selection },
  );
}

export async function loginDraft(token: string, userId: string) {
  const lookup = await registerDraftByToken(token);
  const result = await db.$transaction(async (tx) => {
    const row = await lockDraft(tx, lookup.id, token);
    if (!row.setupPhoneHash) return null;
    const { device, setup } = await boundPhoneSetup(tx, row.setupPhoneHash);
    if (!stillLinked(row, device)) throw expired();
    const { patch, selection } = preferencePatch(row);
    const { location, display, features, news } = patch;
    const draftPreferences = await normalizePreferences(await getPreferences(userId, tx), {
      ...(location ? { location } : {}),
      ...(display ? { display } : {}),
      ...(features ? { features } : {}),
      ...(news ? { news } : {}),
    });
    const result = await attachPhoneDevice(tx, device, userId, setupDetails(setup, device), {
      selection,
      draftPreferences,
    });
    await tx.onboardingDraft.delete({ where: { id: row.id } });
    return result;
  });
  if (result) await announcePhoneClaim(result, userId);
}

export async function funnelReport() {
  const rows = await db.onboardingFunnel.findMany();
  return {
    steps: draftStep.options.map((step) => {
      const row = rows.find((item) => item.step === step);
      return {
        step,
        started: row?.started ?? 0,
        completed: row?.completed ?? 0,
        skipped: row?.skipped ?? 0,
        totalDurationMs: Number(row?.totalDurationMs ?? 0),
      };
    }),
  };
}
