import { DateTime } from 'luxon';
import { db } from '../../db/client.js';
import { databaseWrite } from '../../db/write.js';
import {
  statisticsQuerySchema,
  questionIds,
  answersSchema,
  usageInputSchema,
} from '../../api/finalisation-types.js';
import { AppError } from '../../lib/errors.js';
import { endpointLatencyStatistics } from '../metrics.js';
import { estimateSketch, mergeSketches, flushActivity } from '../activity-sketch.js';
import { metadata } from './common.js';

function period(raw: unknown) {
  const input = statisticsQuerySchema.parse(raw),
    to = DateTime.fromISO(input.to ?? DateTime.utc().toISODate(), { zone: 'utc' });
  const from = input.from ? DateTime.fromISO(input.from, { zone: 'utc' }) : to.minus({ days: 30 });
  if (+from > +to || to.diff(from, 'days').days > 365)
    throw new AppError(400, 'INVALID_PERIOD', 'Select a period of at most 366 days.');
  return { from, to, start: from.toJSDate(), end: to.plus({ days: 1 }).toJSDate() };
}
export async function userStatistics(raw: unknown) {
  const range = period(raw);
  await flushActivity();
  const [total, verified, registrations, sketches] = await Promise.all([
    db.user.count(),
    db.user.count({ where: { emailVerified: true } }),
    db.user.findMany({
      where: { createdAt: { gte: range.start, lt: range.end } },
      select: { createdAt: true },
    }),
    db.dailyActivitySketch.findMany({
      where: {
        day: { gte: range.from.minus({ days: 30 }).toISODate()!, lte: range.to.toISODate()! },
      },
    }),
  ]);
  const days = new Map<string, number>(),
    cohorts = new Map<string, number>();
  for (const row of registrations) {
    const date = row.createdAt.toISOString().slice(0, 10),
      week = DateTime.fromJSDate(row.createdAt, { zone: 'utc' }).startOf('week').toISODate()!;
    days.set(date, (days.get(date) ?? 0) + 1);
    cohorts.set(week, (cohorts.get(week) ?? 0) + 1);
  }
  const active = (length: number) =>
    estimateSketch(
      mergeSketches(
        sketches
          .filter((s) => s.day >= range.to.minus({ days: length - 1 }).toISODate()!)
          .map((s) => s.registers),
      ),
    );
  return {
    total,
    verified,
    unverified: total - verified,
    registrations: [...days]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, count]) => ({ date, count })),
    active: {
      dau: active(1),
      wau: active(7),
      mau: active(30),
      method: 'hyperloglog' as const,
      relativeError: 0.0325 as const,
    },
    retention: [...cohorts]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([signupWeek, registered]) => {
        const start = DateTime.fromISO(signupWeek, { zone: 'utc' });
        return {
          signupWeek,
          registered,
          weeks: Array.from(
            { length: Math.floor(range.to.diff(start, 'days').days / 7) + 1 },
            (_, week) => {
              const from = start.plus({ weeks: week }).toISODate()!,
                to = start.plus({ weeks: week + 1 }).toISODate()!;
              const count = Math.min(
                registered,
                estimateSketch(
                  mergeSketches(
                    sketches
                      .filter((s) => s.signupWeek === signupWeek && s.day >= from && s.day < to)
                      .map((s) => s.registers),
                  ),
                ),
              );
              return { week, active: count, rate: registered ? count / registered : 0 };
            },
          ),
        };
      }),
    ...metadata(),
  };
}
export async function onboardingStatistics(raw: unknown) {
  const range = period(raw),
    rows = await db.user.findMany({
      where: { createdAt: { gte: range.start, lt: range.end } },
      select: {
        onboardingStatus: true,
        onboardingCompletedAt: true,
        onboardingSkippedAt: true,
        questionnaire: true,
      },
    });
  const started = rows.filter(
      (u) => u.questionnaire?.startedAt || u.onboardingStatus !== 'pending',
    ),
    completed = rows.filter((u) => u.onboardingStatus === 'completed'),
    skipped = rows.filter((u) => u.onboardingStatus === 'skipped');
  const times = completed.flatMap((u) =>
    u.questionnaire?.startedAt && u.onboardingCompletedAt
      ? [Math.max(0, (+u.onboardingCompletedAt - +u.questionnaire.startedAt) / 1000)]
      : [],
  );
  const questions = questionIds.map((id) => ({ id, answered: 0, skipped: 0, dropoffs: 0 }));
  for (const user of started) {
    const answers = answersSchema.parse(user.questionnaire?.answers ?? {});
    for (const question of questions) {
      if (answers[question.id]) question.answered++;
      if (answers[question.id]?.skipped) question.skipped++;
    }
    if (['completed', 'skipped'].includes(user.onboardingStatus)) continue;
    const value = (id: (typeof questionIds)[number], fallback: unknown) =>
      answers[id]?.answer ?? fallback;
    const next = questions.find(
      (q) =>
        !answers[q.id] &&
        (!['network-operator', 'network-package', 'energy-contract', 'consumption'].includes(
          q.id,
        ) ||
          value('electricity', true) === true) &&
        (q.id !== 'fixed-price' ||
          (value('electricity', true) === true && value('energy-contract', 'spot') === 'fixed')) &&
        (!['markets', 'watchlist'].includes(q.id) || value('stocks', false) === true) &&
        (q.id !== 'favourite-stops' ||
          (Array.isArray(value('transport', [])) &&
            (value('transport', []) as string[]).some((m) =>
              ['bus', 'tram', 'train'].includes(m),
            ))),
    );
    if (next) next.dropoffs++;
  }
  return {
    started: started.length,
    completed: completed.length,
    skipped: skipped.length,
    averageCompletionSeconds: times.length ? times.reduce((a, b) => a + b, 0) / times.length : null,
    questions,
    ...metadata(),
  };
}
export async function recordUsage(raw: unknown) {
  const input = usageInputSchema.parse(raw),
    day = new Date().toISOString().slice(0, 10),
    kind = 'module-' + input.kind;
  await databaseWrite(() =>
    db.analyticsCounter.upsert({
      where: {
        origin_day_kind_feature_scene: {
          origin: 'real',
          day,
          kind,
          feature: input.module,
          scene: '',
        },
      },
      create: { origin: 'real', day, kind, feature: input.module, count: BigInt(input.count) },
      update: { count: { increment: input.count } },
    }),
  );
}
export async function usageStatistics(raw: unknown) {
  const range = period(raw),
    rows = await db.analyticsCounter.findMany({
      where: {
        day: { gte: range.from.toISODate()!, lte: range.to.toISODate()! },
        kind: { startsWith: 'module-' },
      },
      orderBy: [{ day: 'asc' }, { feature: 'asc' }],
    });
  return {
    items: rows.map((row) => ({
      day: row.day,
      kind: row.kind.slice(7),
      module: row.feature,
      count: Number(row.count),
    })),
    ...metadata(),
  };
}
export async function deviceStatistics(raw: unknown) {
  const range = period(raw),
    [devices, errors] = await Promise.all([
      db.device.findMany({ select: { lastSeenAt: true, health: true } }),
      db.clientError.count({
        where: { deviceId: { not: null }, createdAt: { gte: range.start, lt: range.end } },
      }),
    ]);
  const online = devices.filter((d) => d.lastSeenAt && Date.now() - +d.lastSeenAt < 600000).length,
    versions = new Map<string, { appVersion: string; agentVersion: string; count: number }>();
  for (const device of devices) {
    const health =
      device.health && typeof device.health === 'object' && !Array.isArray(device.health)
        ? device.health
        : {};
    const appVersion = typeof health.appVersion === 'string' ? health.appVersion : 'unknown',
      agentVersion = typeof health.agentVersion === 'string' ? health.agentVersion : 'unknown';
    const key = appVersion + ':' + agentVersion,
      row = versions.get(key) ?? { appVersion, agentVersion, count: 0 };
    row.count++;
    versions.set(key, row);
  }
  return {
    total: devices.length,
    online,
    offline: devices.length - online,
    versions: [...versions.values()],
    errors,
    ...metadata(),
  };
}
export async function systemStatistics(raw: unknown) {
  const range = period(raw),
    [sources, jobs] = await Promise.all([
      db.dataSourceState.findMany({
        select: { id: true, available: true, lastSuccessAt: true, lastError: true },
        orderBy: { id: 'asc' },
      }),
      db.jobRun.groupBy({
        by: ['name'],
        where: { status: 'failed', startedAt: { gte: range.start, lt: range.end } },
        _count: true,
      }),
    ]);
  return {
    endpoints: endpointLatencyStatistics(),
    sources: sources.map((s) => ({ ...s, lastSuccessAt: s.lastSuccessAt?.toISOString() ?? null })),
    jobFailures: jobs.map((j) => ({ name: j.name, count: j._count })),
    window: 'since-process-start' as const,
    ...metadata(),
  };
}
