import { beforeAll, beforeEach, afterAll, expect, it, vi } from 'vitest';
import request from 'supertest';
import { randomBytes, randomUUID } from 'node:crypto';
import { db } from '../src/db/client.js';
import { config } from '../src/config.js';
import { createApp } from '../src/app.js';
import {
  defaultPreferences,
  persistPreferences,
  getPreferences,
} from '../src/services/preferences.js';
import { seedEnergy } from '../src/db/energy-seed.js';
import { tokenHash } from '../src/services/account-security.js';
import { questionnaire } from '../src/services/questionnaire.js';
import { addressStops, distanceMeters } from '../src/services/address-lookup.js';
import { closeStreams } from '../src/services/stream.js';
import { flushActivity } from '../src/services/activity-sketch.js';
const app = createApp(),
  owner = request.agent(app).set('Origin', 'http://localhost:5173');
const network = vi.fn<typeof fetch>(),
  ids: string[] = [];
const original = config.MOCK_MODE;
let userId = '';
const official = {
  pikkaadress: 'Harju maakond, Tallinn, Vesilennuki tn 12',
  omavalitsus: 'Tallinn',
  viitepunkt_b: '59.451718',
  viitepunkt_l: '24.736340',
};
beforeAll(async () => {
  config.MOCK_MODE = false;
  vi.stubGlobal('fetch', network);
  await db.city.upsert({
    where: { id: 'tallinn' },
    create: { id: 'tallinn', name: 'Tallinn', lat: 59.437, lon: 24.7536 },
    update: {},
  });
  await seedEnergy();
  const row = await db.user.create({
    data: {
      email: randomUUID() + '@address.test',
      displayName: 'Address test',
      passwordHash: randomBytes(32).toString('hex'),
    },
  });
  userId = row.id;
  await persistPreferences(userId, await defaultPreferences());
  const token = randomBytes(32).toString('hex');
  await db.session.create({
    data: { id: tokenHash(token), userId, expiresAt: new Date(Date.now() + 3600000) },
  });
  owner.set('Cookie', 'hommik_session=' + token);
  for (const [id, lat, lon] of [
    ['919191', 59.4518, 24.7364],
    ['919192', 59.453, 24.7364],
  ] as const) {
    ids.push(id);
    await db.transportStop.upsert({
      where: { id },
      create: { id, name: 'Nearby test stop', lat, lon },
      update: {},
    });
  }
}, 60000);
beforeEach(async () => {
  vi.restoreAllMocks();
  network
    .mockReset()
    .mockImplementation(
      async () => new Response(JSON.stringify({ addresses: [official] }), { status: 200 }),
    );
  await db.dataSourceState.updateMany({ where: { id: 'in-aks' }, data: { nextRequestAt: null } });
});
afterAll(async () => {
  closeStreams();
  await flushActivity();
  config.MOCK_MODE = original;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  await db.user.deleteMany({ where: { id: userId } });
  await db.transportStop.deleteMany({ where: { id: { in: ids } } });
  await db.$disconnect();
});
it('resolves a real-mode address to stop IDs and keeps the address/coordinates out of durable caches', async () => {
  const state = await questionnaire(userId);
  const result = await owner
    .post('/api/v1/onboarding/address')
    .send({ address: 'Vesilennuki 12', revision: state.revision })
    .expect(200);
  expect(result.body.storedAddress).toBeNull();
  expect(result.body.addressStorageConsent).toBe(false);
  expect(result.body.stops[0].id).toBe('919191');
  expect(result.body.stops[0].walkingMinutes).toBe(1);
  const preferences = await getPreferences(userId);
  expect(preferences.location).toMatchObject({
    homeAddress: null,
    addressStorageConsent: false,
    lat: 59.437,
    lon: 24.7536,
  });
  expect(preferences.transport.favouriteStops).toContain('919191');
  expect((await db.favoriteStop.findMany({ where: { userId } })).map((s) => s.stopId)).toContain(
    '919191',
  );
  const cache = await db.apiCache.findMany();
  expect(JSON.stringify(cache)).not.toContain('Vesilennuki');
  const health = await db.dataSourceState.findUniqueOrThrow({ where: { id: 'in-aks' } });
  expect(health.available).toBe(true);
  expect(JSON.stringify(health)).not.toContain('Vesilennuki');
  const call = network.mock.calls[0]!;
  expect(String(call[0])).toContain('https://aks.geoportaal.ee/inaks/inaadress/gazetteer');
});
it('retains the normalized address only with consent and clears it when consent is revoked alongside a city update', async () => {
  let state = await questionnaire(userId);
  await owner
    .post('/api/v1/onboarding/address')
    .send({ address: 'Vesilennuki 12', storeAddress: true, revision: state.revision })
    .expect(200);
  expect((await getPreferences(userId)).location.homeAddress).toBe(official.pikkaadress);
  const city = await db.city.findUniqueOrThrow({ where: { id: 'tallinn' } });
  await owner
    .put('/api/v1/me/preferences')
    .send({ city, location: { addressStorageConsent: false } })
    .expect(200);
  expect((await getPreferences(userId)).location).toMatchObject({
    homeAddress: null,
    addressStorageConsent: false,
  });
  await owner
    .put('/api/v1/me/preferences')
    .send({ location: { homeAddress: official.pikkaadress, addressStorageConsent: false } })
    .expect(200);
  expect((await getPreferences(userId)).location.homeAddress).toBeNull();
  await owner
    .put('/api/v1/me/preferences')
    .send({ location: { homeAddress: official.pikkaadress } })
    .expect(400);
  state = await questionnaire(userId);
  const staleRevision = await owner
    .post('/api/v1/onboarding/address')
    .send({ address: 'Vesilennuki 12', revision: state.revision - 1 })
    .expect(409);
  expect(staleRevision.body.error.code).toBe('ONBOARDING_CONFLICT');
});
it('serves a cached real address with stale:true on upstream failure without persisting lookup payloads', async () => {
  const state = await questionnaire(userId),
    now = Date.now();
  vi.spyOn(Date, 'now').mockReturnValue(now + 61000);
  network.mockRejectedValue(new Error('Provider unavailable with private details'));
  const result = await addressStops(userId, {
    address: 'Vesilennuki 12',
    revision: state.revision,
  });
  expect(result.stale).toBe(true);
  expect(result.storedAddress).toBeNull();
  expect((await db.dataSourceState.findUniqueOrThrow({ where: { id: 'in-aks' } })).lastError).toBe(
    'UPSTREAM_UNAVAILABLE',
  );
});
it('does not silently choose an ambiguous address or invent an address on an upstream failure', async () => {
  network.mockImplementation(
    async () =>
      new Response(
        JSON.stringify({ addresses: [official, { ...official, viitepunkt_b: '59.452' }] }),
      ),
  );
  const state = await questionnaire(userId);
  const ambiguous = await owner
    .post('/api/v1/onboarding/address')
    .send({ address: 'Ambiguous street 12', revision: state.revision })
    .expect(409);
  expect(ambiguous.body.error.code).toBe('ADDRESS_AMBIGUOUS');
  await db.dataSourceState.updateMany({ where: { id: 'in-aks' }, data: { nextRequestAt: null } });
  network.mockRejectedValue(new Error('No network'));
  const failed = await owner
    .post('/api/v1/onboarding/address')
    .send({ address: 'Uncached street 34', revision: state.revision })
    .expect(503);
  expect(failed.body.error.code).toBe('UPSTREAM_UNAVAILABLE');
  expect((await questionnaire(userId)).revision).toBe(state.revision);
});
it('prefers the source exact house-number match over partial addresses at different coordinates', async () => {
  network.mockImplementation(
    async () =>
      new Response(
        JSON.stringify({
          addresses: [
            { ...official, kvaliteet: 'tapne_nr' },
            {
              ...official,
              pikkaadress: official.pikkaadress + '/1',
              viitepunkt_b: '59.452',
              kvaliteet: 'osaline',
            },
          ],
        }),
      ),
  );
  const state = await questionnaire(userId);
  const result = await owner
    .post('/api/v1/onboarding/address')
    .send({ address: 'Vesilennuki tn 12', storeAddress: true, revision: state.revision })
    .expect(200);
  expect(result.body.storedAddress).toBe(official.pikkaadress);
  expect(result.body.stops[0].id).toBe('919191');
});
it('rejects unknown addresses and a missing stop catalogue honestly', async () => {
  const state = await questionnaire(userId);
  network.mockImplementation(async () => new Response(JSON.stringify({ addresses: [] })));
  expect(
    (
      await owner
        .post('/api/v1/onboarding/address')
        .send({ address: 'No such street 1', revision: state.revision })
        .expect(404)
    ).body.error.code,
  ).toBe('ADDRESS_NOT_FOUND');
  await db.dataSourceState.updateMany({ where: { id: 'in-aks' }, data: { nextRequestAt: null } });
  network.mockImplementation(
    async () =>
      new Response(JSON.stringify({ addresses: [{ ...official, viitepunkt_b: '58.4' }] })),
  );
  expect(
    (
      await owner
        .post('/api/v1/onboarding/address')
        .send({ address: 'No known stops 2', revision: state.revision })
        .expect(503)
    ).body.error.code,
  ).toBe('TRANSIT_UNAVAILABLE');
});
it('exports only the owner questionnaire and saved loan in the new portable groups', async () => {
  await owner.put('/api/v1/me/loan').send({ enabled: true, balanceEur: 120000 }).expect(200);
  const other = await db.user.create({
    data: {
      email: randomUUID() + '@other-address.test',
      displayName: 'Other private name',
      passwordHash: randomBytes(32).toString('hex'),
    },
  });
  try {
    await db.loanSettings.create({
      data: { userId: other.id, value: { private: 'other-owner-secret' } },
    });
    const result = await owner.get('/api/v1/me/export').expect(200);
    expect(result.body.additionalData.schemaVersion).toBe(22);
    expect(result.body.additionalData.records).toHaveLength(61);
    expect(JSON.stringify(result.body)).not.toContain('other-owner-secret');
    expect(
      result.body.additionalData.records.find((r: { kind: string }) => r.kind === 'loanSettings')
        .items[0].balanceEur,
    ).toBe(120000);
    expect(
      result.body.additionalData.records.find((r: { kind: string }) => r.kind === 'questionnaire')
        .items,
    ).toHaveLength(1);
  } finally {
    await db.user.delete({ where: { id: other.id } });
  }
});
it('uses a bounded spherical walking-distance estimate with no fabricated home coordinates', () => {
  expect(distanceMeters({ lat: 59, lon: 24 }, { lat: 59, lon: 24 })).toBe(0);
  expect(distanceMeters({ lat: 0, lon: 0 }, { lat: 0, lon: 1 })).toBeGreaterThan(111000);
  expect(distanceMeters({ lat: 0, lon: 0 }, { lat: 0, lon: 1 })).toBeLessThan(112000);
});
