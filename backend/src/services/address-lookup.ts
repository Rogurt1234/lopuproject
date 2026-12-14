import { z } from 'zod';
import { createHmac } from 'node:crypto';
import { db } from '../db/client.js';
import { databaseWrite } from '../db/write.js';
import { config } from '../config.js';
import { fetchJson } from '../lib/http.js';
import { AppError } from '../lib/errors.js';
import { singleFlight } from './cache.js';
import { getPreferences } from './preferences.js';
import { answerQuestion } from './questionnaire.js';
import { addressInputSchema, addressResponseSchema } from '../api/finalisation-types.js';

const sourceId = 'in-aks',
  attribution = 'Maa- ja Ruumiamet, In-AKS';
const licenseUrl = 'https://geoportaal.maaruum.ee/docs/aadress/In-AKS_kasutustingimused.pdf';
const upstreamSchema = z.object({
  addresses: z.array(
    z.object({
      pikkaadress: z.string().max(500),
      omavalitsus: z.string(),
      kvaliteet: z.string().optional(),
      viitepunkt_b: z.coerce.number().min(57).max(60),
      viitepunkt_l: z.coerce.number().min(21).max(29),
    }),
  ),
});
type Point = { label: string; lat: number; lon: number };
const cache = new Map<string, { point: Point; fetchedAt: number }>();
function prune() {
  for (const [key, row] of cache) if (Date.now() - row.fetchedAt >= 600000) cache.delete(key);
}
const cleanup = setInterval(prune, 60000);
cleanup.unref();
async function reserveRequest() {
  await databaseWrite(async () => {
    await db.dataSourceState.upsert({
      where: { id: sourceId },
      create: { id: sourceId, name: 'In-AKS aadressiotsing', attribution, licenseUrl },
      update: {},
    });
    const now = new Date(),
      reserved = await db.dataSourceState.updateMany({
        where: { id: sourceId, OR: [{ nextRequestAt: null }, { nextRequestAt: { lte: now } }] },
        data: {
          lastAttemptAt: now,
          nextRequestAt: new Date(+now + (config.HTTP_RETRIES + 1) * 500),
          requestCount: { increment: config.HTTP_RETRIES + 1 },
        },
      });
    if (!reserved.count)
      throw new AppError(429, 'RATE_LIMITED', 'Address lookup is busy; retry shortly.');
  });
}
async function lookup(
  userId: string,
  address: string,
  city: string,
): Promise<{ point: Point; stale: boolean }> {
  prune();
  const key = createHmac('sha256', config.SESSION_SECRET)
    .update(userId + '\0' + city + '\0' + address.toLocaleLowerCase('et'))
    .digest('hex');
  const previous = cache.get(key);
  if (previous && Date.now() - previous.fetchedAt < 60000)
    return { point: previous.point, stale: false };
  return singleFlight('address:' + key, async () => {
    try {
      await reserveRequest();
      const url = new URL('https://aks.geoportaal.ee/inaks/inaadress/gazetteer');
      url.search = new URLSearchParams({
        address: address + ', ' + city,
        results: '5',
        ihist: '0',
        appartment: '0',
      }).toString();
      const parsed = upstreamSchema.safeParse(
        await fetchJson(url.href, undefined, { retry429: false }),
      );
      if (!parsed.success)
        throw new AppError(503, 'UPSTREAM_UNAVAILABLE', 'Address source response is unavailable.');
      await databaseWrite(() =>
        db.dataSourceState.update({
          where: { id: sourceId },
          data: { available: true, lastSuccessAt: new Date(), lastError: null },
        }),
      );
      const candidates = parsed.data.addresses.filter((a) =>
        [city.toLocaleLowerCase('et'), city.toLocaleLowerCase('et') + ' linn'].includes(
          a.omavalitsus.toLocaleLowerCase('et'),
        ),
      );
      const matches = candidates.some((a) => a.kvaliteet === 'tapne_nr')
        ? candidates.filter((a) => a.kvaliteet === 'tapne_nr')
        : candidates;
      const unique = [
        ...new Map(matches.map((a) => [a.viitepunkt_b + ':' + a.viitepunkt_l, a])).values(),
      ];
      if (!unique.length)
        throw new AppError(
          404,
          'ADDRESS_NOT_FOUND',
          'No matching street address in the selected city.',
        );
      if (unique.length > 1)
        throw new AppError(409, 'ADDRESS_AMBIGUOUS', 'Enter a more specific street address.');
      const match = unique[0]!,
        point = { label: match.pikkaadress, lat: match.viitepunkt_b, lon: match.viitepunkt_l };
      if (cache.size >= 1000) cache.delete(cache.keys().next().value!);
      cache.set(key, { point, fetchedAt: Date.now() });
      return { point, stale: false };
    } catch (error) {
      if (error instanceof AppError && [404, 409].includes(error.status)) throw error;
      await databaseWrite(() =>
        db.dataSourceState.updateMany({
          where: { id: sourceId },
          data: {
            available: false,
            lastError: error instanceof AppError ? error.code : 'UPSTREAM_UNAVAILABLE',
          },
        }),
      );
      if (previous && Date.now() - previous.fetchedAt < 600000)
        return { point: previous.point, stale: true };
      if (error instanceof AppError && error.status === 429) throw error;
      throw new AppError(
        503,
        'UPSTREAM_UNAVAILABLE',
        'Address lookup is temporarily unavailable. Choose a stop directly or try again.',
      );
    }
  });
}
export function distanceMeters(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const rad = (n: number) => (n * Math.PI) / 180;
  return Math.round(
    6371000 *
      2 *
      Math.asin(
        Math.min(
          1,
          Math.sqrt(
            Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
              Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lon - a.lon) / 2) ** 2,
          ),
        ),
      ),
  );
}
export async function consentedHomePoint(userId: string) {
  const prefs = await getPreferences(userId);
  if (!prefs.location.addressStorageConsent || !prefs.location.homeAddress) return null;
  try {
    return (await lookup(userId, prefs.location.homeAddress, prefs.city.name)).point;
  } catch {
    return null;
  }
}
export async function nearestKnownStops(point: { lat: number; lon: number }, radius = 5000) {
  const latDelta = radius / 111000,
    lonDelta = latDelta / Math.max(0.01, Math.cos((point.lat * Math.PI) / 180));
  const rows = await db.transportStop.findMany({
    where: {
      lat: { gte: point.lat - latDelta, lte: point.lat + latDelta },
      lon: { gte: point.lon - lonDelta, lte: point.lon + lonDelta },
    },
    select: { id: true, name: true, lat: true, lon: true },
  });
  return rows
    .map((row) => {
      const distance = distanceMeters(point, row);
      return { ...row, distanceMeters: distance, walkingMinutes: Math.ceil(distance / 80) };
    })
    .filter((row) => row.distanceMeters <= radius)
    .sort((a, b) => a.distanceMeters - b.distanceMeters || a.id.localeCompare(b.id))
    .slice(0, 5);
}
export async function addressStops(userId: string, raw: unknown) {
  const input = addressInputSchema.parse(raw),
    prefs = await getPreferences(userId);
  const owner = await db.user.findUniqueOrThrow({
    where: { id: userId },
    select: { onboardingStatus: true, questionnaire: { select: { revision: true } } },
  });
  if (['completed', 'skipped'].includes(owner.onboardingStatus))
    throw new AppError(409, 'ONBOARDING_FINISHED', 'Onboarding is already finished.');
  if ((owner.questionnaire?.revision ?? 0) !== input.revision)
    throw new AppError(
      409,
      'ONBOARDING_CONFLICT',
      'Reload the questionnaire before saving this address.',
    );
  let stops: Awaited<ReturnType<typeof nearestKnownStops>>,
    label: string,
    stale = false;
  const result = await lookup(userId, input.address, prefs.city.name);
  stops = await nearestKnownStops(result.point);
  label = result.point.label;
  stale = result.stale;
  if (!stops.length)
    throw new AppError(503, 'TRANSIT_UNAVAILABLE', 'No nearby stop catalogue is available.');
  const state = await answerQuestion(
    userId,
    'nearby-stops',
    { answer: stops.slice(0, 3).map((s) => s.id), revision: input.revision },
    { homeAddress: input.storeAddress ? label : null, addressStorageConsent: input.storeAddress },
  );
  return addressResponseSchema.parse({
    stops,
    storedAddress: input.storeAddress ? label : null,
    addressStorageConsent: input.storeAddress,
    questionnaire: state,
    attribution,
    updatedAt: new Date().toISOString(),
    stale,
  });
}
