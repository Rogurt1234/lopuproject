import { createHash } from 'node:crypto';
import type { FeatureFlag } from '@prisma/client';
import type { FlagDecision } from '../../api/feature-types.js';
import { z } from 'zod';

export const flagRuleSchema = z
  .object({
    key: z.string().regex(/^[a-z][a-z0-9.-]{0,80}$/),
    environment: z.string().regex(/^(?:\*|[a-z][a-z0-9-]{0,31})$/),
    scopeType: z.enum(['global', 'org', 'user', 'device']),
    scopeId: z.string().max(100),
    enabled: z.boolean(),
    rolloutPercent: z.number().int().min(0).max(100),
    revision: z.number().int().positive(),
  })
  .strict()
  .refine((value) =>
    value.scopeType === 'global'
      ? value.scopeId === ''
      : /^[A-Za-z0-9_-]{1,100}$/.test(value.scopeId),
  );

export type FlagRule = Pick<
  FeatureFlag,
  'key' | 'environment' | 'scopeType' | 'scopeId' | 'enabled' | 'rolloutPercent' | 'revision'
>;
export type VerifiedSubject = {
  userId: string | null;
  deviceId: string | null;
  orgId: string | null;
  disabled: boolean;
};
export const anonymousSubject = (): VerifiedSubject => ({
  userId: null,
  deviceId: null,
  orgId: null,
  disabled: false,
});
export function rolloutCohort(key: string, environment: string, subject: VerifiedSubject) {
  const identity = subject.deviceId
    ? 'device:' + subject.deviceId
    : subject.userId
      ? 'user:' + subject.userId
      : subject.orgId
        ? 'org:' + subject.orgId
        : 'public';
  return (
    (createHash('sha256')
      .update(environment + '\0' + key + '\0' + identity)
      .digest()
      .readUInt32BE(0) /
      4294967296) *
    100
  );
}
export function ruleDecision(
  key: string,
  environment: string,
  rows: readonly FlagRule[],
  subject: VerifiedSubject,
  known: boolean,
): FlagDecision {
  if (!known)
    return {
      key,
      enabled: false,
      available: false,
      reason: 'UNKNOWN_FEATURE',
      matchedScope: null,
      revision: null,
    };
  const applicable = rows.filter(
    (row) => row.key === key && (row.environment === environment || row.environment === '*'),
  );
  const atScope = (scopeType: string, scopeId: string) =>
    applicable.find(
      (row) =>
        row.scopeType === scopeType && row.scopeId === scopeId && row.environment === environment,
    ) ??
    applicable.find(
      (row) => row.scopeType === scopeType && row.scopeId === scopeId && row.environment === '*',
    );
  const kill = applicable
    .filter((row) => row.scopeType === 'global' && row.scopeId === '' && !row.enabled)
    .sort(
      (a, b) => Number(b.environment === environment) - Number(a.environment === environment),
    )[0];
  const selected =
    kill ??
    (subject.deviceId ? atScope('device', subject.deviceId) : undefined) ??
    (subject.userId ? atScope('user', subject.userId) : undefined) ??
    (subject.orgId ? atScope('org', subject.orgId) : undefined) ??
    atScope('global', '');
  const enabled = selected
    ? selected.enabled && rolloutCohort(key, environment, subject) < selected.rolloutPercent
    : true;
  return {
    key,
    enabled,
    available: enabled && !subject.disabled,
    reason: !enabled
      ? selected?.enabled
        ? 'ROLLOUT_EXCLUDED'
        : 'FEATURE_DISABLED'
      : subject.disabled
        ? 'ACCOUNT_DISABLED'
        : null,
    matchedScope: selected ? (selected.scopeType as FlagDecision['matchedScope']) : null,
    revision: selected?.revision ?? null,
  };
}
