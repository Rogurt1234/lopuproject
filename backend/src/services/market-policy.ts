import { createHash } from 'node:crypto';
import { config } from '../config.js';
import { db } from '../db/client.js';
import { AppError } from '../lib/errors.js';
import type { Prisma } from '@prisma/client';
import { databaseWrite } from '../db/write.js';
export const licensedMarketMode = () =>
  config.MARKET_DATA_COMMERCIAL || config.MARKET_DATA_PROVIDER === 'twelvedata';
export const licensedSymbols = () =>
  [
    ...new Set(
      config.TWELVE_DATA_LICENSED_SYMBOLS.split(',')
        .map((s) => s.trim().toUpperCase())
        .filter(Boolean),
    ),
  ].sort();
export function marketEntitlementError(symbol?: string) {
  if (!licensedMarketMode()) return null;
  if (!config.TWELVE_DATA_KEY || config.TWELVE_DATA_KEY.toLowerCase() === 'demo')
    return 'MARKET_KEY_REQUIRED';
  if (
    config.MARKET_DATA_COMMERCIAL &&
    (!config.TWELVE_DATA_EXTERNAL_DISPLAY_APPROVED || !licensedSymbols().length)
  )
    return 'MARKET_DISPLAY_LICENSE_REQUIRED';
  if (symbol && config.MARKET_DATA_COMMERCIAL && !licensedSymbols().includes(symbol))
    return 'MARKET_SYMBOL_NOT_LICENSED';
  return null;
}
export function assertMarketEntitlement(symbol?: string) {
  const code = marketEntitlementError(symbol);
  if (code)
    throw new AppError(503, code, 'Approved market data is not configured for this symbol.');
}
export function marketPolicyId() {
  return licensedMarketMode()
    ? createHash('sha256')
        .update(
          JSON.stringify([
            config.TWELVE_DATA_KEY,
            config.MARKET_DATA_COMMERCIAL,
            config.TWELVE_DATA_EXTERNAL_DISPLAY_APPROVED,
            licensedSymbols(),
            config.TWELVE_DATA_RETENTION_DAYS,
          ]),
        )
        .digest('hex')
        .slice(0, 20)
    : 'legacy';
}
export function licensedCacheKey(kind: string, suffix: string) {
  return 'market:licensed:' + marketPolicyId() + ':' + kind + ':' + suffix;
}
export async function approvedMarketSamples(symbols?: readonly string[]) {
  if (!licensedMarketMode() || marketEntitlementError()) return [];
  const allowed = (symbols ?? licensedSymbols()).filter((s) => !marketEntitlementError(s));
  if (!allowed.length) return [];
  return db.apiCache.findMany({
    where: {
      key: { in: allowed.map((s) => licensedCacheKey('quote', s)) },
      origin: 'real',
      fetchedAt: { gte: new Date(Date.now() - config.TWELVE_DATA_RETENTION_DAYS * 86400000) },
    },
    orderBy: { fetchedAt: 'desc' },
  });
}
export function permittedPriceTick(payload: unknown) {
  if (!licensedMarketMode()) return true;
  if (!payload || typeof payload !== 'object') return false;
  const value = payload as Record<string, unknown>;
  return (
    value.provider === 'twelvedata' &&
    typeof value.symbol === 'string' &&
    !marketEntitlementError(value.symbol) &&
    typeof value.updatedAt === 'string' &&
    Date.parse(value.updatedAt) >= Date.now() - config.TWELVE_DATA_RETENTION_DAYS * 86400000
  );
}
export function marketSafeDigest(content: Prisma.JsonValue, policy: string): Prisma.JsonValue {
  if (
    !licensedMarketMode() ||
    policy === marketPolicyId() ||
    !content ||
    typeof content !== 'object' ||
    Array.isArray(content)
  )
    return content;
  return {
    ...content,
    portfolioChangeEur: null,
    unavailable: [
      ...new Set([...(Array.isArray(content.unavailable) ? content.unavailable : []), 'portfolio']),
    ],
  };
}
export function marketSafeNotification(value: Prisma.JsonValue): Prisma.JsonValue {
  if (
    !licensedMarketMode() ||
    !value ||
    typeof value !== 'object' ||
    Array.isArray(value) ||
    value.type !== 'price'
  )
    return value;
  const data = value.data;
  if (!data || typeof data !== 'object' || Array.isArray(data) || typeof data.symbol !== 'string')
    return value;
  if (
    data.marketDataPolicy === marketPolicyId() &&
    data.provider === 'twelvedata' &&
    !marketEntitlementError(data.symbol) &&
    typeof data.observedAt === 'string' &&
    Date.parse(data.observedAt) >= Date.now() - config.TWELVE_DATA_RETENTION_DAYS * 86400000
  )
    return value;
  return {
    ...value,
    title: 'Turuandmed pole saadaval / Market data unavailable',
    body: '',
    data: { symbol: data.symbol, unavailable: true, reason: 'MARKET_DISPLAY_LICENSE_REQUIRED' },
  };
}
export async function purgeLicensedMarketData() {
  const cutoff = new Date(Date.now() - config.TWELVE_DATA_RETENTION_DAYS * 86400000);
  const [caches, candles] = await databaseWrite(() =>
    db.$transaction([
      db.apiCache.deleteMany({
        where: { key: { startsWith: 'market:licensed:' }, fetchedAt: { lt: cutoff } },
      }),
      db.marketCandle.deleteMany({
        where: { provider: { startsWith: 'twelvedata:' }, fetchedAt: { lt: cutoff } },
      }),
    ]),
  );
  return { caches: caches.count, candles: candles.count };
}
