import { Prisma, type AlertRule } from '@prisma/client';
import { db } from '../db/client.js';
import { visibleArticleWhere } from './admin/curation.js';
import { databaseWrite } from '../db/write.js';
import { ruleInputSchema, ruleSchema } from '../api/v4-types.js';
import { AppError } from '../lib/errors.js';
import { requireInstrument, marketObservation } from './market-candles.js';
import { requireCountry } from './maps/countries.js';
import { interconnectors } from './maps/baltic.js';
import { intersects } from './maps/geo.js';
import { geoOrigin } from './maps/store.js';
import { sourceHealth } from './maps/sources.js';
import { getElectricity } from './electricity.js';
import { serializeNotification } from './notifications.js';
import { marketPolicyId } from './market-policy.js';
import { publishStream } from './stream.js';
import { deliverNotification } from './delivery.js';
import { singleFlight } from './cache.js';
import { aurora } from './daily/nature.js';
import { getPreferences } from './preferences.js';
import { message } from '../lib/localization.js';
export const serializeRule = (rule: AlertRule) =>
  ruleSchema.parse({
    id: rule.id,
    type: rule.type,
    params: rule.params,
    minSeverity: rule.minSeverity,
    enabled: rule.enabled,
    createdAt: rule.createdAt.toISOString(),
    updatedAt: rule.updatedAt.toISOString(),
    lastEvaluatedAt: rule.lastEvaluatedAt?.toISOString() ?? null,
  });
async function checkedParams(type: unknown, params: unknown) {
  const rule = ruleInputSchema.parse({ type, params });
  if (rule.type === 'country') await requireCountry(rule.params.iso2);
  if (rule.type === 'price' && rule.params.kind === 'market')
    await requireInstrument(rule.params.symbol);
  return rule;
}
export async function listRules(userId: string) {
  return {
    rules: (await db.alertRule.findMany({ where: { userId }, orderBy: { createdAt: 'desc' } })).map(
      serializeRule,
    ),
    updatedAt: new Date().toISOString(),
    stale: false as const,
  };
}
export async function createRule(
  userId: string,
  input: { type: string; params: Record<string, unknown>; minSeverity?: number; enabled?: boolean },
) {
  const rule = await checkedParams(input.type, input.params);
  return databaseWrite(() =>
    db.$transaction(async (tx) => {
      if ((await tx.alertRule.count({ where: { userId } })) >= 100)
        throw new AppError(409, 'RULE_LIMIT', 'At most 100 alert rules are allowed.');
      return serializeRule(
        await tx.alertRule.create({
          data: {
            userId,
            type: rule.type,
            params: rule.params as Prisma.InputJsonValue,
            minSeverity: input.minSeverity ?? 50,
            enabled: input.enabled ?? true,
          },
        }),
      );
    }),
  );
}
export async function updateRule(
  userId: string,
  id: string,
  input: {
    type?: string;
    params?: Record<string, unknown>;
    minSeverity?: number;
    enabled?: boolean;
  },
) {
  const old = await db.alertRule.findFirst({ where: { id, userId } });
  if (!old) throw new AppError(404, 'RULE_NOT_FOUND', 'Alert rule not found.');
  const next = await checkedParams(input.type ?? old.type, input.params ?? old.params);
  return databaseWrite(() =>
    db.$transaction(async (tx) => {
      const row = await tx.alertRule.update({
        where: { id },
        data: {
          type: next.type,
          params: next.params as Prisma.InputJsonValue,
          minSeverity: input.minSeverity ?? old.minSeverity,
          enabled: input.enabled ?? old.enabled,
        },
      });
      if (input.type || input.params || input.minSeverity !== undefined)
        await tx.alertRuleMatch.deleteMany({ where: { ruleId: id } });
      return serializeRule(row);
    }),
  );
}
export async function deleteRule(userId: string, id: string) {
  const result = await databaseWrite(() => db.alertRule.deleteMany({ where: { id, userId } }));
  if (!result.count) throw new AppError(404, 'RULE_NOT_FOUND', 'Alert rule not found.');
}
export type RuleCandidate = {
  key: string;
  title: string;
  body: string;
  severity: number;
  matched: boolean;
  data: Record<string, unknown>;
};
export function shouldNotify(
  previous: { active: boolean; severity: number } | null,
  candidate: RuleCandidate,
  minSeverity: number,
) {
  return (
    candidate.matched &&
    candidate.severity >= minSeverity &&
    (!previous?.active || Math.floor(candidate.severity / 20) > Math.floor(previous.severity / 20))
  );
}
export function priceMatches(price: number, threshold: number, direction: 'above' | 'below') {
  return direction === 'above' ? price > threshold : price < threshold;
}
const normalized = (text: string) =>
  text.normalize('NFKC').toLocaleLowerCase('et').replace(/\s+/g, ' ').trim();
