import { expect, it } from 'vitest';
import fixture from '../tests/mocks/data/v11-admin.json' with { type: 'json' };
import { adminEndpoints } from '../src/api/v11-admin.js';
import { broadcastInput, featureFlagInput, logResultInput } from '../src/api/admin-types.js';

for (const endpoint of adminEndpoints) {
  const key = endpoint.method.toUpperCase() + ' ' + endpoint.path;
  it('validates the documented v11 mock: ' + key, () => {
    expect(Object.hasOwn(fixture.responses, key)).toBe(true);
    const sample = fixture.responses[key as keyof typeof fixture.responses];
    if (endpoint.status === 204) expect(sample).toBeNull();
    else expect(endpoint.response!.safeParse(sample).success).toBe(true);
  });
}
it('rejects empty or repeated broadcast targets and mismatched flag scopes', () => {
  const common = { text: fixture.broadcast.text, expiresAt: fixture.broadcast.expiresAt };
  expect(
    broadcastInput.safeParse({ ...common, target: { kind: 'selected', deviceIds: [] } }).success,
  ).toBe(false);
  expect(
    broadcastInput.safeParse({ ...common, target: { kind: 'selected', deviceIds: ['a', 'a'] } })
      .success,
  ).toBe(false);
  const {
    id: _id,
    revision: _revision,
    createdAt: _created,
    updatedAt: _updated,
    ...input
  } = fixture.flag;
  expect(featureFlagInput.safeParse({ ...input, scopeType: 'user' }).success).toBe(false);
  expect(featureFlagInput.safeParse({ ...input, scopeId: 'owner' }).success).toBe(false);
});
it('accepts only bounded operational log records with a consistent result status', () => {
  expect(
    logResultInput.safeParse({ status: 'completed', reason: null, records: [fixture.record] })
      .success,
  ).toBe(true);
  expect(
    logResultInput.safeParse({
      status: 'unavailable',
      reason: 'NETWORK_ERROR',
      records: [fixture.record],
    }).success,
  ).toBe(false);
  expect(
    logResultInput.safeParse({
      status: 'completed',
      reason: null,
      records: [{ ...fixture.record, code: 'https://private.example/token' }],
    }).success,
  ).toBe(false);
  expect(
    logResultInput.safeParse({
      status: 'completed',
      reason: null,
      records: [{ ...fixture.record, message: 'private calendar' }],
    }).success,
  ).toBe(false);
  expect(
    logResultInput.safeParse({
      status: 'completed',
      reason: null,
      records: Array(201).fill(fixture.record),
    }).success,
  ).toBe(false);
});
