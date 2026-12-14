import { authenticatedRequests } from './helpers/authenticated-requests.js';
import { beforeAll, afterAll, beforeEach, afterEach, it, expect, vi } from 'vitest';
import request from 'supertest';
import { readFile, mkdtemp, rm, unlink, writeFile, utimes, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID, createHash } from 'node:crypto';
import { DateTime } from 'luxon';
import { db } from '../src/db/client.js';
import { seed } from '../src/db/seed.js';
import { config } from '../src/config.js';
import { createApp } from '../src/app.js';
import { narrationResponse, narrationCache } from '../src/api/narration-types.js';
import { narrationEndpoints } from '../src/api/v21-narration.js';
import * as provider from '../src/services/narration/provider.js';
import { getNarration, readNarrationAudio } from '../src/services/narration/service.js';
import * as scripts from '../src/services/narration/scripts.js';
import { cleanupSpeechFiles } from '../src/services/narration/store.js';
import { narrationKey } from '../src/services/narration/policy.js';
import { drainJobs } from '../src/services/monitoring.js';
import { invalidateFeatureRules } from '../src/services/flags/index.js';
import { deploymentEnvironment } from '../src/services/admin/flag-catalog.js';
import { registerDevice, pairingCode, pairDevice, unpairDevice } from '../src/services/devices.js';
import { defaultDisplaySettings } from '../src/api/device-types.js';
import { loadNarrationFixtures } from '../tests/mocks/v21-narration.js';
import { updatePreferences } from '../src/services/preferences.js';
import raw from '../tests/mocks/data/v21-narration.json' with { type: 'json' };
const viewerRequest = authenticatedRequests();

const app = createApp(),
  account = request.agent(app).set('Origin', 'http://localhost:5173'),
  prefix = 'speech-' + randomUUID().replaceAll('-', '').slice(0, 20),
  storyId = prefix + '-event',
  articleIds = [prefix + '-a', prefix + '-b'],
  flags: string[] = [],
  wav = await readFile(new URL('../tests/mocks/data/audio/v21-example.wav', import.meta.url));
const original = {
  MOCK_MODE: config.MOCK_MODE,
  TARTU_TTS_ENABLED: config.TARTU_TTS_ENABLED,
  TARTU_TTS_USE_APPROVED: config.TARTU_TTS_USE_APPROVED,
  NARRATION_DIR: config.NARRATION_DIR,
  HTTP_RETRIES: config.HTTP_RETRIES,
};
let directory = '',
  userId = '',
  otherId = '',
  deviceId = '',
  token = '',
  generation = 0;
const endpoint = '/api/v1/events/' + storyId + '/briefing/audio?lang=et',
  headers = () => ({ Authorization: 'Bearer ' + token, 'X-Hommik-Generation': String(generation) }),
  synthesis = () => vi.spyOn(provider, 'synthesizeSpeech').mockResolvedValue(wav);