async function candidates(rule: AlertRule): Promise<RuleCandidate[]> {
  const parsed = await checkedParams(rule.type, rule.params),
    now = new Date();
  const language = (await getPreferences(rule.userId)).language;
  if (parsed.type === 'aurora') {
    const data = await aurora();
    if (data.stale || !data.current) return [];
    return [
      {
        key: 'aurora',
        title: message('alert.aurora', language),
        body: `Kp ${data.current.kp}`,
        severity: Math.round((data.current.kp / 9) * 100),
        matched: data.current.kp >= parsed.params.thresholdKp,
        data: { kp: data.current.kp, time: data.current.time, sourceUrl: data.sourceUrl },
      },
    ];
  }
  if (parsed.type === 'price' || parsed.type === 'electricity') {
    const params = parsed.params;
    if ('kind' in params && params.kind === 'market') {
      const quote = await marketObservation(params.symbol);
      if (quote.stale) return [];
      return [
        {
          key: `market:${params.symbol}`,
          title: `${params.symbol}: ${quote.price} ${quote.currency}`,
          body: `${params.direction} ${params.threshold} ${quote.currency}`,
          severity: 100,
          matched: priceMatches(quote.price, params.threshold, params.direction),
          data: {
            symbol: params.symbol,
            price: quote.price,
            currency: quote.currency,
            observedAt: quote.time,
            provider: quote.provider,
            marketDataPolicy: marketPolicyId(),
          },
        },
      ];
    }
    const power = await getElectricity('today', rule.userId);
    if (power.stale || !power.current) return [];
    const value = power.current.finalCentsKwh;
    return [
      {
        key: 'electricity',
        title: message('alert.electricity', language),
        body: `${value.toFixed(2)} ${language === 'et' ? 's/kWh (käibemaksuga)' : 'EUR cents/kWh (VAT included)'}`,
        severity: 100,
        matched: priceMatches(value, params.threshold, params.direction),
        data: { finalCentsKwh: value, from: power.current.from, to: power.current.to },
      },
    ];
  }
  if (parsed.type === 'interconnector') {
    const data = await interconnectors();
    if (data.stale) return [];
    const link = data.interconnectors.find((item) => item.id === parsed.params.id);
    if (!link?.available || !link.status) return [];
    return [
      {
        key: `interconnector:${link.id}`,
        title: `${link.name}: ${message('connector.' + link.status, language)}`,
        body: link.statusBasis,
        severity: link.status === 'outage' ? 100 : link.status === 'reduced' ? 60 : 0,
        matched: link.status !== 'normal' && parsed.params.statuses.includes(link.status),
        data: { interconnectorId: link.id, status: link.status, flowMw: link.flowMw },
      },
    ];
  }
  const health = await sourceHealth(),
    fresh = new Set<string>(health.filter((source) => source.available).map((source) => source.id)),
    where: Prisma.GeoEventWhereInput = {
      ...geoOrigin(),
      updatedAt: { gte: rule.createdAt },
      startedAt: { lte: now },
      OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      ...(parsed.type === 'layer' ? { layer: parsed.params.layer } : {}),
      ...(parsed.type === 'country' ? { countries: { some: { iso2: parsed.params.iso2 } } } : {}),
    };
  const rows = await db.geoEvent.findMany({ where, orderBy: { updatedAt: 'desc' }, take: 10000 });
  const result: RuleCandidate[] = rows
    .filter(
      (row) =>
        fresh.has(row.source) || row.source === 'infrastructure' || row.source === 'news-events',
    )
    .filter(
      (row) =>
        parsed.type !== 'layer' ||
        !parsed.params.bbox ||
        intersects([row.minLon, row.minLat, row.maxLon, row.maxLat], parsed.params.bbox),
    )
    .filter(
      (row) =>
        parsed.type !== 'keyword' ||
        normalized(row.title + ' ' + JSON.stringify(row.properties)).includes(
          normalized(parsed.params.keyword),
        ),
    )
    .map((row) => ({
      key: `geo:${row.id}`,
      title: row.title,
      body: `${row.layer}: ${row.severity}/100`,
      severity: row.severity,
      matched: true,
      data: { featureId: row.id, layer: row.layer, sourceUrl: row.sourceUrl },
    }));
  if (parsed.type === 'keyword') {
    const articles = await db.article.findMany({
      where: { ...visibleArticleWhere(), firstSeenAt: { gte: rule.createdAt } },
      orderBy: { firstSeenAt: 'desc' },
      take: 2000,
    });
    for (const article of articles)
      if (
        normalized(article.title + ' ' + article.summary).includes(
          normalized(parsed.params.keyword),
        )
      )
        result.push({
          key: `article:${article.id}`,
          title: article.title,
          body: article.summary.slice(0, 500),
          severity: 50,
          matched: true,
          data: { articleId: article.id, sourceUrl: article.url },
        });
  }
  return result;
}
let evaluationTail: Promise<unknown> = Promise.resolve();
export async function evaluateAlertRules(userId?: string) {
  return singleFlight(`alert-rules:${userId ?? 'all'}`, () => {
    const work = async () => {
      const rules = await db.alertRule.findMany({
        where: { enabled: true, ...(userId ? { userId } : {}) },
      });
      let created = 0;
      for (const rule of rules) {
        let matches: RuleCandidate[];
        try {
          matches = await candidates(rule);
        } catch {
          continue;
        }
        for (const candidate of matches) {
          const notification = await databaseWrite(() =>
            db.$transaction(async (tx) => {
              const old = await tx.alertRuleMatch.findUnique({
                  where: { ruleId_key: { ruleId: rule.id, key: candidate.key } },
                }),
                notify = shouldNotify(old, candidate, rule.minSeverity),
                active = candidate.matched && candidate.severity >= rule.minSeverity;
              await tx.alertRuleMatch.upsert({
                where: { ruleId_key: { ruleId: rule.id, key: candidate.key } },
                create: {
                  ruleId: rule.id,
                  key: candidate.key,
                  active,
                  severity: candidate.severity,
                  lastNotifiedAt: notify ? new Date() : null,
                },
                update: {
                  active,
                  severity: candidate.severity,
                  ...(notify ? { lastNotifiedAt: new Date() } : {}),
                },
              });
              if (!notify) return null;
              return tx.notification.create({
                data: {
                  userId: rule.userId,
                  ruleId: rule.id,
                  type: rule.type,
                  title: candidate.title,
                  body: candidate.body,
                  deliveryDate: nowDate(),
                  severity: candidate.severity,
                  data: candidate.data as Prisma.InputJsonValue,
                },
              });
            }),
          );
          if (notification) {
            created++;
            await publishStream(
              'alert.triggered',
              {
                ruleId: rule.id,
                notification: serializeNotification(notification),
                updatedAt: notification.createdAt.toISOString(),
                stale: false,
              },
              undefined,
              configOrigin(),
              rule.userId,
            );
            await deliverNotification(notification);
          }
        }
        await databaseWrite(() =>
          db.alertRule.update({ where: { id: rule.id }, data: { lastEvaluatedAt: new Date() } }),
        );
      }
      return { evaluated: rules.length, created };
    };
    const result = evaluationTail.then(work, work);
    evaluationTail = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  });
}
function nowDate() {
  return new Date().toISOString().slice(0, 10);
}
function configOrigin(): 'real' | 'fixture' {
  return 'real';
}
