import { authenticatedRequests } from './helpers/authenticated-requests.js';
import { beforeAll, afterAll, it, expect, vi } from 'vitest';
import request from 'supertest';
import { z } from 'zod';
import { createApp } from '../src/app.js';
import { db } from '../src/db/client.js';
import { seed } from '../src/db/seed.js';
import { config } from '../src/config.js';
import { loadFixtures } from '../tests/mocks/fixtures.js';
import { v4Endpoints } from '../src/api/v4-schemas.js';
import { layerIds, collectionSchema } from '../src/api/v4-types.js';
import { saveObservations } from '../src/services/maps/store.js';
import { evaluateAlertRules } from '../src/services/alert-rules.js';
import { writeCache } from '../src/services/cache.js';
const viewerRequest = authenticatedRequests();

const app = createApp(),
  member = request.agent(app).set('Origin', 'http://localhost:5173'),
  stranger = request.agent(app).set('Origin', 'http://localhost:5173'),
  network = vi.fn<typeof fetch>();
let userId = '',
  ruleId = '',
  notificationId = '';
const credentials = {
  FIRMS_MAP_KEY: config.FIRMS_MAP_KEY,
  AISSTREAM_KEY: config.AISSTREAM_KEY,
  OPENSKY_LICENSED: config.OPENSKY_LICENSED,
};
beforeAll(async () => {
  Object.assign(config, {
    FIRMS_MAP_KEY: 'test-key',
    AISSTREAM_KEY: 'test-key',
    OPENSKY_LICENSED: true,
  });
  vi.stubGlobal('fetch', network.mockRejectedValue(new Error('No network in fixtures')));
  await seed();
  await loadFixtures();
  for (const [client, email] of [
    [member, 'v4-member@hommik.test'],
    [stranger, 'v4-other@hommik.test'],
  ] as const) {
    const r = await client
      .post('/api/v1/auth/register')
      .send({ email, password: 'v4-private-password', displayName: 'Map user' })
      .expect(201);
    if (client === member) userId = String(r.body.user.id);
  }
}, 60000);
afterAll(async () => {
  Object.assign(config, credentials);
  vi.unstubAllGlobals();
  await db.$disconnect();
});
it.each(
  v4Endpoints
    .filter((e) => e.method === 'get' && !e.auth && e.path !== '/layers/:id')
    .map((e) => [e.path, e.response] as const),
)('validates GET %s against the contract', async (path, schema) => {
  const url = path.replace(':iso2', 'FI');
  const r = await viewerRequest(app)
    .get('/api/v1' + url)
    .expect(200);
  expect(schema!.safeParse(r.body).success).toBe(true);
});
it.each(layerIds)('returns valid GeoJSON for %s', async (id) => {
  const r = await viewerRequest(app)
    .get(`/api/v1/layers/${id}`)
    .query({
      ...(id === 'flights' ? { bbox: '24,59,26,61' } : {}),
      ...(id === 'news-events' ? {} : { to: new Date(Date.now() - 10 * 60000).toISOString() }),
    })
    .expect(200);
  const parsed = collectionSchema.parse(r.body);
  expect(parsed.available).toBe(true);
  expect(parsed.features.length).toBeGreaterThan(0);
  expect(parsed.features.every((f) => f.properties.layer === id)).toBe(true);
});
it('filters points by bbox and half-open historical time ranges', async () => {
  await saveObservations('earthquakes', [
    {
      externalId: 'v4-history',
      title: 'Historical earthquake',
      geometry: { type: 'Point', coordinates: [10, 20] },
      severity: 80,
      startedAt: new Date('2026-01-01T12:00:00Z'),
      endedAt: new Date('2026-01-01T12:00:00Z'),
      updatedAt: new Date('2026-01-01T12:00:00Z'),
      source: 'usgs',
      sourceUrl: 'https://earthquake.usgs.gov/',
      data: {},
    },
  ]);
  const query = '?from=2026-01-01&to=2026-01-02&bbox=9,19,11,21&zoom=5';
  expect(
    (
      await viewerRequest(app)
        .get('/api/v1/layers/earthquakes' + query)
        .expect(200)
    ).body.features.map((f: { properties: { title: string } }) => f.properties.title),
  ).toEqual(['Historical earthquake']);
  expect(
    (
      await viewerRequest(app)
        .get('/api/v1/layers/earthquakes?from=2026-01-02&to=2026-01-03')
        .expect(200)
    ).body.features,
  ).toEqual([]);
  expect(
    (
      await viewerRequest(app)
        .get('/api/v1/layers/earthquakes' + query.replace('9,19,11,21', '30,30,31,31'))
        .expect(200)
    ).body.features,
  ).toEqual([]);
  const summary = (
    await viewerRequest(app)
      .get('/api/v1/timeline/summary?from=2026-01-01&to=2026-01-03&bucket=day')
      .expect(200)
  ).body;
  expect(summary.buckets).toHaveLength(2);
  expect(summary.buckets[0].counts.earthquakes).toBe(1);
  expect(summary.buckets[1].counts.earthquakes).toBe(0);
  expect(Object.keys(summary.buckets[0].counts)).toHaveLength(11);
});
it('returns country timeline news belonging only to that country and supports event time travel', async () => {
  const r = await viewerRequest(app).get('/api/v1/countries/UA/timeline').expect(200);
  expect(r.body.news.length).toBeGreaterThan(0);
  expect(
    r.body.news.every((a: { countries: { iso2: string }[] }) =>
      a.countries.some((c) => c.iso2 === 'UA'),
    ),
  ).toBe(true);
  const old = await viewerRequest(app)
    .get('/api/v1/events?from=2020-01-01&to=2020-01-02')
    .expect(200);
  expect(old.body.events).toEqual([]);
});
it.each([
  ['/layers/unknown', 404],
  ['/layers/flights?zoom=23', 400],
  ['/layers/flights?bbox=181,-90,182,90', 400],
  ['/layers/ships?bbox=1,2,1,3', 400],
  ['/layers/natural?bbox=bad', 400],
  ['/layers/natural?from=2026-02-30', 400],
  ['/layers/natural?from=2026-01-02&to=2026-01-01', 400],
  ['/layers/natural?limit=5001', 400],
  ['/timeline/summary?from=2020-01-01&to=2026-01-01', 400],
  ['/timeline/summary?from=2026-01-01&to=2026-04-01&bucket=hour', 400],
  ['/signals/macro?region=bad', 400],
  ['/countries/ZZ', 404],
  ['/countries/bad', 400],
  ['/countries/FI/timeline?limit=0', 400],
] as const)('rejects %s with %i', async (path, status) => {
  await viewerRequest(app)
    .get('/api/v1' + path)
    .expect(status);
});
it('requires authentication for every alert-rule mutation', async () => {
  await request(app).get('/api/v1/me/alert-rules').expect(401);
  for (const method of ['post', 'put', 'delete'] as const)
    await request(app)
      [method]('/api/v1/me/alert-rules')
      .send(
        method === 'post' ? { type: 'keyword', params: { keyword: 'test' } } : { id: 'missing' },
      )
      .expect(401);
});
it('creates every alert rule variant, checks params and owns CRUD aliases', async () => {
  const inputs = [
    { type: 'layer', params: { layer: 'earthquakes', bbox: [9, 19, 11, 21] } },
    { type: 'country', params: { iso2: 'fi' } },
    { type: 'keyword', params: { keyword: 'earthquake' } },
    { type: 'interconnector', params: { id: 'estlink-2', statuses: ['outage'] } },
    { type: 'electricity', params: { direction: 'below', threshold: -1 } },
    { type: 'price', params: { kind: 'electricity', direction: 'above', threshold: 25 } },
    { type: 'aurora', params: { thresholdKp: 5.5 } },
    {
      type: 'price',
      params: { kind: 'market', symbol: 'aapl', direction: 'above', threshold: 0.01 },
    },
  ];
  const ids: string[] = [];
  for (const input of inputs) {
    const r = await member.post('/api/v1/me/alert-rules').send(input).expect(201);
    ids.push(String(r.body.rule.id));
  }
  ruleId = ids.at(-1)!;
  const listed = await member.get('/api/v1/me/alert-rules').expect(200);
  expect(listed.body.rules).toHaveLength(inputs.length);
  expect(
    listed.body.rules.some((rule: { params: { iso2?: string } }) => rule.params.iso2 === 'FI'),
  ).toBe(true);
  await stranger
    .put('/api/v1/me/alert-rules/' + ruleId)
    .send({ enabled: false })
    .expect(404);
  await stranger.delete('/api/v1/me/alert-rules/' + ruleId).expect(404);
  await member.put('/api/v1/me/alert-rules').send({ id: ids[0], enabled: false }).expect(200);
  await member
    .put('/api/v1/me/alert-rules/' + ids[1])
    .send({ minSeverity: 70 })
    .expect(200);
  await member.delete('/api/v1/me/alert-rules').send({ id: ids[0] }).expect(204);
  for (const id of ids.slice(1, -1))
    await member.delete('/api/v1/me/alert-rules/' + id).expect(204);
  await member
    .post('/api/v1/me/alert-rules')
    .send({ type: 'layer', params: { layer: 'fake' } })
    .expect(400);
  await member
    .post('/api/v1/me/alert-rules')
    .send({ type: 'country', params: { iso2: 'ZZ' } })
    .expect(404);
  await member
    .post('/api/v1/me/alert-rules')
    .send({ type: 'keyword', params: { keyword: 'x', unexpected: true } })
    .expect(400);
  await member
    .put('/api/v1/me/alert-rules/' + ruleId)
    .send({ minSeverity: 101 })
    .expect(400);
});
it('evaluates fresh prices, deduplicates, rearms and keeps notifications private', async () => {
  const first = await evaluateAlertRules(userId);
  expect(first.created).toBe(1);
  expect((await evaluateAlertRules(userId)).created).toBe(0);
  const notifications = await member.get('/api/v1/me/notifications').expect(200);
  const notification = z
    .object({ notifications: z.array(z.object({ id: z.string(), ruleId: z.string().nullable() })) })
    .parse(notifications.body)
    .notifications.find((n) => n.ruleId === ruleId)!;
  notificationId = notification.id;
  expect((await stranger.get('/api/v1/me/notifications').expect(200)).body.notifications).toEqual(
    [],
  );
  await stranger.post('/api/v1/me/notifications/' + notificationId + '/read').expect(404);
  expect(
    (await member.post('/api/v1/me/notifications/' + notificationId + '/read').expect(200)).body
      .notification.readAt,
  ).toBeTruthy();
  const again = await member
    .post('/api/v1/me/notifications/' + notificationId + '/read')
    .expect(200);
  expect(again.body.notification.readAt).toBeTruthy();
  const privateFrame = await db.streamMessage.findFirst({
    where: { recipientUserId: userId, type: 'alert.triggered' },
  });
  expect(privateFrame).toBeTruthy();
  await member
    .put('/api/v1/me/alert-rules/' + ruleId)
    .send({ params: { kind: 'market', symbol: 'AAPL', direction: 'below', threshold: 0.01 } })
    .expect(200);
  expect((await evaluateAlertRules(userId)).created).toBe(0);
  await member.delete('/api/v1/me/alert-rules/' + ruleId).expect(204);
});
it('round-trips an aurora rule through canonical reads and validates partial edits', async () => {
  const endpoint = '/api/v1/me/alert-rules';
  const accept = 'application/vnd.hommik.v2+json';
  const create = await member
    .post(endpoint)
    .set('Accept', accept)
    .send({ type: 'aurora', params: { thresholdKp: 0 } })
    .expect(201);
  const { id } = create.body.data.rule;
  expect(create.body.data.rule).toMatchObject({ type: 'aurora', params: { thresholdKp: 0 } });
  const update = await member
    .put(endpoint)
    .set('Accept', accept)
    .send({ id, params: { thresholdKp: 9 } })
    .expect(200);
  expect(update.body.data.rule).toMatchObject({ type: 'aurora', params: { thresholdKp: 9 } });
  await member
    .put(endpoint + '/' + id)
    .send({ params: { thresholdKp: 9.1 } })
    .expect(400);
  await member
    .put(endpoint + '/' + id)
    .send({ type: 'country' })
    .expect(400);
  await member
    .put(endpoint + '/' + id)
    .send({ type: 'country', params: { thresholdKp: 4 } })
    .expect(400);
  const read = await member.get(endpoint).set('Accept', accept).expect(200);
  expect(read.body.data.items).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ id, type: 'aurora', params: { thresholdKp: 9 } }),
    ]),
  );
  const otherType = await member
    .put(endpoint + '/' + id)
    .send({ type: 'country', params: { iso2: 'fi' } })
    .expect(200);
  expect(otherType.body.rule).toMatchObject({ type: 'country', params: { iso2: 'FI' } });
  await member.delete(endpoint + '/' + id).expect(204);
});

