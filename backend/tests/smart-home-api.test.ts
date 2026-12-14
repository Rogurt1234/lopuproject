import { beforeAll, afterAll, it, expect, vi } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { DateTime } from 'luxon';
import { db } from '../src/db/client.js';
import { seed } from '../src/db/seed.js';
import { loadFixtures } from '../tests/mocks/fixtures.js';
import { inRuntimeEnvironment } from './helpers/runtime-environment.js';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';
import { homeEndpoints } from '../src/api/v8-home.js';
import { homeFixtureDocument, executeMockHome } from '../tests/mocks/v8-home.js';
import {
  runHomeActions,
  refreshHomeConnections,
  claimHomeCommands,
  acceptHomeResult,
} from '../src/services/home-runtime.js';
import { executeAutomations, planAutomations } from '../src/services/automation-runtime.js';
import { openIntegration } from '../src/services/integration-crypto.js';
import { homeRetention } from '../src/jobs/home.js';
import {
  queueHomeAction,
  integrationRequest,
  ownedIntegration,
} from '../src/services/home-connections.js';
import { homeStreamSchemas } from '../src/api/home-types.js';
import { publishStream } from '../src/services/stream.js';
const app = createApp(),
  owner = request.agent(app).set('Origin', 'http://localhost:5173'),
  stranger = request.agent(app).set('Origin', 'http://localhost:5173');
const original = { INTEGRATIONS_KEY: config.INTEGRATIONS_KEY };
let userId = '',
  haId = '',
  shellyId = '',
  ruleId = '',
  deviceId = '',
  deviceToken = '',
  switchOn = false,
  targetC = 21;
const haStates = () => [
  {
    entity_id: 'switch.boiler',
    state: switchOn ? 'on' : 'off',
    attributes: { friendly_name: 'Boiler' },
  },
  {
    entity_id: 'climate.office',
    state: 'heat',
    attributes: { temperature: targetC, current_temperature: 20, min_temp: 5, max_temp: 30 },
  },
  {
    entity_id: 'sensor.temp',
    state: '21.5',
    attributes: { device_class: 'temperature', unit_of_measurement: '°C' },
  },
  {
    entity_id: 'sensor.humidity',
    state: '42',
    attributes: { device_class: 'humidity', unit_of_measurement: '%' },
  },
  { entity_id: 'input_text.hommik_controlled_loads', state: '{}', attributes: {} },
];
const network = vi.fn<typeof fetch>(async (input, init) => {
  const url = new URL(String(input)),
    path = decodeURIComponent(url.pathname),
    body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : null;
  if (url.hostname !== 'ha.hommik.test') throw new Error('Unconfigured deterministic upstream');
  let value: unknown;
  if (path === '/api/states') value = haStates();
  else if (path === '/api/config') value = { unit_system: { temperature: '°C' } };
  else if (path === '/api/services')
    value = [{ domain: 'script', services: { hommik_safe_switch: {} } }];
  else if (path.startsWith('/api/states/'))
    value = haStates().find((s) => s.entity_id === path.slice('/api/states/'.length));
  else if (path === '/api/services/script/turn_on') {
    switchOn = (body?.variables as { on: boolean }).on;
    value = [];
  } else if (path === '/api/services/switch/turn_on') {
    switchOn = true;
    value = [];
  } else if (path === '/api/services/switch/turn_off') {
    switchOn = false;
    value = [];
  } else if (path === '/api/services/climate/set_temperature') {
    targetC = Number(body?.temperature);
    value = [];
  } else throw new Error('Unexpected HA path');
  return Response.json(value);
});
const deviceRequest = (method: 'get' | 'post', path: string, body?: object) =>
  request(app)
    [method]('/api/v1/devices/' + deviceId + path)
    .set('Authorization', 'Bearer ' + deviceToken)
    .send(body);
