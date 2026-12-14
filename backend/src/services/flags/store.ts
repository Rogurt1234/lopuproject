import { db } from '../../db/client.js';
import { deploymentEnvironment } from '../admin/flag-catalog.js';
import type { FlagRule } from './rules.js';
import { flagRuleSchema } from './rules.js';
import { within } from '../../lib/deadline.js';

// Leave time for the five-second live-connection check inside the thirty-second bound.
export const FLAG_CACHE_MS = 20000;
type Snapshot = {
  environment: string;
  rules: FlagRule[];
  updatedAt: string;
  expiresAt: number;
  stale: boolean;
};
let snapshot: Snapshot | undefined,
  pending: Promise<Snapshot> | undefined,
  revision = 0,
  retryAt = 0;
const invalidators = new Set<() => void>();
export function onFlagInvalidation(work: () => void) {
  invalidators.add(work);
  return () => {
    invalidators.delete(work);
  };
}
export function invalidateFeatureRules() {
  revision++;
  snapshot = undefined;
  retryAt = 0;
  for (const work of invalidators) work();
}
export async function featureRules(): Promise<Snapshot> {
  const environment = deploymentEnvironment();
  if (snapshot?.environment === environment && snapshot.expiresAt > Date.now()) return snapshot;
  const fallback = () => ({
    environment,
    rules: snapshot?.environment === environment ? snapshot.rules : [],
    updatedAt:
      snapshot?.environment === environment ? snapshot.updatedAt : new Date().toISOString(),
    expiresAt: 0,
    stale: true,
  });
  if (retryAt > Date.now()) return fallback();
  if (pending) {
    const result = await pending;
    return result.environment === environment ? result : featureRules();
  }
  pending = (async () => {
    try {
      for (let attempt = 0; attempt < 3; attempt++) {
        const startedAtRevision = revision;
        const rules = await within(
          db.featureFlag.findMany({
            where: { environment: { in: ['*', environment] } },
            select: {
              key: true,
              environment: true,
              scopeType: true,
              scopeId: true,
              enabled: true,
              rolloutPercent: true,
              revision: true,
            },
          }),
          1500,
        );
        if (revision !== startedAtRevision) continue;
        snapshot = {
          environment,
          rules: flagRuleSchema.array().parse(rules),
          updatedAt: new Date().toISOString(),
          expiresAt: Date.now() + FLAG_CACHE_MS,
          stale: false,
        };
        return snapshot;
      }
      return fallback();
    } catch {
      retryAt = Date.now() + 1000;
      return fallback();
    }
  })().finally(() => {
    pending = undefined;
  });
  return pending;
}