it('preserves source health and cached country indicators when upstream requests fail', async () => {
  const health = await viewerRequest(app).get('/health').expect(200);
  expect(health.body.dataSources.length).toBeGreaterThan(20);
  const profile = await viewerRequest(app).get('/api/v1/countries/FI').expect(200);
  expect(profile.body.profile.population).toBeGreaterThan(0);
  expect(profile.body.indicators.items[0].values).toHaveLength(5);
  await writeCache(
    'v4:central-bank:ecb',
    { rates: [{ id: 'test', name: 'Test', ratePct: 2, from: null }], nextMeeting: null },
    86400000,
    'fixture',
  );
});
it('supplies non-EUR ECB rates and explicitly empty sections for unsupported country data', async () => {
  const gb = (await viewerRequest(app).get('/api/v1/countries/GB').expect(200)).body;
  expect(gb.exchangeRate.code).toBe('GBP');
  expect(gb.exchangeRate.rate).toBeGreaterThan(0);
  const aq = (await viewerRequest(app).get('/api/v1/countries/AQ').expect(200)).body;
  expect(aq.profile.population).toBeNull();
  expect(aq.weather.available).toBe(false);
  expect(aq.estonia.travelAdvisory.exists).toBeNull();
  expect(aq.exchangeRate.rate).toBeNull();
});