async function disabled(key: string) {
  flags.push(
    (
      await db.featureFlag.create({
        data: { key, environment: deploymentEnvironment(), scopeType: 'global', enabled: false },
      })
    ).id,
  );
  invalidateFeatureRules();
}
async function approved() {
  config.TARTU_TTS_USE_APPROVED = true;
  invalidateFeatureRules();
}
async function ready() {
  await approved();
  const first = await getNarration('event', storyId);
  await drainJobs();
  return first.audio ? first : getNarration('event', storyId);
}
beforeAll(async () => {
  await seed();
  await mkdir(path.resolve('.verification-tools'), { recursive: true });
  directory = await mkdtemp(path.resolve('.verification-tools/narration-'));
  const registration = await account
    .post('/api/v1/auth/register')
    .send({
      email: prefix + '@hommik.test',
      displayName: 'Narration owner',
      password: 'Cedar_Forest!River_53740',
    })
    .expect(201);
  userId = String(registration.body.user.id);
  otherId = (
    await db.user.create({
      data: {
        email: prefix + 'other@hommik.test',
        displayName: 'Other',
        passwordHash: 'no-login-test-account',
      },
    })
  ).id;
  await db.story.create({ data: { id: storyId, title: 'Meri on rahulik.' } });
  for (let i = 0; i < 2; i++) {
    const sourceId = prefix + '-source-' + i;
    await db.newsSource.create({
      data: {
        id: sourceId,
        name: 'Test source ' + i,
        language: 'et',
        feedUrl: 'https://example.invalid/' + sourceId,
      },
    });
    await db.article.create({
      data: {
        id: articleIds[i]!,
        sourceId,
        storyId,
        guid: articleIds[i]!,
        url: 'https://example.invalid/' + articleIds[i],
        title: i ? 'Tallinna merevaade' : 'Meri on rahulik.',
        summary: 'Tuul on nõrk.',
        publishedAt: new Date(),
        origin: 'real',
      },
    });
  }
  await db.worldEvent.create({
    data: {
      id: storyId,
      storyId,
      title: 'Meri on rahulik.',
      category: 'climate',
      importance: 20,
      isBreaking: false,
      location: { name: 'Tallinn', lat: 59.437, lon: 24.7536 },
      countries: [{ iso2: 'EE', confidence: 1 }],
      articleIds,
      outletCount: 2,
      startedAt: new Date(),
      signature: prefix,
    },
  });
  const device = await registerDevice(prefix, defaultDisplaySettings());
  deviceId = device.deviceId;
  token = device.deviceToken;
  await pairDevice((await pairingCode(deviceId)).code, userId);
  generation = (await db.device.findUniqueOrThrow({ where: { id: deviceId } })).generation;
});
beforeEach(() => {
  Object.assign(config, {
    NARRATION_DIR: directory,
    MOCK_MODE: false,
    TARTU_TTS_ENABLED: true,
    TARTU_TTS_USE_APPROVED: false,
    HTTP_RETRIES: 0,
  });
  invalidateFeatureRules();
});
afterEach(async () => {
  await drainJobs();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  await db.apiCache.deleteMany({
    where: {
      OR: [
        { key: { startsWith: 'narration' } },
        { key: { startsWith: 'translation:budget:real:tartunlp-tts' } },
      ],
    },
  });
  await db.storyCuration.deleteMany({ where: { storyId } });
  await db.digest.deleteMany({ where: { userId } });
  await db.featureFlag.deleteMany({ where: { id: { in: flags.splice(0) } } });
  Object.assign(config, original);
  invalidateFeatureRules();
});
afterAll(async () => {
  await db.device.deleteMany({ where: { id: deviceId } });
  await db.user.deleteMany({ where: { id: { in: [userId, otherId] } } });
  await db.story.deleteMany({ where: { id: { in: [storyId, 'fixture-narration-event'] } } });
  await db.article.deleteMany({
    where: { id: { in: [...articleIds, 'fixture-narration-article'] } },
  });
  await db.newsSource.deleteMany({
    where: { OR: [{ id: { startsWith: prefix } }, { id: 'fixture-narration-source' }] },
  });
  if (
    path.dirname(directory) !== path.resolve('.verification-tools') ||
    !path.basename(directory).startsWith('narration-')
  )
    throw new Error('Invalid owned test directory');
  await rm(directory, { recursive: true, force: true });
  await db.$disconnect();
});
it('validates every JSON/binary fixture, including genuine audio bytes', () => {
  [raw.event, raw.digest, raw.pending, raw.unavailable, raw.stale].forEach((value) =>
    narrationResponse.parse(value),
  );
  narrationEndpoints[2]!.response!.parse(raw.device);
  expect(createHash('sha256').update(wav).digest('hex')).toBe(raw.event.audio.sha256);
  expect(wav.length).toBe(raw.event.audio.bytes);
});
it('defaults to license-required plus usable browser fallback with no hosted call', async () => {
  const synth = synthesis(),
    r = await viewerRequest(app).get(endpoint).expect(200);
  narrationResponse.parse(r.body);
  expect(r.body).toMatchObject({
    available: false,
    reason: 'LICENSE_REQUIRED',
    audio: null,
    fallback: { available: true, language: 'et-EE' },
  });
  expect(r.body.text).toContain('Meri on rahulik.');
  expect(synth).not.toHaveBeenCalled();
  expect(await db.apiCache.count({ where: { key: { startsWith: 'narration-queue:' } } })).toBe(0);
});
it('validates queries/body, protects digest/device routes and rejects missing events', async () => {
  await viewerRequest(app).get('/api/v1/events/missing/briefing/audio?lang=et').expect(404);
  await viewerRequest(app).get(endpoint.replace('lang=et', 'lang=en')).expect(400);
  await request(app).get('/api/v1/me/digest/today/audio?lang=et').expect(401);
  await request(app)
    .post('/api/v1/devices/' + deviceId + '/narration')
    .set('Origin', 'http://localhost:5173')
    .set('X-Hommik-Generation', String(generation))
    .send(raw.input)
    .expect(401);
  await viewerRequest(app)
    .post('/api/v1/devices/' + deviceId + '/narration')
    .set(headers())
    .send({ kind: 'event', eventId: storyId, text: 'private' })
    .expect(400);
});
it('durably queues, records a successful job, caches and serves a validated WAV', async () => {
  const synth = synthesis();
  await approved();
  const pending = await viewerRequest(app).get(endpoint).expect(200);
  expect(pending.body.reason).toBe('AUDIO_PENDING');
  await drainJobs();
  const done = await viewerRequest(app).get(endpoint).expect(200);
  narrationResponse.parse(done.body);
  expect(done.body.available).toBe(true);
  expect(synth).toHaveBeenCalledTimes(1);
  const response = await viewerRequest(app).get(done.body.audio.url).expect(200);
  expect(response.headers['content-type']).toMatch(/^audio\/wav/);
  expect(Number(response.headers['content-length'])).toBe(response.body.length);
  expect(response.headers['cache-control']).toBe('no-store');
  expect(
    (await db.jobRun.findFirst({ where: { name: 'narration' }, orderBy: { startedAt: 'desc' } }))
      ?.status,
  ).toBe('success');
  const sent = synth.mock.calls[0]![0];
  expect(sent).not.toContain('hommik.test');
  expect(done.body.segments.every((s: { articleIds: string[] }) => s.articleIds.length > 0)).toBe(
    true,
  );
});
it('digest narration excludes private context and does not synthesize without approval', async () => {
  await getNarration('digest', undefined, userId);
  const synth = synthesis(),
    response = await account.get('/api/v1/me/digest/today/audio?lang=et');
  expect(response.body).not.toHaveProperty('error');
  expect(response.status).toBe(200);
  narrationResponse.parse(response.body);
  expect(response.body.kind).toBe('digest');
  expect(response.body.text).not.toContain(userId);
  expect(response.body.text).not.toContain('@hommik.test');
  expect(synth).not.toHaveBeenCalled();
});
it('uses stored digest article ids while discarding its private text and obsolete headline copies', async () => {
  await updatePreferences(userId, { sources: [prefix + '-source-0', prefix + '-source-1'] });
  const date = DateTime.now().setZone('Europe/Tallinn').toISODate()!;
  await db.digest.create({
    data: {
      userId,
      date,
      content: {
        stories: [{ title: 'OLD COPY', articles: [{ id: articleIds[0] }] }],
        text: 'PRIVATE CALENDAR AND PORTFOLIO',
        agenda: { title: 'PRIVATE APPOINTMENT' },
        portfolioChangeEur: 99999,
      },
    },
  });
  const result = await getNarration('digest', undefined, userId);
  expect(result.text).toBe('Meri on rahulik.');
  expect(result.segments[0]!.articleIds).toEqual([articleIds[0]]);
  expect(JSON.stringify(result)).not.toContain('PRIVATE');
  expect(JSON.stringify(result)).not.toContain('OLD COPY');
  await updatePreferences(userId, { news: { mutedKeywords: ['rahulik'] } });
  expect((await getNarration('digest', undefined, userId)).text).toBe('');
  await updatePreferences(userId, { news: { mutedKeywords: [] } });
});
it.each(['data.narration', 'integration.tartunlp-tts'])(
  'does not resurrect cached audio after %s is disabled',
  async (key) => {
    synthesis();
    const value = await ready();
    expect(value.audio).not.toBeNull();
    await disabled(key);
    expect(await getNarration('event', storyId)).toMatchObject({
      available: false,
      audio: null,
      reason: 'FEATURE_DISABLED',
    });
    await viewerRequest(app).get(value.audio!.url).expect(503);
  },
);
it('browser fallback can be disabled independently', async () => {
  await disabled('narration.browser-fallback');
  expect(await getNarration('event', storyId)).toMatchObject({
    fallback: { available: false },
    reason: 'LICENSE_REQUIRED',
  });
});
it('blocks news text and all assets under the news kill switch', async () => {
  await disabled('data.news');
  await viewerRequest(app).get(endpoint).expect(503);
});
it('retains real stale audio after an upstream failure and reports stale on binary reads', async () => {
  const synth = synthesis(),
    value = await ready(),
    key = narrationKey(value.audio!.id),
    row = await db.apiCache.findUniqueOrThrow({ where: { key } }),
    entry = narrationCache.parse(row.payload);
  await db.apiCache.update({
    where: { key },
    data: { payload: { ...entry, generatedAt: new Date(Date.now() - 8 * 86400000).toISOString() } },
  });
  synth.mockRejectedValue(new Error('provider down'));
  expect(await getNarration('event', storyId)).toMatchObject({ available: true, stale: true });
  await drainJobs();
  expect(await getNarration('event', storyId)).toMatchObject({ available: true, stale: true });
  const response = await viewerRequest(app).get(value.audio!.url).expect(200);
  expect(response.headers['x-hommik-stale']).toBe('true');
});
it('reports a storage-full failure with browser fallback and bounded retry', async () => {
  const synth = synthesis().mockRejectedValue(
    Object.assign(new Error('Simulated disk failure'), { code: 'ENOSPC' }),
  );
  await approved();
  await getNarration('event', storyId);
  await drainJobs();
  expect(await getNarration('event', storyId)).toMatchObject({
    available: false,
    reason: 'DISK_LOW',
    audio: null,
    fallback: { available: true },
  });
  expect(synth).toHaveBeenCalledTimes(1);
});
it('invalidates changed/hidden source content before metadata or binary playback', async () => {
  synthesis();
  const value = await ready();
  await db.article.update({
    where: { id: articleIds[0] },
    data: { summary: 'A changed public summary.' },
  });
  try {
    await expect(readNarrationAudio(value.audio!.id)).rejects.toMatchObject({
      code: 'NARRATION_NOT_FOUND',
    });
  } finally {
    await db.article.update({ where: { id: articleIds[0] }, data: { summary: 'Tuul on nõrk.' } });
  }
  await db.storyCuration.create({
    data: { storyId, actorId: userId, mode: 'hide', expiresAt: new Date(Date.now() + 60000) },
  });
  await viewerRequest(app).get(value.audio!.url).expect(404);
  await viewerRequest(app).get(endpoint).expect(404);
});
it('regenerates a missing file instead of offering a dead fresh-cache URL', async () => {
  const synth = synthesis(),
    value = await ready(),
    target = path.resolve(directory, 'real', value.audio!.id + '.wav');
  if (path.dirname(target) !== path.resolve(directory, 'real'))
    throw new Error('Invalid owned test file');
  await unlink(target);
  expect(await getNarration('event', storyId)).toMatchObject({
    available: false,
    reason: 'AUDIO_PENDING',
  });
  await drainJobs();
  expect((await getNarration('event', storyId)).available).toBe(true);
  expect(synth).toHaveBeenCalledTimes(2);
});
it('drops output if curation changes during synthesis', async () => {
  synthesis().mockImplementationOnce(async () => {
    await db.storyCuration.create({
      data: { storyId, actorId: userId, mode: 'hide', expiresAt: new Date(Date.now() + 60000) },
    });
    return wav;
  });
  await approved();
  await getNarration('event', storyId);
  await drainJobs();
  expect(await db.apiCache.count({ where: { key: { startsWith: 'narration:v21:real:' } } })).toBe(
    0,
  );
});
it('applies device generation fences to metadata', async () => {
  const r = await viewerRequest(app)
    .post('/api/v1/devices/' + deviceId + '/narration')
    .set(headers())
    .send({ kind: 'event', eventId: storyId })
    .expect(200);
  narrationEndpoints[2]!.response!.parse(r.body);
  expect(r.body.generation).toBe(generation);
  await viewerRequest(app)
    .post('/api/v1/devices/' + deviceId + '/narration')
    .set({ ...headers(), 'X-Hommik-Generation': String(generation + 1) })
    .send({ kind: 'digest' })
    .expect(409);
});
it('rejects a transfer during script building before returning either success or an old error', async () => {
  const build = scripts.buildSpeechScript;
  vi.spyOn(scripts, 'buildSpeechScript').mockImplementationOnce(async (...args) => {
    await build(...args);
    await unpairDevice(deviceId, userId);
    await pairDevice((await pairingCode(deviceId)).code, otherId);
    throw new Error('Old feature context');
  });
  try {
    const r = await viewerRequest(app)
      .post('/api/v1/devices/' + deviceId + '/narration')
      .set(headers())
      .send({ kind: 'event', eventId: storyId })
      .expect(409);
    expect(r.body.error.code).toBe('OWNERSHIP_CHANGED');
  } finally {
    await unpairDevice(deviceId, otherId);
    await pairDevice((await pairingCode(deviceId)).code, userId);
    generation = (await db.device.findUniqueOrThrow({ where: { id: deviceId } })).generation;
  }
});
it('keeps fixture audio isolated from real mode and never synthesizes mock requests', async () => {
  await expect(loadNarrationFixtures()).rejects.toThrow('explicit non-production mock mode');
  const synth = synthesis();
  config.MOCK_MODE = true;
  invalidateFeatureRules();
  await loadNarrationFixtures();
  expect((await getNarration('event', raw.event.contextId)).available).toBe(true);
  expect((await readNarrationAudio(raw.event.audio.id)).bytes).toEqual(wav);
  expect(synth).not.toHaveBeenCalled();
  config.MOCK_MODE = false;
  await approved();
  await expect(readNarrationAudio(raw.event.audio.id)).rejects.toMatchObject({
    code: 'NARRATION_NOT_FOUND',
  });
});
it('omits earlier fixture-only context from a real narration script', async () => {
  config.MOCK_MODE = true;
  invalidateFeatureRules();
  await loadNarrationFixtures();
  await db.worldEvent.update({
    where: { id: raw.event.contextId },
    data: { startedAt: new Date(Date.now() - 86400000) },
  });
  config.MOCK_MODE = false;
  invalidateFeatureRules();
  const result = await getNarration('event', storyId);
  expect(result.text).not.toContain('Tere hommikust.');
  for (const segment of result.segments)
    for (const id of segment.articleIds)
      expect((await db.article.findUniqueOrThrow({ where: { id } })).origin).toBe('real');
});
it('provider posts only bounded speech text to its verified endpoint', async () => {
  await approved();
  await disabled('integration.tartunlp-translation');
  const fetcher = vi.fn(
    async () => new Response(wav, { headers: { 'Content-Type': 'audio/wav' } }),
  );
  vi.stubGlobal('fetch', fetcher);
  const bytes = await provider.synthesizeSpeech('Tere hommikust.', Date.now() + 2500);
  expect(bytes.length).toBeGreaterThan(44);
  expect(fetcher).toHaveBeenCalledTimes(1);
  const [url, options] = fetcher.mock.calls[0] as unknown as [URL, RequestInit];
  expect(String(url)).toBe('https://api.tartunlp.ai/text-to-speech/v2');
  expect(JSON.parse(String(options.body))).toEqual({
    text: 'Tere hommikust.',
    speaker: 'mari',
    speed: 1,
  });
});
it('respects Retry-After without another request', async () => {
  await approved();
  const fetcher = vi.fn(
    async () => new Response('{}', { status: 429, headers: { 'Retry-After': '60' } }),
  );
  vi.stubGlobal('fetch', fetcher);
  await expect(provider.synthesizeSpeech('Tere.', Date.now() + 2000)).rejects.toThrow();
  await expect(provider.synthesizeSpeech('Tere.', Date.now() + 2000)).rejects.toThrow();
  expect(fetcher).toHaveBeenCalledTimes(1);
});
it('cleans only expired owned cache files and preserves unrelated files', async () => {
  await mkdir(path.resolve(directory, 'real'), { recursive: true });
  const target = path.resolve(directory, 'real', 'b'.repeat(64) + '.wav'),
    unrelated = path.resolve(directory, 'real', 'owner-note.txt');
  await writeFile(target, wav);
  await writeFile(unrelated, 'keep');
  const old = new Date(Date.now() - 15 * 86400000);
  await utimes(target, old, old);
  expect((await cleanupSpeechFiles()).removed).toBeGreaterThanOrEqual(1);
  expect(await readFile(unrelated, 'utf8')).toBe('keep');
});
