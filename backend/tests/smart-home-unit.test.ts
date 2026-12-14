import { it, expect, afterEach } from 'vitest';
import { DateTime } from 'luxon';
import { config } from '../src/config.js';
import { sealIntegration, openIntegration } from '../src/services/integration-crypto.js';
import { haEntities, shellyEntities } from '../src/services/home-entities.js';
import { planAutomation } from '../src/services/automation-planner.js';
import {
  automationParamsSchema,
  automationInputSchema,
  automationPatchSchema,
} from '../src/api/home-types.js';
const original = {
  INTEGRATIONS_KEY: config.INTEGRATIONS_KEY,
  INTEGRATIONS_PREVIOUS_KEYS: config.INTEGRATIONS_PREVIOUS_KEYS,
  MOCK_MODE: config.MOCK_MODE,
};
afterEach(() => Object.assign(config, original));
it('encrypts credentials with fresh nonces, account binding and key rotation', () => {
  config.MOCK_MODE = false;
  config.INTEGRATIONS_KEY = Buffer.alloc(32, 1).toString('base64');
  config.INTEGRATIONS_PREVIOUS_KEYS = '';
  const secret = { token: 'a-private-long-lived-token' },
    sealed = sealIntegration(secret, 'user-a:ha');
  expect(sealed).not.toContain(secret.token);
  expect(sealIntegration(secret, 'user-a:ha')).not.toBe(sealed);
  expect(openIntegration(sealed, 'user-a:ha')).toEqual(secret);
  expect(() => openIntegration(sealed, 'user-b:ha')).toThrow();
  const parts = sealed.split('.');
  parts[4] = Buffer.from('tampered').toString('base64url');
  expect(() => openIntegration(parts.join('.'), 'user-a:ha')).toThrow();
  config.INTEGRATIONS_PREVIOUS_KEYS = config.INTEGRATIONS_KEY;
  config.INTEGRATIONS_KEY = Buffer.alloc(32, 2).toString('base64');
  expect(openIntegration(sealed, 'user-a:ha')).toEqual(secret);
  config.INTEGRATIONS_PREVIOUS_KEYS = '';
  expect(() => openIntegration(sealed, 'user-a:ha')).toThrow();
});
it('refuses real credential storage without an encryption key', () => {
  config.MOCK_MODE = false;
  config.INTEGRATIONS_KEY = '';
  expect(() => sealIntegration({ token: 'private' }, 'scope')).toThrow();
});
it('maps HA units and preserves unknown measurements as null', () => {
  const result = haEntities(
    'ha',
    [
      {
        entity_id: 'climate.office',
        state: 'heat',
        attributes: {
          friendly_name: 'Office',
          current_temperature: 68,
          temperature: 71.6,
          min_temp: 50,
          max_temp: 86,
        },
      },
      {
        entity_id: 'sensor.unknown',
        state: 'unavailable',
        attributes: { device_class: 'temperature', unit_of_measurement: '°C' },
      },
      {
        entity_id: 'sensor.energy',
        state: '1500',
        attributes: { device_class: 'energy', unit_of_measurement: 'Wh' },
      },
    ],
    undefined,
    [],
    '°F',
  );
  expect(result.entities[0]).toMatchObject({ temperatureC: 20, minC: 10, maxC: 30 });
  expect(result.entities[0]?.targetC).toBeCloseTo(22);
  expect(result.entities[1]).toMatchObject({ temperatureC: null, available: false });
  expect(result.entities[2]?.energyKwh).toBe(1.5);
});
it('keeps preferred sensors when a large HA instance exceeds the observation cap', () => {
  const states = Array.from({ length: 110 }, (_, i) => ({
    entity_id: 'sensor.room_' + i,
    state: String(i),
    attributes: {},
  }));
  const result = haEntities('ha', states, undefined, ['sensor.room_109']);
  expect(result.entities).toHaveLength(100);
  expect(result.truncated).toBe(true);
  expect(result.entities[0]?.id).toBe('sensor.room_109');
});
it('reads Shelly meter Wh and real relay state without inventing missing power', () => {
  const entities = shellyEntities('plug', 'Boiler', {
    'switch:0': { output: true, apower: 1800, aenergy: { total: 123456 } },
    'switch:1': { output: false },
  });
  expect(entities[0]).toMatchObject({ state: 'on', powerW: 1800, energyKwh: 123.456 });
  expect(entities[1]).toMatchObject({ state: 'off', powerW: null, energyKwh: null });
});
function prices(date = '2026-12-01') {
  const start = DateTime.fromISO(date, { zone: 'Europe/Tallinn' }).startOf('day'),
    end = start.plus({ days: 1 });
  return Array.from({ length: (+end - +start) / 900000 }, (_, i) => ({
    from: start
      .plus({ minutes: i * 15 })
      .toUTC()
      .toISO()!,
    to: start
      .plus({ minutes: (i + 1) * 15 })
      .toUTC()
      .toISO()!,
    finalCentsKwh: i < 16 ? 10 : 20,
    spotCentsKwh: i < 16 ? 15 : 0,
  }));
}
const rule = (
  params: object = {},
  kind: 'cheapest_hours' | 'charge' | 'price_limit' = 'cheapest_hours',
) => ({
  id: 'rule',
  kind,
  params: automationParamsSchema.parse({ hours: 4, powerKw: 2, maxRuntimeMinutes: 120, ...params }),
});
it('chooses FINAL prices rather than a lower day-time spot price and calculates the uniform baseline', () => {
  const plan = planAutomation(rule(), '2026-12-01', 'Europe/Tallinn', prices());
  expect(plan.status).toBe('planned');
  expect(plan.expectedKwh).toBe(8);
  expect(plan.totalCostEur).toBeGreaterThanOrEqual(0.8);
  expect(plan.expectedSavingsEur).toBeGreaterThan(0);
  expect(plan.intervals.every((v) => Date.parse(v.to) - Date.parse(v.from) <= 120 * 60000)).toBe(
    true,
  );
});
it('never runs longer than the configured continuous maximum', () => {
  const plan = planAutomation(
    rule({ maxRuntimeMinutes: 60 }),
    '2026-12-01',
    'Europe/Tallinn',
    prices(),
  );
  expect(
    plan.intervals.reduce((s, v) => s + (Date.parse(v.to) - Date.parse(v.from)) / 3600000, 0),
  ).toBe(4);
  expect(plan.intervals.every((v) => Date.parse(v.to) - Date.parse(v.from) <= 3600000)).toBe(true);
});
it.each(['2027-03-28', '2027-10-31'])('plans four real hours across DST on %s', (date) => {
  const plan = planAutomation(rule(), date, 'Europe/Tallinn', prices(date));
  expect(plan.status).toBe('planned');
  expect(
    plan.intervals.reduce((s, v) => s + (Date.parse(v.to) - Date.parse(v.from)) / 3600000, 0),
  ).toBe(4);
});
it('handles negative final prices, absent power and incomplete price days honestly', () => {
  const negative = prices().map((v) => ({ ...v, finalCentsKwh: -10 }));
  expect(planAutomation(rule(), '2026-12-01', 'Europe/Tallinn', negative).totalCostEur).toBeCloseTo(
    -0.8,
  );
  const unknown = planAutomation(rule({ powerKw: null }), '2026-12-01', 'Europe/Tallinn', prices());
  expect(unknown.expectedKwh).toBeNull();
  expect(unknown.totalCostEur).toBeNull();
  expect(
    planAutomation(
      rule(),
      '2026-12-01',
      'Europe/Tallinn',
      prices().filter((_, i) => i !== 10),
    ).status,
  ).toBe('unavailable');
});
it('plans a safety minimum even when every final price exceeds the limit', () => {
  const plan = planAutomation(
    rule({ hours: null, minOnMinutesPerDay: 30, priceLimitCentsKwh: 1 }, 'price_limit'),
    '2026-12-01',
    'Europe/Tallinn',
    prices(),
  );
  expect(
    plan.intervals.reduce((s, v) => s + (Date.parse(v.to) - Date.parse(v.from)) / 60000, 0),
  ).toBe(30);
  expect(plan.intervals.every((v) => v.reason === 'minimum_runtime')).toBe(true);
});
it('rejects infeasible daily runtime and invalid kind-specific parameters', () => {
  expect(
    planAutomation(rule({ hours: 24 }), '2027-03-28', 'Europe/Tallinn', prices('2027-03-28'))
      .reason,
  ).toBe('CONSTRAINTS_INFEASIBLE');
  expect(
    automationInputSchema.safeParse({
      integrationId: 'ha',
      entityId: 'switch.boiler',
      name: 'Boiler',
      kind: 'charge',
      params: {},
    }).success,
  ).toBe(false);
  expect(automationPatchSchema.parse({ name: 'New name' })).toEqual({ name: 'New name' });
  expect(automationPatchSchema.parse({ params: { hours: 2 } })).toEqual({ params: { hours: 2 } });
});
it('makes up missed cheap hours and subtracts only observed runtime', () => {
  const remaining = planAutomation(rule(), '2026-12-01', 'Europe/Tallinn', prices(), false, {
    notBefore: '2026-12-01T10:00:00Z',
    completedMinutes: 120,
  });
  expect(remaining.status).toBe('planned');
  expect(remaining.intervals.every((i) => i.from >= '2026-12-01T10:00:00.000Z')).toBe(true);
  expect(
    remaining.intervals.reduce((s, i) => s + (Date.parse(i.to) - Date.parse(i.from)) / 60000, 0),
  ).toBe(120);
  const completed = planAutomation(rule(), '2026-12-01', 'Europe/Tallinn', prices(), false, {
    notBefore: '2026-12-01T21:45:00Z',
    completedMinutes: 240,
  });
  expect(completed.status).toBe('planned');
  expect(completed.intervals).toHaveLength(0);
  expect(completed.totalCostEur).toBe(0);
});
it('does not interpret unknown temperature, power or energy units as valid readings', () => {
  const result = haEntities('ha', [
    {
      entity_id: 'sensor.temperature',
      state: '300',
      attributes: { device_class: 'temperature', unit_of_measurement: 'K' },
    },
    {
      entity_id: 'sensor.power',
      state: '2',
      attributes: { device_class: 'power', unit_of_measurement: 'MW' },
    },
    {
      entity_id: 'sensor.energy',
      state: '2',
      attributes: { device_class: 'energy', unit_of_measurement: 'MWh' },
    },
    {
      entity_id: 'sensor.unknown_energy',
      state: '22',
      attributes: { device_class: 'energy', unit_of_measurement: 'unknown' },
    },
    {
      entity_id: 'sensor.humidity',
      state: '120',
      attributes: { device_class: 'humidity', unit_of_measurement: '%' },
    },
  ]);
  expect(
    result.entities.map((e) => [e.temperatureC, e.powerW, e.energyKwh, e.humidityPct]),
  ).toEqual([
    [null, null, null, null],
    [null, 2000000, null, null],
    [null, null, 2000, null],
    [null, null, null, null],
    [null, null, null, null],
  ]);
});