beforeAll(async () => {
  vi.stubGlobal('fetch', network);
  await seed();
  await loadFixtures();
  config.INTEGRATIONS_KEY = Buffer.alloc(32, 3).toString('base64');
  userId = (
    await owner
      .post('/api/v1/auth/register')
      .send({
        email: 'home-owner@hommik.test',
        displayName: 'Home Owner',
        password: 'Home-Owner!Pine_5294',
      })
      .expect(201)
  ).body.user.id as string;
  await stranger
    .post('/api/v1/auth/register')
    .send({
      email: 'home-stranger@hommik.test',
      displayName: 'Other',
      password: 'Home-Stranger!Pine_5294',
    })
    .expect(201);
  const registration = await request(app)
    .post('/api/v1/devices/register')
    .set('Origin', 'http://localhost:5173')
    .send({ hardwareSerial: 'home-tests-device-001' })
    .expect(201);
  deviceId = registration.body.deviceId as string;
  deviceToken = registration.body.deviceToken as string;
  const pairing = await request(app)
    .post('/api/v1/devices/pairing-code')
    .set('Authorization', 'Bearer ' + deviceToken)
    .send({})
    .expect(200);
  await owner.post('/api/v1/devices/pair').send({ code: pairing.body.code }).expect(200);
}, 60000);
afterAll(async () => {
  Object.assign(config, original);
  vi.unstubAllGlobals();
  await db.$disconnect();
});
it('provides a strictly valid fixture for every new endpoint', async () => {
  for (const endpoint of homeEndpoints) {
    const key = endpoint.method.toUpperCase() + ' ' + endpoint.path,
      name = homeFixtureDocument.endpointFixtures[key];
    expect(name, key).toBeTruthy();
    if (endpoint.response)
      expect(endpoint.response.safeParse(homeFixtureDocument.responses[name!]).success, key).toBe(
        true,
      );
  }
  expect(homeEndpoints).toHaveLength(28);
  for (const [type, name] of Object.entries(homeFixtureDocument.streamFixtures))
    expect(
      homeStreamSchemas[type as keyof typeof homeStreamSchemas].safeParse(
        homeFixtureDocument.responses[name],
      ).success,
      type,
    ).toBe(true);
  await expect(
    inRuntimeEnvironment(() =>
      executeMockHome(
        {
          kind: 'discover',
          operation: 'discover',
          url: null,
          secret: null,
          entityId: null,
          on: null,
          temperatureC: null,
          maxRuntimeSeconds: null,
          preferred: [],
        },
        '',
      ),
    ),
  ).rejects.toThrow('isolated test runner');
});
it('requires account identity and returns honest unconfigured snapshots', async () => {
  await request(app).get('/api/v1/me/integrations').expect(401);
  const result = await owner.get('/api/v1/me/integrations/homeassistant').expect(200);
  expect(result.body).toMatchObject({
    integration: null,
    available: false,
    reason: 'NOT_CONNECTED',
  });
  expect(
    (await owner.get('/api/v1/me/integrations/homeassistant/entities').expect(200)).body,
  ).toMatchObject({
    items: [],
    truncated: false,
    available: false,
    updatedAt: expect.any(String),
    stale: false,
  });
  const indoor = await owner.get('/api/v1/me/integrations/indoor').expect(200);
  expect(indoor.body).toMatchObject({ temperatureC: null, humidityPct: null, available: false });
  await deviceRequest('get', '/home').expect(200);
});
it('validates public/LAN destinations, ownership, encryption configuration and first token', async () => {
  await owner
    .put('/api/v1/me/integrations/homeassistant')
    .send({ url: 'http://192.168.1.2:8123/' })
    .expect(400);
  await owner
    .put('/api/v1/me/integrations/homeassistant')
    .send({ url: 'https://127.0.0.1/' })
    .expect(400);
  await owner
    .put('/api/v1/me/integrations/homeassistant')
    .send({ url: 'https://ha.hommik.test/' })
    .expect(400);
  await owner
    .put('/api/v1/me/integrations/homeassistant')
    .send({
      url: 'http://192.168.1.2:8123/',
      transport: 'agent',
      token: 'a-real-long-lived-token',
      deviceId: 'unknown',
    })
    .expect(404);
  config.INTEGRATIONS_KEY = '';
  await owner
    .put('/api/v1/me/integrations/homeassistant')
    .send({ url: 'https://ha.hommik.test/', token: 'a-real-long-lived-token' })
    .expect(503);
  config.INTEGRATIONS_KEY = Buffer.alloc(32, 3).toString('base64');
});
it('connects HA using encrypted credentials, refreshes real-mode states and selected indoor sensors', async () => {
  const connected = await owner
    .put('/api/v1/me/integrations/homeassistant')
    .send({
      url: 'https://ha.hommik.test/',
      token: 'a-real-long-lived-token',
      indoorTemperatureEntityId: 'sensor.temp',
      indoorHumidityEntityId: 'sensor.humidity',
    })
    .expect(200);
  haId = connected.body.integration.id as string;
  expect(connected.body.integration.connected).toBe(false);
  expect(JSON.stringify(connected.body)).not.toContain('a-real-long-lived-token');
  const row = await db.homeIntegration.findUniqueOrThrow({ where: { id: haId } });
  expect(row.secret).not.toContain('a-real-long-lived-token');
  expect(openIntegration(row.secret, `home:${userId}:${haId}`)).toEqual({
    value: 'a-real-long-lived-token',
  });
  await runHomeActions();
  const states = await owner.get('/api/v1/me/integrations/homeassistant/entities').expect(200);
  expect(states.body.items).toHaveLength(4);
  expect(states.body.available).toBe(true);
  expect(
    (await owner.get('/api/v1/me/integrations/homeassistant').expect(200)).body.integration
      .automationReady,
  ).toBe(true);
  expect((await owner.get('/api/v1/me/integrations/indoor').expect(200)).body).toMatchObject({
    temperatureC: 21.5,
    humidityPct: 42,
    available: true,
  });
  expect((await owner.get('/api/v1/me/integrations').expect(200)).body.integrations).toHaveLength(
    1,
  );
  await stranger.get('/api/v1/me/integrations/actions/' + connected.body.action.id).expect(404);
});
it('confirms controls from observations, resolves toggle once, and rejects reused IDs with different input', async () => {
  const body = { requestId: randomUUID(), entityId: 'switch.boiler', action: 'toggle' },
    first = await owner
      .post('/api/v1/me/integrations/homeassistant/services')
      .send(body)
      .expect(202);
  await runHomeActions();
  expect(switchOn).toBe(true);
  const repeated = await owner
    .post('/api/v1/me/integrations/homeassistant/services')
    .send(body)
    .expect(202);
  expect(repeated.body.action.id).toBe(first.body.action.id);
  expect(repeated.body.action.status).toBe('succeeded');
  await owner
    .post('/api/v1/me/integrations/homeassistant/services')
    .send({ ...body, action: 'off' })
    .expect(409);
  await owner
    .post('/api/v1/me/integrations/homeassistant/services')
    .send({
      requestId: randomUUID(),
      entityId: 'climate.office',
      action: 'temperature',
      temperatureC: 23,
    })
    .expect(202);
  await runHomeActions();
  expect(targetC).toBe(23);
  await owner
    .post('/api/v1/me/integrations/homeassistant/services')
    .send({
      requestId: randomUUID(),
      entityId: 'climate.office',
      action: 'temperature',
      temperatureC: 32,
    })
    .expect(202);
  await runHomeActions();
  const action = await owner
    .get('/api/v1/me/integrations/actions/' + first.body.action.id)
    .expect(200);
  expect(action.body.action.result.entity.state).toBe('on');
});
it('connects Shelly only through its owner bridge, claims commands once and validates observations', async () => {
  const connected = await owner
    .post('/api/v1/me/integrations/shelly')
    .send({
      deviceId,
      url: 'http://192.168.1.50/',
      name: 'Plug',
      password: 'device-private-password',
    })
    .expect(201);
  shellyId = connected.body.integration.id as string;
  const claim = await deviceRequest('post', '/home-commands/claim', {}).expect(200),
    command = claim.body.commands[0];
  expect(command.secret).toBe('device-private-password');
  expect(
    (await deviceRequest('post', '/home-commands/claim', {}).expect(200)).body.commands,
  ).toHaveLength(0);
  await deviceRequest('post', '/home-commands/' + command.id + '/result', {
    claimToken: randomUUID(),
    success: true,
    observation: {
      kind: 'shelly',
      status: { 'switch:0': { output: false, apower: 0, aenergy: { total: 1000 } } },
    },
  }).expect(409);
  const result = {
    claimToken: command.claimToken,
    success: true,
    observation: {
      kind: 'shelly',
      status: { 'switch:0': { output: false, apower: 0, aenergy: { total: 1000 } } },
    },
  };
  const before = await db.streamMessage.count({
    where: { type: 'home.updated', recipientUserId: userId },
  });
  await Promise.all(
    Array.from({ length: 3 }, () =>
      deviceRequest('post', '/home-commands/' + command.id + '/result', result).expect(204),
    ),
  );
  await deviceRequest('post', '/home-commands/' + command.id + '/result', result).expect(204);
  expect(
    await db.streamMessage.count({ where: { type: 'home.updated', recipientUserId: userId } }),
  ).toBe(before + 1);
  expect(
    (await owner.get('/api/v1/me/integrations/shelly').expect(200)).body.integrations,
  ).toHaveLength(1);
  expect(
    (await owner.get('/api/v1/me/integrations/shelly/' + shellyId).expect(200)).body.items[0]
      .energyKwh,
  ).toBe(1);
  await stranger.get('/api/v1/me/integrations/shelly/' + shellyId).expect(404);
  await deviceRequest('post', '/home/actions', {
    integrationId: shellyId,
    requestId: randomUUID(),
    entityId: 'switch:0',
    action: 'on',
  }).expect(202);
  const next = (await deviceRequest('post', '/home-commands/claim', {}).expect(200)).body
    .commands[0];
  await deviceRequest('post', '/home-commands/' + next.id + '/result', {
    claimToken: next.claimToken,
    success: true,
    observation: {
      kind: 'shelly',
      status: { 'switch:0': { output: true, apower: 1000, aenergy: { total: 1001 } } },
    },
  }).expect(204);
});
it('discovers bounded LAN devices and supports absolute Shelly switch operations', async () => {
  const discovery = await owner
      .post('/api/v1/me/integrations/shelly/discover')
      .send({ deviceId })
      .expect(202),
    claim = (await deviceRequest('post', '/home-commands/claim', {}).expect(200)).body.commands[0];
  expect(claim.kind).toBe('discover');
  await deviceRequest('post', '/home-commands/' + claim.id + '/result', {
    claimToken: claim.claimToken,
    success: true,
    observation: {
      kind: 'discovery',
      devices: [
        { name: 'Plug', url: 'http://192.168.1.50/', model: 'Plus 1PM', mac: null, gen: 2 },
      ],
    },
  }).expect(204);
  expect(
    (await owner.get('/api/v1/me/integrations/actions/' + discovery.body.action.id).expect(200))
      .body.action.result.devices,
  ).toHaveLength(1);
  await owner
    .post('/api/v1/me/integrations/shelly/' + shellyId + '/switch')
    .send({ requestId: randomUUID(), entityId: 'switch:0', action: 'off' })
    .expect(202);
  const command = (await deviceRequest('post', '/home-commands/claim', {}).expect(200)).body
    .commands[0];
  await deviceRequest('post', '/home-commands/' + command.id + '/result', {
    claimToken: command.claimToken,
    success: true,
    observation: {
      kind: 'shelly',
      status: { 'switch:0': { output: false, apower: 0, aenergy: { total: 1002 } } },
    },
  }).expect(204);
});
it('creates and patches rules without resetting defaults; plans only dated final prices', async () => {
  const created = await owner
    .post('/api/v1/me/automations')
    .send({
      integrationId: haId,
      entityId: 'switch.boiler',
      name: 'Boiler',
      kind: 'cheapest_hours',
      params: { hours: 4, powerKw: 2, minOnMinutesPerDay: 30, maxRuntimeMinutes: 120 },
    })
    .expect(201);
  ruleId = created.body.rule.id as string;
  const patched = await owner
    .patch('/api/v1/me/automations/' + ruleId)
    .send({ name: 'Cheapest boiler' })
    .expect(200);
  expect(patched.body.rule).toMatchObject({
    enabled: true,
    params: { hours: 4, minOnMinutesPerDay: 30 },
  });
  const tomorrow = DateTime.now().setZone('Europe/Tallinn').plus({ days: 1 }).toISODate()!;
  const schedule = await owner
    .get('/api/v1/me/automations/' + ruleId + '/schedule?date=' + tomorrow)
    .expect(200);
  expect(schedule.body.status).toBe('planned');
  expect(schedule.body.expectedKwh).toBe(8);
  expect(schedule.body.totalCostEur).toBeTypeOf('number');
  const future = await owner
    .get('/api/v1/me/automations/' + ruleId + '/schedule?date=2030-01-01')
    .expect(200);
  expect(future.body).toMatchObject({ status: 'unavailable', intervals: [], totalCostEur: null });
  await owner.get('/api/v1/me/automations/' + ruleId).expect(200);
  expect((await owner.get('/api/v1/me/automations').expect(200)).body.rules).toHaveLength(1);
  await stranger.get('/api/v1/me/automations/' + ruleId).expect(404);
  await owner
    .patch('/api/v1/me/automations/' + ruleId)
    .send({ params: { priceLimitCentsKwh: 20 } })
    .expect(400);
});
it('enforces explicit bounded overrides, executes OFF, and logs confirmed actions', async () => {
  await owner
    .post('/api/v1/me/automations/' + ruleId + '/override')
    .send({ mode: 'on' })
    .expect(400);
  await owner
    .post('/api/v1/me/automations/' + ruleId + '/override')
    .send({ mode: 'on', until: new Date(Date.now() + 3 * 3600000).toISOString() })
    .expect(400);
  await owner
    .post('/api/v1/me/automations/' + ruleId + '/override')
    .send({ mode: 'off', until: new Date(Date.now() + 3600000).toISOString() })
    .expect(200);
  await executeAutomations();
  await runHomeActions();
  await executeAutomations();
  expect(switchOn).toBe(false);
  const actions = await owner
    .get('/api/v1/me/automations/' + ruleId + '/actions?limit=1')
    .expect(200);
  expect(actions.body.items[0]).toMatchObject({ on: false, status: 'succeeded' });
  await owner.get('/api/v1/me/automations/' + ruleId + '/actions?cursor=unknown').expect(400);
  await deviceRequest('post', '/automations/' + ruleId + '/override', { mode: 'auto' }).expect(200);
  const savings = await owner.get('/api/v1/me/automations/savings').expect(200);
  expect(savings.body.rules[0]).toMatchObject({
    measuredKwh: null,
    savingsEur: null,
    measurement: 'unavailable',
  });
  await planAutomations();
});
it('keeps state streams private and scopes device endpoints to the authenticated display', async () => {
  await expect(
    publishStream('home.updated', {
      integrationId: haId,
      entities: [],
      updatedAt: new Date().toISOString(),
      stale: false,
    }),
  ).rejects.toThrow();
  await deviceRequest('get', '/home').expect(200);
  await request(app)
    .get('/api/v1/devices/unknown/home')
    .set('Authorization', 'Bearer ' + deviceToken)
    .expect(403);
  await request(app)
    .get('/api/v1/me/automations')
    .set('Authorization', 'Bearer ' + deviceToken)
    .expect(403);
});
it('rejects late execution attempts, exposes failures, and refreshes stale connections', async () => {
  await db.homeIntegration.update({
    where: { id: shellyId },
    data: { lastSuccessAt: new Date(Date.now() - 120000) },
  });
  await db.device.update({ where: { id: deviceId }, data: { lastSeenAt: new Date() } });
  await refreshHomeConnections();
  let device = await db.device.findUniqueOrThrow({ where: { id: deviceId } }),
    claimed = (await claimHomeCommands(device)).commands[0]!;
  await db.homeAction.update({
    where: { id: claimed.id },
    data: { leaseUntil: new Date(Date.now() - 1000) },
  });
  const reclaimed = (await claimHomeCommands(device)).commands[0]!;
  expect(reclaimed.claimToken).not.toBe(claimed.claimToken);
  await expect(
    acceptHomeResult(device, claimed.id, {
      claimToken: claimed.claimToken,
      success: false,
      errorCode: 'HOME_AUTH_REJECTED',
    }),
  ).rejects.toThrow();
  await acceptHomeResult(device, reclaimed.id, {
    claimToken: reclaimed.claimToken,
    success: false,
    errorCode: 'HOME_AUTH_REJECTED',
  });
  expect(
    (await owner.get('/api/v1/me/integrations/actions/' + claimed.id).expect(200)).body.action
      .status,
  ).toBe('failed');
  await db.device.update({ where: { id: deviceId }, data: { generation: { increment: 1 } } });
  await expect(claimHomeCommands(device)).rejects.toThrow();
  device = await db.device.findUniqueOrThrow({ where: { id: deviceId } });
  expect(device.generation).toBeGreaterThan(1);
});
it('prioritizes OFF over refresh and records LAN failures without private addresses', async () => {
  const integration = await ownedIntegration(userId, shellyId);
  await queueHomeAction(
    userId,
    integration,
    integrationRequest(integration),
    'priority-refresh:' + randomUUID(),
  );
  const off = await queueHomeAction(
    userId,
    integration,
    integrationRequest(integration, 'switch', { entityId: 'switch:0', on: false }),
    'priority-off:' + randomUUID(),
  );
  const device = await db.device.findUniqueOrThrow({ where: { id: deviceId } }),
    claim = (await claimHomeCommands(device)).commands[0]!;
  expect(claim.id).toBe(off.id);
  await acceptHomeResult(device, claim.id, {
    claimToken: claim.claimToken,
    success: false,
    errorCode: 'HOME_AUTH_REJECTED',
  });
  const failure = await db.fetchFailure.findFirstOrThrow({
    where: { provider: 'shelly' },
    orderBy: { lastFailedAt: 'desc' },
  });
  expect(failure.operation).toMatch(/^[a-f0-9]{20}$/);
  expect(JSON.stringify(failure)).not.toContain('192.168');
  expect(
    await db.streamMessage.count({
      where: { type: 'device.home.updated', recipientDeviceId: deviceId },
    }),
  ).toBeGreaterThan(0);
});
it('deletes rules and connections, preserving a queued safety OFF and purging old results', async () => {
  await owner.delete('/api/v1/me/automations/' + ruleId).expect(204);
  await owner.get('/api/v1/me/automations/' + ruleId).expect(404);
  expect(
    await db.homeAction.count({ where: { userId, kind: 'switch', status: 'queued' } }),
  ).toBeGreaterThan(0);
  await owner.delete('/api/v1/me/integrations/shelly/' + shellyId).expect(204);
  await owner.delete('/api/v1/me/integrations/homeassistant').expect(204);
  expect((await owner.get('/api/v1/me/integrations').expect(200)).body.integrations).toHaveLength(
    0,
  );
  await homeRetention();
  const month = DateTime.now().setZone('Europe/Tallinn').toFormat('yyyy-MM');
  expect(
    (await owner.get('/api/v1/me/automations/savings?month=' + month).expect(200)).body.rules,
  ).toHaveLength(0);
});
