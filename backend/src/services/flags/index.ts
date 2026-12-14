import { randomUUID } from 'node:crypto';
import { config } from '../../config.js';
import { AppError } from '../../lib/errors.js';
import { requestContext } from '../../lib/request-context.js';
import type { FeatureSubject, FlagDecision } from '../../api/feature-types.js';
import { deploymentEnvironment, flagCatalog, flagKeys } from '../admin/flag-catalog.js';
import { featureRules } from './store.js';
import { verifiedFeatureSubject } from './subjects.js';
import { ruleDecision } from './rules.js';

export { invalidateFeatureRules } from './store.js';
const licenceKeys = new Set(['OPENSKY_LICENSED', 'TWELVE_DATA_EXTERNAL_DISPLAY_APPROVED']);
function configurationReason(key: string): FlagDecision['reason'] {
  if (
    config.MARKET_DATA_COMMERCIAL &&
    ['integration.finnhub', 'integration.alpha-vantage'].includes(key)
  )
    return 'LICENSE_REQUIRED';
  const prerequisites = flagCatalog().keys.find((entry) => entry.key === key)?.prerequisites ?? [];
  const missing = prerequisites.filter((name) => {
    const value = config[name as keyof typeof config];
    return value === '' || value === false || value === undefined;
  });
  if (missing.some((name) => licenceKeys.has(name))) return 'LICENSE_REQUIRED';
  return missing.length ? 'CONFIGURATION_REQUIRED' : null;
}
export function withFeatureSubject<T>(subject: FeatureSubject, work: () => T): T {
  return requestContext.run(
    { ...(requestContext.getStore() ?? { requestId: randomUUID() }), featureSubject: subject },
    work,
  );
}
async function decisions(keys: string[], input?: FeatureSubject) {
  const snapshot = await featureRules();
  let subject;
  try {
    subject = await verifiedFeatureSubject(
      input ?? requestContext.getStore()?.featureSubject ?? {},
    );
  } catch (error) {
    if (error instanceof AppError) throw error;
    return {
      flags: keys.map(
        (key): FlagDecision => ({
          key,
          enabled: false,
          available: false,
          reason: 'FLAGS_UNAVAILABLE',
          matchedScope: null,
          revision: null,
        }),
      ),
      environment: snapshot.environment,
      updatedAt: snapshot.updatedAt,
      stale: true,
    };
  }
  const flags = keys.map((key) => {
    const result = ruleDecision(
      key,
      snapshot.environment,
      snapshot.rules,
      subject,
      flagKeys.has(key),
    );
    if (snapshot.stale && result.enabled)
      return {
        key,
        enabled: false,
        available: false,
        reason: 'FLAGS_UNAVAILABLE' as const,
        matchedScope: null,
        revision: null,
      };
    const reason = result.available ? configurationReason(key) : result.reason;
    return { ...result, available: result.available && reason === null, reason };
  });
  return {
    flags,
    environment: deploymentEnvironment(),
    updatedAt: snapshot.updatedAt,
    stale: snapshot.stale,
  };
}
export const effectiveFeatures = (subject?: FeatureSubject) =>
  decisions([...flagKeys].sort(), subject);
export async function evaluateFeature(key: string, subject?: FeatureSubject) {
  const { flags, ...meta } = await decisions([key], subject);
  return { decision: flags[0]!, ...meta };
}
export async function featureEnabled(key: string, subject?: FeatureSubject) {
  return (await evaluateFeature(key, subject)).decision.available;
}
export async function assertFeature(key: string, subject?: FeatureSubject) {
  const { decision } = await evaluateFeature(key, subject);
  if (!decision.available) {
    if (decision.reason === 'FLAGS_UNAVAILABLE')
      throw new AppError(
        503,
        'FEATURE_FLAGS_UNAVAILABLE',
        'Feature rules are temporarily unavailable.',
      );
    if (decision.reason === 'ACCOUNT_DISABLED')
      throw new AppError(403, 'ACCOUNT_DISABLED', 'Account is disabled.');
    if (['FEATURE_DISABLED', 'ROLLOUT_EXCLUDED', 'UNKNOWN_FEATURE'].includes(decision.reason ?? ''))
      throw new AppError(503, 'FEATURE_DISABLED', 'This feature is disabled for this context.');
    throw new AppError(
      503,
      'NOT_CONFIGURED',
      'The optional integration is not configured or licensed.',
    );
  }
}
/** Preserve each provider's established configuration/licence error and stale-data policy. */
export async function assertFeatureRule(key: string, subject?: FeatureSubject) {
  const { decision } = await evaluateFeature(key, subject);
  if (!decision.enabled || decision.reason === 'ACCOUNT_DISABLED')
    await assertFeature(key, subject);
}
function userSubject(userId?: string) {
  const current = requestContext.getStore()?.featureSubject;
  const subject = userId
    ? current?.userId && current.userId !== userId
      ? { userId }
      : { ...current, userId }
    : undefined;
  return subject;
}
export function assertUserFeature(key: string, userId?: string) {
  return assertFeatureRule(key, userSubject(userId));
}
export function userFeatureEnabled(key: string, userId?: string) {
  return featureEnabled(key, userSubject(userId));
}
