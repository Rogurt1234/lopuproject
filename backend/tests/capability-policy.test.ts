import { expect, it } from 'vitest';
import {
  capabilitiesSchema,
  capabilityContextSchema,
  capabilitySchema,
} from '../src/api/capability-types.js';
import { capabilityInventory, type CapabilityFacts } from '../src/services/capability-inventory.js';
import { capabilityPolicy } from '../src/lib/capability-text.js';
import { UI_LOCALES } from '../src/lib/ui-locale.js';
import fixtures from '../tests/mocks/data/v27-capabilities.json' with { type: 'json' };

const example = capabilitiesSchema.parse(fixtures.response);
function facts(): CapabilityFacts {
  return {
    flags: example.items.flatMap((entry) => (entry.flag ? [structuredClone(entry.flag)] : [])),
    context: structuredClone(example.context),
    locale: 'et',
    role: 'user',
    homeReady: false,
    licensedMarkets: false,
    marketEntitlement: null,
    missingConfiguration: new Map(
      example.items.flatMap((entry) => {
        const reason = entry.reasons.find(({ code }) =>
          ['CONFIGURATION_REQUIRED', 'MISSING_KEY', 'LICENSE_REQUIRED'].includes(code),
        );
        return reason ? [[entry.id, [...reason.missing]] as const] : [];
      }),
    ),
  };
}
const find = (input: CapabilityFacts, id: string) =>
  capabilityInventory(input).find((row) => row.id === id)!;
const unavailable = (input: CapabilityFacts, id: string) => {
  const flag = input.flags.find((flag) => flag.key === id)!;
  flag.available = false;
  flag.reason = 'CONFIGURATION_REQUIRED';
};
it('matches the complete declared inventory and validates every adverse-state/context fixture', () => {
  expect(capabilityInventory(facts())).toEqual(example.items);
  expect(new Set(example.items.map((row) => row.id)).size).toBe(70);
  expect(example.items.filter((row) => row.flag)).toHaveLength(49);
  for (const fixture of fixtures.scenarios) capabilitySchema.parse(fixture.item);
  for (const fixture of fixtures.contexts) capabilityContextSchema.parse(fixture);
});
for (const locale of UI_LOCALES)
  it('selects owned names and reasons in ' + locale, () => {
    const input = { ...facts(), locale };
    for (const row of capabilityInventory(input)) {
      expect(row.localized).toEqual({
        name: row.name[locale],
        reason: row.reasons[0]?.message[locale] ?? null,
      });
      capabilitySchema.parse(row);
    }
  });
it('reports missing keys and closes dependent layers without leaking configuration values', () => {
  const input = facts();
  const layer = input.flags.find(({ key }) => key === 'layer.wildfires')!;
  layer.available = true;
  layer.reason = null;
  input.missingConfiguration.delete('layer.wildfires');
  unavailable(input, 'integration.firms');
  input.missingConfiguration.set('integration.firms', ['FIRMS_MAP_KEY']);
  expect(find(input, 'integration.firms').reasons).toContainEqual({
    code: 'MISSING_KEY',
    message: capabilityPolicy.reasons.MISSING_KEY,
    missing: ['FIRMS_MAP_KEY'],
  });
  expect(find(input, 'layer.wildfires')).toMatchObject({
    available: false,
    reasons: [{ code: 'DEPENDENCY_UNAVAILABLE', missing: ['integration.firms'] }],
  });
  expect(find(input, 'layer.earthquakes').available).toBe(true);
});
it('does not make licensed global markets available through an unapproved provider fallback', () => {
  const input = facts();
  input.licensedMarkets = true;
  input.marketEntitlement = 'MARKET_DISPLAY_LICENSE_REQUIRED';
  unavailable(input, 'integration.twelve-data');
  const global = find(input, 'markets.global');
  expect(global.available).toBe(false);
  expect(global.requires.anyOf).toEqual(['integration.twelve-data']);
  expect(global.reasons.map((row) => row.code)).toContain('LICENSE_REQUIRED');
  expect(find(input, 'data.markets').available).toBe(true);
});
it('restricts country-specific coverage without disabling global news, weather or map layers', () => {
  const input = facts();
  input.context.region = 'FI';
  for (const id of ['data.electricity', 'data.transport', 'integration.forecast'])
    expect(find(input, id)).toMatchObject({
      available: false,
      reasons: [{ code: 'REGION_UNSUPPORTED' }],
    });
  for (const id of ['data.news', 'data.weather', 'layer.earthquakes'])
    expect(find(input, id).available).toBe(true);
});
it('requires a ready owned home connection and does not invent a plan or hardware report', () => {
  const input = facts();
  input.context = capabilityContextSchema.parse(fixtures.contexts[0]);
  expect(find(input, 'home.automations').reasons.map((row) => row.code)).toContain(
    'CONNECTION_REQUIRED',
  );
  input.homeReady = true;
  expect(find(input, 'home.automations').available).toBe(true);
  expect(find(input, 'photos').reasons.map((row) => row.code)).toContain('NOT_IMPLEMENTED');
  input.context = capabilityContextSchema.parse(fixtures.contexts[2]);
  expect(find(input, 'hardware.touch').reasons.map((row) => row.code)).toEqual([
    'HARDWARE_UNKNOWN',
  ]);
  expect(find(input, 'account.preferences').reasons.map((row) => row.code)).toContain(
    'SIGN_IN_REQUIRED',
  );
  expect(
    capabilityInventory(input)
      .flatMap((row) => row.reasons)
      .some((row) => ['PLAN_NOT_INCLUDED', 'HARDWARE_NOT_DETECTED'].includes(row.code)),
  ).toBe(false);
});
it('fails closed for missing decisions and preserves rollout exclusions', () => {
  const input = facts();
  input.flags = input.flags.filter((row) => row.key !== 'data.news');
  expect(find(input, 'data.news')).toMatchObject({
    available: false,
    reasons: [{ code: 'FLAGS_UNAVAILABLE' }],
  });
  const flag = input.flags.find((row) => row.key === 'data.weather')!;
  flag.available = false;
  flag.enabled = false;
  flag.reason = 'ROLLOUT_EXCLUDED';
  expect(find(input, 'data.weather').reasons.map((row) => row.code)).toEqual(['ROLLOUT_EXCLUDED']);
});
