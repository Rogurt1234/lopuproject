import { beforeEach, afterAll, it, expect, vi } from 'vitest';
import { db } from '../src/db/client.js';
import { executePublicHome, homeRequestSchema } from '../src/services/home-provider.js';
const options = (extra: object = {}) =>
  homeRequestSchema.parse({
    kind: 'homeassistant',
    operation: 'refresh',
    url: 'https://home.hommik.test/',
    secret: 'a-private-long-lived-token',
    entityId: null,
    on: null,
    temperatureC: null,
    maxRuntimeSeconds: null,
    preferred: [],
    ...extra,
  });
let on = false,
  helper = true,
  available = true,
  unit = '°C',
  target = 21,
  update = true,
  unauthorized = false,
  transient = false;
const states = () => [
  {
    entity_id: 'switch.boiler',
    state: available ? (on ? 'on' : 'off') : 'unavailable',
    attributes: { friendly_name: 'Boiler' },
  },
  {
    entity_id: 'climate.office',
    state: available ? 'heat' : 'unavailable',
    attributes: {
      current_temperature: unit === '°F' ? 68 : 20,
      temperature: target,
      min_temp: unit === '°F' ? 50 : 10,
      max_temp: unit === '°F' ? 86 : 30,
    },
  },
  ...(helper
    ? [{ entity_id: 'input_text.hommik_controlled_loads', state: '{}', attributes: {} }]
    : []),
];
const network = vi.fn<typeof fetch>(async (input, init) => {
  const path = decodeURIComponent(new URL(String(input)).pathname);
  expect(new Headers(init?.headers).get('authorization')).toBe('Bearer a-private-long-lived-token');
  expect(init?.signal).toBeTruthy();
  if (unauthorized) return Response.json({}, { status: 401 });
  if (path === '/api/states' && transient) {
    transient = false;
    return Response.json({}, { status: 503 });
  }
  if (path === '/api/states') return Response.json(states());
  if (path === '/api/config') return Response.json({ unit_system: { temperature: unit } });
  if (path === '/api/services')
    return Response.json([
      { domain: 'script', services: helper ? { hommik_safe_switch: {} } : {} },
    ]);
  if (path.startsWith('/api/states/'))
    return Response.json(states().find((s) => s.entity_id === path.slice(12)));
  const body = JSON.parse(String(init?.body)) as {
    temperature?: number;
    variables?: { on: boolean; max_runtime_seconds: number };
  };
  if (update) {
    if (path === '/api/services/climate/set_temperature') target = body.temperature!;
    else if (path === '/api/services/script/turn_on') on = body.variables!.on;
    else on = path.endsWith('/turn_on');
  }
  return Response.json([]);
});
beforeEach(() => {
  on = false;
  helper = true;
  available = true;
  unit = '°C';
  target = 21;
  update = true;
  unauthorized = false;
  transient = false;
  network.mockClear();
  vi.stubGlobal('fetch', network);
});
afterAll(async () => {
  vi.unstubAllGlobals();
  await db.$disconnect();
});
const execute = (extra: object = {}) =>
  executePublicHome(options(extra), 'integration', 'action', new Date(Date.now() + 120000));
it('retries a transient read and returns actual HA states', async () => {
  transient = true;
  const result = await execute();
  expect(result).toMatchObject({ kind: 'refresh', automationReady: true, truncated: false });
  expect(network).toHaveBeenCalledTimes(4);
});
it('never retries rejected credentials or substitutes fixture states', async () => {
  unauthorized = true;
  await expect(execute()).rejects.toMatchObject({ code: 'HOME_AUTH_REJECTED' });
  expect(network).toHaveBeenCalledTimes(3);
});
it('rejects invalid transports, entity paths and unavailable state before control', async () => {
  await expect(execute({ kind: 'shelly' })).rejects.toMatchObject({
    code: 'HOME_TRANSPORT_INVALID',
  });
  await expect(
    execute({ operation: 'switch', entityId: 'switch/../../other', on: true }),
  ).rejects.toMatchObject({ code: 'HOME_ENTITY_INVALID' });
  available = false;
  await expect(
    execute({ operation: 'switch', entityId: 'switch.boiler', on: true }),
  ).rejects.toMatchObject({ code: 'HOME_STATE_UNAVAILABLE' });
});
it('requires local helpers for automatic ON and never sends an expired ON', async () => {
  helper = false;
  await expect(
    execute({ operation: 'switch', entityId: 'switch.boiler', on: true, maxRuntimeSeconds: 60 }),
  ).rejects.toMatchObject({ code: 'HOME_FAILSAFE_REQUIRED' });
  helper = true;
  await expect(
    executePublicHome(
      options({ operation: 'switch', entityId: 'switch.boiler', on: true, maxRuntimeSeconds: 60 }),
      'integration',
      'action',
      new Date(Date.now() - 1000),
    ),
  ).rejects.toMatchObject({ code: 'HOME_ACTION_EXPIRED' });
  expect(network.mock.calls.every(([, init]) => init?.method === 'GET')).toBe(true);
});
it('confirms bounded ON, helper OFF, ordinary OFF and Fahrenheit targets from follow-up observations', async () => {
  await expect(
    execute({ operation: 'switch', entityId: 'switch.boiler', on: true, maxRuntimeSeconds: 60 }),
  ).resolves.toMatchObject({ kind: 'service', entity: { state: 'on' } });
  await expect(
    execute({ operation: 'switch', entityId: 'switch.boiler', on: false }),
  ).resolves.toMatchObject({ kind: 'service', entity: { state: 'off' } });
  helper = false;
  on = true;
  await expect(
    execute({ operation: 'switch', entityId: 'switch.boiler', on: false }),
  ).resolves.toMatchObject({ kind: 'service', entity: { state: 'off' } });
  unit = '°F';
  target = 70;
  const changed = await execute({
    operation: 'temperature',
    entityId: 'climate.office',
    temperatureC: 23,
  });
  expect(changed.kind === 'service' && changed.entity.targetC).toBeCloseTo(23);
  expect(target).toBeCloseTo(73.4);
});
it('rejects unsupported temperature domains, unknown units and native temperature limits', async () => {
  await expect(
    execute({ operation: 'temperature', entityId: 'switch.boiler', temperatureC: 20 }),
  ).rejects.toMatchObject({ code: 'HOME_TEMPERATURE_UNSUPPORTED' });
  unit = 'K';
  await expect(
    execute({ operation: 'temperature', entityId: 'climate.office', temperatureC: 20 }),
  ).rejects.toMatchObject({ code: 'HOME_TEMPERATURE_UNSUPPORTED' });
  unit = '°C';
  await expect(
    execute({ operation: 'temperature', entityId: 'climate.office', temperatureC: 35 }),
  ).rejects.toMatchObject({ code: 'HOME_TEMPERATURE_RANGE' });
});
it('does not claim a successful service when HA only acknowledges it', async () => {
  update = false;
  await expect(
    execute({ operation: 'switch', entityId: 'switch.boiler', on: true }),
  ).rejects.toMatchObject({ code: 'HOME_STATE_UNCONFIRMED' });
});
