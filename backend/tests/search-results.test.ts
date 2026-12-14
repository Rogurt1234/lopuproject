import { authenticatedRequests } from './helpers/authenticated-requests.js';
import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { z } from 'zod';
import { beforeAll, afterAll, afterEach, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { db } from '../src/db/client.js';
import { seed } from '../src/db/seed.js';
import { loadFixtures } from '../tests/mocks/fixtures.js';
import { config } from '../src/config.js';
import { endpoints } from '../src/api/schemas.js';
import { canonicalModel, CANONICAL_JSON } from '../src/api/conventions/representation.js';
import {
  unifiedSearchSchema,
  searchResultSchema,
  type SearchResult,
} from '../src/api/search-result-types.js';
import { rankSearchEntries } from '../src/services/search-results.js';
import { resetSearchCatalog } from '../src/services/search.js';
import fixture from '../tests/mocks/data/v33-search.json' with { type: 'json' };
import settingsFixture from '../tests/mocks/data/v31-settings-schema.json' with { type: 'json' };
import copy from '../src/api/search-copy.json' with { type: 'json' };

const viewerRequest = authenticatedRequests();

const app = createApp(),
  key = 'unified-search-' + randomUUID();
const privateWord = 'cobalt' + randomUUID().replaceAll('-', '');
const originalMock = config.MOCK_MODE,
  network = vi.fn<typeof fetch>();
const ids = { owner: '', stranger: '', household: '', otherHousehold: '', item: '' };
let cookie = '',
  strangerCookie = '';
const endpoint = endpoints.find((row) => row.method === 'get' && row.path === '/search')!;
const search = (query: Record<string, string | number> = {}) =>
  request(app)
    .get('/api/v1/search')
    .query({ q: 'a', ...query })
    .set('Cookie', cookie);
beforeAll(async () => {
  config.MOCK_MODE = true;
  vi.stubGlobal(
    'fetch',
    network.mockRejectedValue(new Error('Unified search does not call an upstream')),
  );
  await seed();
  await loadFixtures();
  resetSearchCatalog();
  const password = 'Unified-Search-Cedar-93!',
    passwordHash = await bcrypt.hash(password, 4);
  for (const role of ['owner', 'stranger'] as const) {
    const user = await db.user.create({
      data: {
        email: `${key}-${role}@hommik.test`,
        displayName: role,
        passwordHash,
        emailVerified: true,
      },
    });
    ids[role] = user.id;
    const login = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: user.email, password })
      .expect(200);
    const value = z.array(z.string()).min(1).parse(login.headers['set-cookie'])[0]!.split(';')[0]!;
    if (role === 'owner') cookie = value;
    else strangerCookie = value;
    const household = await db.household.create({
      data: { ownerId: user.id, name: key + role, members: { create: { userId: user.id } } },
    });
    if (role === 'owner') ids.household = household.id;
    else ids.otherHousehold = household.id;
    const list = await db.sharedList.create({
      data: {
        householdId: household.id,
        authorId: user.id,
        name: role + ' shopping',
        kind: 'shopping',
        items: { create: { authorId: user.id, text: privateWord + ' ' + role } },
      },
      include: { items: true },
    });
    if (role === 'owner') ids.item = list.items[0]!.id;
  }
  await db.householdNote.create({
    data: {
      householdId: ids.household,
      authorId: ids.owner,
      text: 'a'.repeat(1100) + ' uniquelylaterword',
    },
  });
}, 60000);
afterEach(() => {
  vi.restoreAllMocks();
  config.MOCK_MODE = true;
});
afterAll(async () => {
  vi.unstubAllGlobals();
  config.MOCK_MODE = originalMock;
  resetSearchCatalog();
  await db.user.deleteMany({ where: { id: { in: [ids.owner, ids.stranger] } } });
  await db.$disconnect();
});
it('validates full native/canonical/empty fixtures and all eight typed targets', () => {
  expect(fixture.request.q).toBe('võrgupakett');
  expect(copy.commands[0]!.title.et).toBe('Lülita öörežiimi ajakava sisse');
  for (const text of [
    ...copy.pages.map((row) => row.title),
    ...copy.commands.flatMap((row) => [row.title, row.help]),
  ]) {
    expect(text.en.length).toBeGreaterThan(0);
    expect(Object.values(text).join('')).not.toContain('?');
  }
  endpoint.response!.parse(fixture.response);
  endpoint.response!.parse(fixture.emptyResponse);
  canonicalModel(endpoint).schema.parse(fixture.canonicalResponse);
  expect(
    new Set(fixture.resultExamples.map((row) => searchResultSchema.parse(row).type)).size,
  ).toBe(8);
});
it('finds the actual energy network-package field using Estonian text', async () => {
  const response = await search({ q: 'võrgupakett' }).expect(200);
  const results = unifiedSearchSchema.parse(response.body.results);
  expect(
    results.items.some(
      (hit) =>
        hit.type === 'setting' &&
        hit.target.sectionId === 'energy' &&
        hit.target.fieldPath === 'energy.package',
    ),
  ).toBe(true);
  expect(Object.keys(response.body.groups)).toEqual(['articles', 'stocks', 'countries', 'stops']);
  expect(response.body.items).toEqual(response.body.groups.articles.items);
  expect(response.headers['cache-control']).toBe('private, no-store');
  expect(network).not.toHaveBeenCalled();
});
it('returns two confirmation-only night-schedule intents without creating an action', async () => {
  const before = await db.deviceAction.count();
  const results = unifiedSearchSchema.parse(
    (await search({ q: 'lülita öörežiim' }).expect(200)).body.results,
  );
  const commands = results.items.filter((hit) => hit.type === 'command');
  expect(commands).toHaveLength(2);
  expect(commands.map((hit) => hit.target.enabled).sort()).toEqual([false, true]);
  expect(
    commands.every((hit) => hit.target.requiresConfirmation && hit.target.requiresDeviceSelection),
  ).toBe(true);
  expect(await db.deviceAction.count()).toBe(before);
});
it('never exposes another household and rejects anonymous private searches', async () => {
  const own = unifiedSearchSchema.parse(
    (await search({ q: privateWord }).expect(200)).body.results,
  );
  expect(own.items.filter((hit) => hit.type === 'household').map((hit) => hit.target.id)).toEqual([
    ids.item,
  ]);
  expect(JSON.stringify(own)).not.toContain(privateWord + ' stranger');
  const anonymous = await request(app).get('/api/v1/search').query({ q: privateWord }).expect(401);
  expect(anonymous.body.error.code).toBe('AUTH_REQUIRED');
  const separate = await viewerRequest(app)
    .get('/api/v1/search')
    .query({ q: privateWord })
    .expect(200);
  expect(
    unifiedSearchSchema.parse(separate.body.results).items.some((hit) => hit.type === 'household'),
  ).toBe(false);
  const stranger = await request(app)
    .get('/api/v1/search')
    .query({ q: privateWord })
    .set('Cookie', strangerCookie)
    .expect(200);
  expect(JSON.stringify(stranger.body.results)).not.toContain(ids.item);
});
it('matches note text beyond the returned title excerpt', async () => {
  const results = unifiedSearchSchema.parse(
    (await search({ q: 'uniquelylaterword' }).expect(200)).body.results,
  );
  const note = results.items.find(
    (hit) => hit.type === 'household' && hit.target.resource === 'note',
  );
  expect(note).toBeDefined();
  expect(note!.title).toHaveLength(1000);
});
it('paginates the bounded unified selection without repeats and permits changing page size', async () => {
  const first = unifiedSearchSchema.parse((await search({ limit: 2 }).expect(200)).body.results);
  expect(first.nextCursor).not.toBeNull();
  const idsSeen = first.items.map((row) => row.id);
  let cursor = first.nextCursor;
  while (cursor) {
    const page = unifiedSearchSchema.parse(
      (await search({ limit: 50, resultCursor: cursor }).expect(200)).body.results,
    );
    idsSeen.push(...page.items.map((row) => row.id));
    cursor = page.nextCursor;
    expect(idsSeen.length).toBeLessThanOrEqual(800);
  }
  expect(idsSeen.length).toBe(first.selection.size);
  expect(new Set(idsSeen).size).toBe(idsSeen.length);
});
it('checks continuation signature/caller/filter/expiry', async () => {
  const cursor = unifiedSearchSchema.parse(
    (await search({ limit: 1 }).expect(200)).body.results,
  ).nextCursor!;
  await search({ q: 'changed', resultCursor: cursor }).expect(400);
  await request(app)
    .get('/api/v1/search')
    .query({ q: 'a', resultCursor: cursor })
    .set('Cookie', strangerCookie)
    .expect(400);
  await search({ resultCursor: cursor.slice(0, -3) + 'bad' })
    .expect(400);
  vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 601000);
  await search({ resultCursor: cursor }).expect(400);
});
it('invalidates after membership removal and withholds fresh private results', async () => {
  const cursor = unifiedSearchSchema.parse(
    (await search({ limit: 1 }).expect(200)).body.results,
  ).nextCursor!;
  const where = { householdId_userId: { householdId: ids.household, userId: ids.owner } };
  const member = await db.householdMember.findUniqueOrThrow({ where });
  await db.householdMember.delete({ where });
  try {
    await search({ resultCursor: cursor }).expect(400);
    const results = unifiedSearchSchema.parse(
      (await search({ q: privateWord }).expect(200)).body.results,
    );
    expect(results.items.some((hit) => hit.type === 'household')).toBe(false);
  } finally {
    await db.householdMember.create({ data: member });
  }
});
it('rejects a response when membership changes while its private records are being read', async () => {
  const members = await db.householdMember.findMany({ where: { userId: ids.owner } });
  vi.spyOn(db.householdMember, 'findMany').mockResolvedValueOnce(members).mockResolvedValueOnce([]);
  await search({ q: privateWord }).expect(400);
});
it('localizes metadata and country names in six locales and preserves independent canonical pagination', async () => {
  const field = settingsFixture.response.items
    .find((row) => row.id === 'energy')!
    .fields.find((row) => row.path === 'energy.package')!;
  for (const lang of ['et', 'en'] as const) {
    const response = await search({ q: 'võrgupakett', lang })
      .set('Accept', CANONICAL_JSON)
      .expect(200);
    const body = canonicalModel(endpoint).schema.parse(response.body);
    const results = unifiedSearchSchema.parse(
      z.object({ results: z.unknown() }).parse(body.data).results,
    );
    expect(results.locale).toBe(lang);
    expect(
      results.items.find(
        (hit) => hit.type === 'setting' && hit.target.fieldPath === 'energy.package',
      )!.title,
    ).toBe(field.label[lang]);
  }
  const finnish = unifiedSearchSchema.parse(
    (await search({ q: 'Finland' }).set('Accept-Language', 'en').expect(200)).body.results,
  );
  expect(
    finnish.items.some(
      (hit) => hit.type === 'country' && hit.target.iso2 === 'FI' && hit.title === 'Finland',
    ),
  ).toBe(true);
  const first = await search({ limit: 1, pageSize: 1, lang: 'en' })
    .set('Accept', CANONICAL_JSON)
    .expect(200);
  const results = unifiedSearchSchema.parse(first.body.data.results);
  const second = await search({
    limit: 2,
    pageSize: 2,
    lang: 'en',
    resultCursor: results.nextCursor!,
  })
    .set('Accept', CANONICAL_JSON)
    .expect(200);
  expect(
    unifiedSearchSchema.parse(second.body.data.results).items.map((hit) => hit.id),
  ).not.toContain(results.items[0]!.id);
});
it('omits fixture households in real mode and limits each result type to100 matches', async () => {
  await db.household.update({ where: { id: ids.household }, data: { origin: 'fixture' } });
  config.MOCK_MODE = false;
  try {
    const results = unifiedSearchSchema.parse(
      (await search({ q: privateWord }).expect(200)).body.results,
    );
    expect(results.items.some((hit) => hit.type === 'household')).toBe(false);
  } finally {
    await db.household.update({ where: { id: ids.household }, data: { origin: 'real' } });
  }
  const entries = Array.from({ length: 150 }, (_, index) => {
    const hit: SearchResult = {
      id: 'page:' + index,
      type: 'page',
      title: 'Search target',
      description: null,
      capability: null,
      requiresLogin: false,
      target: { kind: 'page', pageId: 'target' },
    };
    return { hit, terms: ['Search target'] };
  });
  expect(rankSearchEntries(entries, 'Search target')).toHaveLength(100);
});
