import express from 'express';
import type { RequestHandler } from 'express';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { DateTime } from 'luxon';
import { beforeEach, expect, it, vi } from 'vitest';
import { z } from 'zod';
const mocks = vi.hoisted(() => ({ session: vi.fn(), device: vi.fn() }));
vi.mock('../src/services/activity-sketch.js', () => ({
  recordActiveUser: vi.fn(),
  flushActivity: vi.fn(async () => undefined),
}));
vi.mock('../src/db/client.js', () => ({
  db: {
    session: { findUnique: mocks.session },
    device: { findUnique: mocks.device },
  },
}));
vi.mock('../src/middleware/features.js', () => {
  const featureGates: RequestHandler = (_req, _res, next) => next();
  return { featureGates };
});
vi.mock('../src/services/maps/layers.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/services/maps/layers.js')>()),
  listLayers: async () => ({ layers: [], updatedAt: new Date().toISOString(), stale: false }),
}));
import fixtures from '../tests/mocks/data/v27-timezones.json' with { type: 'json' };
import energy from '../tests/mocks/data/v5.json' with { type: 'json' };
import { requestContext } from '../src/lib/request-context.js';
import {
  calendarNow,
  calendarZone,
  dayRange,
  localDate,
  timezoneSchema,
  ZONE,
} from '../src/lib/time.js';
import { requestLocale } from '../src/middleware/request-locale.js';
import { authenticate } from '../src/middleware/auth.js';
import { authenticateDevice } from '../src/middleware/device.js';
import { errorHandler } from '../src/lib/errors.js';
import { runBackgroundJob } from '../src/lib/job-context.js';
import { networkBand } from '../src/services/energy.js';
import { networkSchema } from '../src/api/energy-types.js';
import { CANONICAL_JSON, canonicalModel } from '../src/api/conventions/representation.js';
import { endpoints } from '../src/api/schemas.js';
import { createApp } from '../src/app.js';

const preferences = (timezone: string) => ({ location: { timezone } });
const session = () => ({
  id: 'session',
  expiresAt: new Date(Date.now() + 86400000),
  user: {
    id: 'user',
    email: 'demo@example.invalid',
    displayName: 'Demo',
    role: 'user',
    createdAt: new Date('2026-01-01'),
    emailVerified: true,
    disabledAt: null,
    preferences: { language: 'en', document: preferences('Asia/Tokyo') },
  },
});
beforeEach(() => {
  vi.clearAllMocks();
  mocks.session.mockResolvedValue(null);
  mocks.device.mockResolvedValue(null);
});
it('validates the exact canonical timezone response fixture', () => {
  const endpoint = endpoints.find((item) => item.method === 'get' && item.path === '/nameday')!;
  const nameday = { ...fixtures.nameday, source: { ...fixtures.nameday.source, type: 'derived' } };
  expect(canonicalModel(endpoint).schema.safeParse(nameday).success).toBe(true);
});
function app() {
  const instance = express();
  instance.use(cookieParser(), authenticate, authenticateDevice, requestLocale(endpoints));
  instance.get(['/clock', '/devices/:id/status'], async (req, res) => {
    z.object({}).strict().parse(req.query);
    await new Promise((resolve) => setTimeout(resolve, 2));
    res.json({ zone: calendarZone(), date: localDate(), actualNow: Date.now() });
  });
  instance.use(errorHandler);
  return instance;
}
for (const fixture of fixtures.cases)
  it('preserves local day boundaries: ' + fixture.timezone + ' ' + fixture.date, () => {
    const now = vi.spyOn(Date, 'now').mockReturnValue(Date.parse(fixture.now));
    try {
    requestContext.run(
      {
        requestId: 'clock',
        calendar: { timezone: fixture.timezone },
      },
      () => {
        expect(localDate()).toBe(fixture.date);
        const today = dayRange('today'),
          tomorrow = dayRange('tomorrow');
        expect(today.start.toISOString()).toBe(fixture.from);
        expect(today.end.toISOString()).toBe(fixture.to);
        expect(tomorrow.start.toISOString()).toBe(fixture.to);
        expect(calendarNow().zoneName).toBe(fixture.timezone);
      },
    );
    } finally { now.mockRestore(); }
  });
