import { expect, it } from 'vitest';
import {
  anonymousSubject,
  ruleDecision,
  rolloutCohort,
  type FlagRule,
} from '../src/services/flags/rules.js';
import { effectiveFlagEndpoints } from '../src/api/v12-flags.js';
import fixture from '../tests/mocks/data/v12-flags.json' with { type: 'json' };
import { flagKeys } from '../src/services/admin/flag-catalog.js';

const key = 'data.news',
  environment = 'staging';
const subject = { userId: 'user', deviceId: 'device', orgId: 'org', disabled: false };
const rule = (scopeType: string, scopeId: string, extra: Partial<FlagRule> = {}): FlagRule => ({
  key,
  environment: '*',
  scopeType,
  scopeId,
  enabled: true,
  rolloutPercent: 100,
  revision: 1,
  ...extra,
});
const decide = (rows: FlagRule[]) => ruleDecision(key, environment, rows, subject, true);
it.each(effectiveFlagEndpoints)('validates the v12 fixture for $method $path', (endpoint) => {
  const sample =
    fixture.responses[
      (endpoint.method.toUpperCase() + ' ' + endpoint.path) as keyof typeof fixture.responses
    ];
  expect(endpoint.response!.safeParse(sample).success).toBe(true);
  if ('flags' in sample) expect(new Set(sample.flags.map((row) => row.key))).toEqual(flagKeys);
});
it('preserves defaults, fails unknown keys closed and respects disabled accounts', () => {
  expect(decide([])).toMatchObject({ enabled: true, available: true, matchedScope: null });
  expect(ruleDecision('unknown.key', environment, [], subject, false)).toMatchObject({
    enabled: false,
    reason: 'UNKNOWN_FEATURE',
  });
  expect(ruleDecision(key, environment, [], { ...subject, disabled: true }, true)).toMatchObject({
    enabled: true,
    available: false,
    reason: 'ACCOUNT_DISABLED',
  });
});
it.each([
  [[], 'global'],
  [[rule('org', 'org')], 'org'],
  [[rule('org', 'org'), rule('user', 'user')], 'user'],
  [[rule('org', 'org'), rule('user', 'user'), rule('device', 'device')], 'device'],
] as const)('uses the most specific verified scope %#', (specific, expected) => {
  expect(decide([rule('global', ''), ...specific]).matchedScope).toBe(expected);
});
it('uses exact environment before wildcard at a scope without mixing other deployments', () => {
  expect(
    decide([
      rule('user', 'user', { enabled: false }),
      rule('user', 'user', { environment, enabled: true, revision: 2 }),
      rule('device', 'device', { environment: 'production', enabled: false }),
    ]),
  ).toMatchObject({ enabled: true, matchedScope: 'user', revision: 2 });
});
it.each(['*', environment])(
  'a global %s kill switch overrides exact scoped enables and rollout',
  (scopeEnvironment) => {
    expect(
      decide([
        rule('device', 'device'),
        rule('global', '', { environment, enabled: true }),
        rule('global', '', {
          environment: scopeEnvironment,
          enabled: false,
          rolloutPercent: 0,
          revision: 7,
        }),
      ]),
    ).toMatchObject({
      enabled: false,
      available: false,
      reason: 'FEATURE_DISABLED',
      matchedScope: 'global',
      revision: 7,
    });
  },
);
it.each([0, 100])('implements the %i percent rollout boundary', (percent) => {
  expect(decide([rule('user', 'user', { rolloutPercent: percent })]).enabled).toBe(percent === 100);
});
it('assigns stable independent cohorts from subject ids without tracking identifiers', () => {
  const rows = [rule('user', 'user', { rolloutPercent: 50 })];
  expect(decide(rows)).toEqual(decide(rows));
  expect(rolloutCohort(key, environment, subject)).not.toBe(
    rolloutCohort(key, 'production', subject),
  );
  expect(rolloutCohort(key, environment, subject)).not.toBe(
    rolloutCohort('data.weather', environment, subject),
  );
  const enabled = Array.from({ length: 1000 }, (_, index) =>
    ruleDecision(
      key,
      environment,
      [rule('global', '', { rolloutPercent: 50 })],
      { ...anonymousSubject(), userId: 'user-' + index },
      true,
    ),
  ).filter((row) => row.enabled).length;
  expect(enabled).toBeGreaterThan(430);
  expect(enabled).toBeLessThan(570);
  expect(rolloutCohort(key, environment, anonymousSubject())).toBe(
    rolloutCohort(key, environment, anonymousSubject()),
  );
});
it('does not use rules for unrelated subjects', () => {
  expect(
    decide([
      rule('user', 'other', { enabled: false }),
      rule('org', 'foreign', { enabled: false }),
      rule('device', 'foreign-device', { enabled: false }),
    ]).enabled,
  ).toBe(true);
});