it('validates actual IANA identifiers instead of accepting arbitrary offsets', () => {
  for (const zone of ['UTC', 'Europe/Tallinn', 'Pacific/Kiritimati'])
    expect(timezoneSchema.safeParse(zone).success).toBe(true);
  for (const zone of ['', 'Mars/Olympus', '+02:00', 'UTC+2', 'local'])
    expect(timezoneSchema.safeParse(zone).success).toBe(false);
});
it('uses saved account format only on canonical requests; tz overrides without writing', async () => {
  mocks.session.mockResolvedValue(session());
  const server = app(),
    cookie = 'hommik_session=' + 'a'.repeat(64);
  const legacy = await request(server).get('/clock').set('Cookie', cookie);
  const saved = await request(server)
    .get('/clock')
    .set('Cookie', cookie)
    .set('Accept', CANONICAL_JSON);
  const override = await request(server)
    .get('/clock?tz=America%2FNew_York')
    .set('Cookie', cookie)
    .set('Accept', CANONICAL_JSON);
  expect([legacy.status, saved.status, override.status]).toEqual([200, 200, 200]);
  expect(legacy.body.zone).toBe(ZONE);
  expect(saved.body.zone).toBe('Asia/Tokyo');
  expect(override.body.zone).toBe('America/New_York');
});
it('authenticates both native and canonical catalogues and inherits the owner timezone', async () => {
  mocks.session.mockResolvedValue(session());
  const server = createApp(),
    cookie = 'hommik_session=' + 'a'.repeat(64);
  const legacy = await request(server).get('/api/v1/layers').set('Cookie', cookie);
  expect(legacy.status).toBe(200);
  expect(mocks.session).toHaveBeenCalledTimes(1);
  const canonical = await request(server)
    .get('/api/v1/layers')
    .set('Cookie', cookie)
    .set('Accept', CANONICAL_JSON);
  expect(canonical.status).toBe(200);
  expect(canonical.body.timezone).toBe('Asia/Tokyo');
  expect(mocks.session).toHaveBeenCalledTimes(2);
});
it('inherits the device owner timezone and clears a conflicting browser owner', async () => {
  mocks.session.mockResolvedValue(session());
  mocks.device.mockResolvedValue({
    id: 'display',
    generation: 2,
    ownerId: 'owner',
    owner: {
      disabledAt: null,
      preferences: { language: 'et', document: preferences('America/New_York') },
    },
  });
  const headers = {
    Cookie: 'hommik_session=' + 'a'.repeat(64),
    Authorization: 'Bearer ' + 'b'.repeat(64),
    Accept: CANONICAL_JSON,
  };
  expect((await request(app()).get('/devices/display/status').set(headers)).body.zone).toBe(
    'America/New_York',
  );
  mocks.device.mockResolvedValue({ id: 'display', generation: 3, ownerId: null, owner: null });
  expect((await request(app()).get('/devices/display/status').set(headers)).body.zone).toBe(ZONE);
});
it('ignores retired guest cookies when selecting presentation preferences', async () => {
  const headers = { Cookie: 'hommik_guest=' + 'c'.repeat(64), Accept: CANONICAL_JSON };
  expect((await request(app()).get('/clock').set(headers)).body.zone).toBe(ZONE);
});
it('rejects invalid timezone and legacy tz parameters without swallowing other query parameters', async () => {
  const server = app();
  for (const [query, accept] of [
    ['tz=Mars%2FOlympus', CANONICAL_JSON],
    ['tz=UTC', 'application/json'],
    ['tz=UTC&other=1', CANONICAL_JSON],
    ['tz=UTC&tz=Asia%2FTokyo', CANONICAL_JSON],
  ])
    expect(
      (
        await request(server)
          .get('/clock?' + query)
          .set('Accept', accept!)
      ).status,
    ).toBe(400);
});
it('keeps concurrent request calendars isolated', async () => {
  const server = app(),
    results = await Promise.all(
      ['Asia/Tokyo', 'America/New_York', 'Pacific/Kiritimati', 'UTC'].map(async (zone) => {
        const response = await request(server)
          .get('/clock')
          .query({ tz: zone })
          .set('Accept', CANONICAL_JSON);
        return { zone, actual: response.body.zone };
      }),
    );
  for (const result of results) expect(result.actual).toBe(result.zone);
  expect(calendarZone()).toBe(ZONE);
});
it('consumes calendar options without normalizing the raw route path', async () => {
  const server = express();
  server.use((req, _res, next) => {
    req.url = '/safe/%2e%2e/clock?tz=UTC';
    next();
  });
  server.use(requestLocale(endpoints));
  server.use((req, res) => res.json({ url: req.url }));
  const response = await request(server).get('/probe').set('Accept', CANONICAL_JSON);
  expect(response.status).toBe(200);
  expect(response.body.url).toBe('/safe/%2e%2e/clock');
});
it('never changes the security/job clock or the operator network timezone', async () => {
  const before = Date.now(),
    tariff = networkSchema.parse(energy.network),
    at = '2026-11-30T19:00:00Z',
    expectedBand = networkBand(at, tariff);
  await requestContext.run(
    {
      requestId: 'virtual',
      calendar: { timezone: 'Asia/Tokyo' },
    },
    async () => {
      expect(localDate()).toBe(DateTime.fromMillis(before, { zone: 'Asia/Tokyo' }).toISODate());
      expect(Date.now()).toBeLessThan(before + 5000);
      expect(networkBand(at, tariff)).toEqual(expectedBand);
      await runBackgroundJob('clock-test', async () => {
        expect(calendarZone()).toBe(ZONE);
        expect(localDate()).toBe(DateTime.now().setZone(ZONE).toISODate());
      });
      expect(localDate()).toBe(DateTime.fromMillis(before, { zone: 'Asia/Tokyo' }).toISODate());
    },
  );
});
