import { inRuntimeEnvironment } from './helpers/runtime-environment.js';
import { beforeAll, afterEach, afterAll, expect, it, vi } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { db } from '../src/db/client.js';
import { seed } from '../src/db/seed.js';
import { loadFixtures } from '../tests/mocks/fixtures.js';
import { loadFeedbackFixtures } from '../tests/mocks/v14-feedback.js';
import { ownFeedback } from '../src/services/feedback/submit.js';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';
import { feedbackEndpoints } from '../src/api/v14-feedback.js';
import { feedbackSubmissionSchema } from '../src/api/feedback-types.js';
import { deviceGenerationHeaderSchema } from '../src/api/device-generation.js';
import { openApiDocument } from '../src/api/schemas.js';
import { submitFeedback } from '../src/services/feedback/submit.js';
import { articleContentHash } from '../src/services/feedback/examples.js';
import { registerDevice, pairingCode, pairDevice, unpairDevice } from '../src/services/devices.js';
import { defaultDisplaySettings } from '../src/api/device-types.js';
import { additionalAccountData } from '../src/services/account-export.js';
import { privacyRetention } from '../src/services/privacy-retention.js';
import { invalidateFeatureRules } from '../src/services/flags/index.js';
import { classifierExamples } from '../src/services/feedback/examples.js';
import { deploymentEnvironment } from '../src/services/admin/flag-catalog.js';
import raw from '../tests/mocks/data/v14-feedback.json' with { type: 'json' };

const app = createApp(),
  origin = 'http://localhost:5173',
  admin = request.agent(app).set('Origin', origin),
  user = request.agent(app).set('Origin', origin),
  other = request.agent(app).set('Origin', origin),
  prefix = 'feedback-' + randomUUID();
const articleId = prefix + '-a',
  article2Id = prefix + '-b',
  storyId = prefix + '-story',
  eventId = prefix + '-event';
let adminId = '',
  userId = '',
  otherId = '',
  deviceId = '',
  token = '',
  generation = 0,
  webReportId = '',
  deviceReportId = '';
let deviceRequestId = '';
const flags: string[] = [];
const password = 'Cedar_Delta!Safe_57921';
const input = (overrides: Record<string, unknown> = {}) => ({
  ...raw.input,
  requestId: randomUUID(),
  itemId: articleId,
  ...overrides,
});
const label = (
  feedbackId: string,
  body: object = { articleId, correction: { kind: 'category', category: 'science' } },
) => admin.put('/api/v1/admin/feedback/' + feedbackId + '/label').send(body);
beforeAll(async () => {
  await seed();
  await loadFixtures();
  for (const [agent, name] of [
    [admin, 'admin'],
    [user, 'user'],
    [other, 'other'],
  ] as const) {
    const response = await agent
      .post('/api/v1/auth/register')
      .send({ email: prefix + name + '@hommik.test', displayName: name, password })
      .expect(201);
    if (name === 'admin') adminId = String(response.body.user.id);
    else if (name === 'user') userId = String(response.body.user.id);
    else otherId = String(response.body.user.id);
  }
  await db.user.update({ where: { id: adminId }, data: { role: 'admin', emailVerified: true } });
  await db.story.create({ data: { id: storyId, title: 'Isolated feedback story' } });
  for (const [id, title] of [
    [articleId, 'Teadlased avaldasid uue uuringu'],
    [article2Id, 'Linnas avati uus bussiliin'],
  ])
    await db.article.create({
      data: {
        id: id!,
        guid: id!,
        url: 'https://example.test/' + id,
        title: title!,
        summary: 'Server-held RSS summary, independent of the reported text.',
        sourceId: 'err-et',
        publishedAt: new Date(),
        category: 'science',
        origin: 'real',
        storyId: id === articleId ? storyId : null,
      },
    });
  await db.worldEvent.create({
    data: {
      id: eventId,
      storyId,
      title: 'Isolated event',
      category: 'science',
      importance: 20,
      isBreaking: false,
      location: { name: 'Tallinn', lat: 59.437, lon: 24.754 },
      countries: [{ iso2: 'EE', confidence: 1 }],
      articleIds: [articleId],
      outletCount: 1,
      startedAt: new Date(),
      signature: prefix,
    },
  });
  const device = await registerDevice(prefix, defaultDisplaySettings());
  deviceId = device.deviceId;
  token = device.deviceToken;
  await pairDevice((await pairingCode(deviceId)).code, userId);
  generation = (await db.device.findUniqueOrThrow({ where: { id: deviceId } })).generation;
}, 60000);
afterEach(async () => {
  vi.restoreAllMocks();
  await db.featureFlag.deleteMany({ where: { id: { in: flags.splice(0) } } });
  invalidateFeatureRules();
});
afterAll(async () => {
  await db.user.deleteMany({ where: { id: { in: [adminId, userId, otherId] } } });
  await db.device.deleteMany({ where: { id: deviceId } });
  await db.article.deleteMany({ where: { id: { in: [articleId, article2Id] } } });
  await db.story.deleteMany({ where: { id: storyId } });
  await db.$disconnect();
});
it('validates every exact fixture and its source-text hash', () => {
  expect(
    deviceGenerationHeaderSchema.parse({
      'x-hommik-generation': raw.deviceHeaders['X-Hommik-Generation'],
    })['x-hommik-generation'],
  ).toBe(1);
  const operation = openApiDocument().paths['/api/v1/devices/{id}/feedback']!.post as {
    parameters: { name: string; in: string; required: boolean }[];
  };
  expect(operation.parameters).toContainEqual(
    expect.objectContaining({ name: 'x-hommik-generation', in: 'header', required: true }),
  );
  for (const [index, value] of [
    [0, raw.submission],
    [1, raw.mine],
    [2, raw.deviceSubmission],
    [3, raw.labelled],
    [4, raw.examples],
  ] as const)
    feedbackEndpoints[index]!.response!.parse(value);
  feedbackEndpoints[3]!.response!.parse(raw.cleared);
  feedbackSubmissionSchema.parse(raw.input);
  const example = raw.labelled.example;
  expect(articleContentHash(example.language, example.title, example.summary)).toBe(
    example.contentHash,
  );
});
it('requires authentication and records a bounded user report without internal request hashes', async () => {
  await request(app).post('/api/v1/me/feedback').send(input()).expect(401);
  const response = await user.post('/api/v1/me/feedback').send(input()).expect(201);
  feedbackEndpoints[0]!.response!.parse(response.body);
  webReportId = String(response.body.feedback.id);
  expect(response.body.feedback).toMatchObject({
    reporterKind: 'user',
    status: 'open',
    itemId: articleId,
  });
  expect(JSON.stringify(response.body)).not.toMatch(
    /requestKey|requestHash|reporterUserId|reporterDeviceId/,
  );
  expect(
    (await db.feedbackReport.findUniqueOrThrow({ where: { id: webReportId } })).reporterUserId,
  ).toBe(userId);
});
it('replays identical and concurrent submissions while rejecting request-id reuse for another body', async () => {
  const body = input();
  const [a, b] = await Promise.all([
    submitFeedback({ userId }, body),
    submitFeedback({ userId }, body),
  ]);
  expect(a.feedback.id).toBe(b.feedback.id);
  const response = await user.post('/api/v1/me/feedback').send(body).expect(201);
  expect(response.body.feedback.id).toBe(a.feedback.id);
  await user
    .post('/api/v1/me/feedback')
    .send({ ...body, comment: 'Different' })
    .expect(409);
  expect(await db.feedbackReport.count({ where: { id: a.feedback.id } })).toBe(1);
});
it('validates all known item kinds and never fetches a reported URL', async () => {
  const slot = await db.electricityPrice.findFirstOrThrow({ where: { area: 'ee' } }),
    stop = await db.transportStop.findFirstOrThrow();
  const fetcher = vi.spyOn(globalThis, 'fetch');
  for (const [itemType, itemId] of [
    ['article', articleId],
    ['event', eventId],
    ['source', 'err-et'],
    ['weather', 'tallinn'],
    ['market', 'AAPL'],
    ['transport', stop.id],
    ['electricity', slot.from.toISOString()],
    ['other', 'screen:panel'],
  ]) {
    const result = await submitFeedback({ userId }, input({ itemType, itemId }));
    expect(result.feedback.itemType).toBe(itemType);
  }
  expect(fetcher).not.toHaveBeenCalled();
});
it('rejects unknown items, context countries/sources and invalid or injected fields', async () => {
  await user
    .post('/api/v1/me/feedback')
    .send(input({ itemId: 'missing' }))
    .expect(404);
  await user
    .post('/api/v1/me/feedback')
    .send(input({ context: { ...raw.input.context, expectedCountry: 'ZZ' } }))
    .expect(400);
  await user
    .post('/api/v1/me/feedback')
    .send(input({ context: { ...raw.input.context, sourceId: 'unknown' } }))
    .expect(400);
  await user
    .post('/api/v1/me/feedback')
    .send(input({ reporterUserId: otherId }))
    .expect(400);
  await user
    .post('/api/v1/me/feedback')
    .send(input({ comment: 'x'.repeat(2001) }))
    .expect(400);
  await user
    .post('/api/v1/me/feedback')
    .send(input({ itemType: 'electricity', itemId: '12/4/2026' }))
    .expect(400);
});
it('accepts paired device reports and keeps owner history and cursors private', async () => {
  const body = input();
  deviceRequestId = body.requestId;
  const response = await request(app)
    .post('/api/v1/devices/' + deviceId + '/feedback')
    .set('Authorization', 'Bearer ' + token)
    .set('X-Hommik-Generation', String(generation))
    .send(body)
    .expect(201);
  feedbackEndpoints[2]!.response!.parse(response.body);
  deviceReportId = String(response.body.feedback.id);
  expect(response.body.feedback.reporterKind).toBe('device');
  const mine = await user.get('/api/v1/me/feedback?limit=1').expect(200);
  feedbackEndpoints[1]!.response!.parse(mine.body);
  expect(mine.body.items).toHaveLength(1);
  expect(mine.body.nextCursor).toBeTypeOf('string');
  const next = await user
    .get('/api/v1/me/feedback?limit=100&cursor=' + mine.body.nextCursor)
    .expect(200);
  expect(next.body.items.every((row: { id: string }) => row.id !== mine.body.items[0].id)).toBe(
    true,
  );
  expect((await other.get('/api/v1/me/feedback').expect(200)).body.items).toEqual([]);
  await other.get('/api/v1/me/feedback?cursor=' + webReportId).expect(400);
});
it('requires verified administration before labels and refuses unrelated article corrections', async () => {
  await user
    .put('/api/v1/admin/feedback/' + webReportId + '/label')
    .send(raw.labelInput)
    .expect(403);
  await request(app).get('/api/v1/admin/classifier-examples').expect(401);
  await label(webReportId, {
    articleId: article2Id,
    correction: { kind: 'category', category: 'science' },
  }).expect(409);
  await label('missing').expect(404);
});
it('accepts only actual article text into reviewed examples, without adopting comments as facts', async () => {
  const report = await submitFeedback(
    { userId },
    input({
      comment: 'ATTACKER TRAINING TEXT',
      context: {
        ...raw.input.context,
        title: 'ATTACKER TRAINING TEXT',
        expectedCategory: 'health',
      },
    }),
  );
  const response = await label(report.feedback.id).expect(200);
  feedbackEndpoints[3]!.response!.parse(response.body);
  expect(response.body.example).toMatchObject({
    articleId,
    kind: 'category',
    category: 'science',
    current: true,
    title: 'Teadlased avaldasid uue uuringu',
  });
  expect(JSON.stringify(response.body)).not.toContain('ATTACKER TRAINING TEXT');
  expect(
    (await db.feedbackReport.findUniqueOrThrow({ where: { id: report.feedback.id } })).status,
  ).toBe('reviewed');
  const list = await admin
    .get('/api/v1/admin/classifier-examples?feedbackId=' + report.feedback.id)
    .expect(200);
  feedbackEndpoints[4]!.response!.parse(list.body);
  expect(list.body.examples).toHaveLength(1);
  expect(
    await db.adminAudit.count({
      where: {
        actorId: adminId,
        action: 'PUT /admin/feedback/:id/label',
        targetId: report.feedback.id,
        status: 200,
      },
    }),
  ).toBe(1);
});
it('supports verified event-article relationships and location corrections', async () => {
  const report = await submitFeedback(
    { userId },
    input({ itemType: 'event', itemId: eventId, issue: 'location' }),
  );
  const body = {
    articleId,
    correction: {
      kind: 'location',
      countryIso2: 'EE',
      location: { name: 'Tallinn', lat: 59.437, lon: 24.754 },
    },
  };
  const result = await label(report.feedback.id, body).expect(200);
  expect(result.body.example).toMatchObject({
    kind: 'location',
    category: null,
    countryIso2: 'EE',
    location: body.correction.location,
  });
  await label(report.feedback.id, {
    ...body,
    correction: { ...body.correction, countryIso2: 'ZZ' },
  }).expect(400);
  await label(report.feedback.id, { ...body, articleId: article2Id }).expect(409);
});
it('marks changed or globally hidden article snapshots unusable and allows an idempotent clear', async () => {
  const report = await submitFeedback({ userId }, input());
  await label(report.feedback.id).expect(200);
  const article = await db.article.findUniqueOrThrow({ where: { id: articleId } });
  await db.article.update({
    where: { id: articleId },
    data: { summary: 'The publisher corrected its RSS summary.' },
  });
  let list = await admin
    .get('/api/v1/admin/classifier-examples?feedbackId=' + report.feedback.id)
    .expect(200);
  expect(list.body.examples[0].current).toBe(false);
  await db.article.update({ where: { id: articleId }, data: { summary: article.summary } });
  await db.storyCuration.create({
    data: { storyId, actorId: adminId, mode: 'hide', expiresAt: new Date(Date.now() + 60000) },
  });
  list = await admin
    .get('/api/v1/admin/classifier-examples?feedbackId=' + report.feedback.id)
    .expect(200);
  expect(list.body.examples[0].current).toBe(false);
  await db.storyCuration.delete({ where: { storyId } });
  for (let i = 0; i < 2; i++)
    expect((await label(report.feedback.id, { clear: true }).expect(200)).body.example).toBeNull();
  expect(
    (await db.feedbackReport.findUniqueOrThrow({ where: { id: report.feedback.id } })).status,
  ).toBe('reviewed');
});
it('paginates examples without repeating rows and scopes filters/cursors', async () => {
  const first = await admin.get('/api/v1/admin/classifier-examples?limit=1').expect(200);
  expect(first.body.examples).toHaveLength(1);
  expect(first.body.nextCursor).toBeTypeOf('string');
  const second = await admin
    .get('/api/v1/admin/classifier-examples?limit=100&cursor=' + first.body.nextCursor)
    .expect(200);
  expect(
    second.body.examples.every((row: { id: string }) => row.id !== first.body.examples[0].id),
  ).toBe(true);
  const locations = await admin.get('/api/v1/admin/classifier-examples?kind=location').expect(200);
  expect(locations.body.examples.every((row: { kind: string }) => row.kind === 'location')).toBe(
    true,
  );
  await admin.get('/api/v1/admin/classifier-examples?cursor=unknown').expect(400);
});
it('enforces data.news on example reads/writes while allowing a report without revealing source text', async () => {
  const flag = await db.featureFlag.create({
    data: {
      key: 'data.news',
      environment: deploymentEnvironment(),
      scopeType: 'global',
      scopeId: '',
      enabled: false,
    },
  });
  flags.push(flag.id);
  invalidateFeatureRules();
  await admin.get('/api/v1/admin/classifier-examples').expect(503);
  await label(webReportId).expect(503);
  const report = await user
    .post('/api/v1/me/feedback')
    .send(input({ context: { ...raw.input.context, title: null } }))
    .expect(201);
  expect(report.body.feedback.context.title).toBeNull();
});
it('keeps fixture examples and fixture article snapshots out of real production dataset reads', async () => {
  const mode = config.NODE_ENV;
  const report = await submitFeedback({ userId }, input());
  const labelled = await label(report.feedback.id).expect(200);
  try {
    config.NODE_ENV = 'production';
    await db.classifierExample.update({
      where: { id: String(labelled.body.example.id) },
      data: { origin: 'fixture' },
    });
    expect((await classifierExamples({ feedbackId: report.feedback.id })).examples).toEqual([]);
    await db.classifierExample.update({
      where: { id: String(labelled.body.example.id) },
      data: { origin: 'real' },
    });
    await db.article.update({ where: { id: articleId }, data: { origin: 'fixture' } });
    expect((await classifierExamples({ feedbackId: report.feedback.id })).examples).toEqual([]);
  } finally {
    config.NODE_ENV = mode;
    await db.article.update({ where: { id: articleId }, data: { origin: 'real' } });
    invalidateFeatureRules();
  }
});
it('checks enabled account state again inside report creation', async () => {
  await db.user.update({ where: { id: otherId }, data: { disabledAt: new Date() } });
  try {
    await expect(submitFeedback({ userId: otherId }, input())).rejects.toMatchObject({
      code: 'ACCOUNT_DISABLED',
    });
  } finally {
    await db.user.update({ where: { id: otherId }, data: { disabledAt: null } });
  }
});
it('exports61 requester-only groups without RSS snapshots or request keys', async () => {
  const mine = await additionalAccountData(userId),
    theirs = await additionalAccountData(otherId);
  expect(mine.schemaVersion).toBe(22);
  expect(mine.records).toHaveLength(61);
  const examples = mine.records.find((row) => row.kind === 'classifierExamples')!.items;
  expect(examples.length).toBeGreaterThan(0);
  expect(theirs.records.find((row) => row.kind === 'classifierExamples')!.items).toEqual([]);
  expect(JSON.stringify(examples)).not.toMatch(
    /"(?:title|summary|requestKey|requestHash|current)":/,
  );
});
it('rejects stale generations and preserves reports for the former owner after unpair', async () => {
  await unpairDevice(deviceId, userId);
  await expect(
    submitFeedback({ userId, device: { id: deviceId, generation } }, input()),
  ).rejects.toMatchObject({ code: 'OWNERSHIP_CHANGED' });
  await request(app)
    .post('/api/v1/devices/' + deviceId + '/feedback')
    .set('Authorization', 'Bearer ' + token)
    .send(input())
    .expect(403);
  await pairDevice((await pairingCode(deviceId)).code, otherId);
  const report = await db.feedbackReport.findUniqueOrThrow({ where: { id: deviceReportId } });
  expect(report).toMatchObject({ reporterUserId: userId, reporterDeviceId: null });
  expect((await other.get('/api/v1/me/feedback').expect(200)).body.items).toEqual([]);
  await request(app)
    .post('/api/v1/devices/' + deviceId + '/feedback')
    .set('Authorization', 'Bearer ' + token)
    .set('X-Hommik-Generation', String(generation))
    .send(input({ requestId: deviceRequestId }))
    .expect(409);
  await request(app)
    .post('/api/v1/devices/' + deviceId + '/feedback')
    .set('Authorization', 'Bearer ' + token)
    .send(input())
    .expect(400);
  expect((await other.get('/api/v1/me/feedback').expect(200)).body.items).toEqual([]);
  const next = await request(app)
    .post('/api/v1/devices/' + deviceId + '/feedback')
    .set('Authorization', 'Bearer ' + token)
    .set(
      'X-Hommik-Generation',
      String((await db.device.findUniqueOrThrow({ where: { id: deviceId } })).generation),
    )
    .send(input({ requestId: deviceRequestId }))
    .expect(201);
  expect(next.body.feedback.id).not.toBe(deviceReportId);
  expect(
    (await db.feedbackReport.findUniqueOrThrow({ where: { id: String(next.body.feedback.id) } }))
      .reporterUserId,
  ).toBe(otherId);
});
it('limits each authenticated subject to20 reports/hour', async () => {
  const agent = request.agent(app).set('Origin', origin);
  const registered = await agent
    .post('/api/v1/auth/register')
    .send({ email: prefix + 'rate@hommik.test', displayName: 'Rate', password })
    .expect(201);
  try {
    for (let i = 0; i < 20; i++)
      await agent
        .post('/api/v1/me/feedback')
        .send(input({ itemType: 'other', itemId: 'screen:rate' }))
        .expect(201);
    await agent
      .post('/api/v1/me/feedback')
      .send(input({ itemType: 'other', itemId: 'screen:rate' }))
      .expect(429);
    expect(
      await db.feedbackReport.count({ where: { reporterUserId: String(registered.body.user.id) } }),
    ).toBe(20);
  } finally {
    await db.user.delete({ where: { id: String(registered.body.user.id) } });
  }
});
it('erases examples with expired feedback and with account deletion', async () => {
  const report = await submitFeedback({ userId }, input());
  await label(report.feedback.id).expect(200);
  await db.feedbackReport.update({
    where: { id: report.feedback.id },
    data: { createdAt: new Date(Date.now() - 430 * 86400000) },
  });
  await privacyRetention();
  expect(
    await db.classifierExample.findUnique({ where: { feedbackId: report.feedback.id } }),
  ).toBeNull();
  const agent = request.agent(app).set('Origin', origin),
    registered = await agent
      .post('/api/v1/auth/register')
      .send({ email: prefix + 'erase@hommik.test', displayName: 'Erase', password })
      .expect(201),
    id = String(registered.body.user.id);
  const personal = await submitFeedback({ userId: id }, input());
  await label(personal.feedback.id).expect(200);
  await agent.delete('/api/v1/me').send({ password }).expect(204);
  expect(await db.feedbackReport.findUnique({ where: { id: personal.feedback.id } })).toBeNull();
  expect(
    await db.classifierExample.findUnique({ where: { feedbackId: personal.feedback.id } }),
  ).toBeNull();
});
it('keeps test feedback examples out of the classifier catalogue', async () => {
  await expect(inRuntimeEnvironment(loadFeedbackFixtures)).rejects.toThrow(
    'explicit non-production mock mode',
  );
  try {
    await loadFeedbackFixtures();
    const owner = await db.user.findUniqueOrThrow({ where: { email: 'maps@hommik.example' } });
    const history = await ownFeedback(owner.id, {});
    feedbackEndpoints[1]!.response!.parse(history);
    expect(history.items.some((item) => item.id === raw.deviceSubmission.feedback.id)).toBe(true);
    const examples = await classifierExamples({ feedbackId: raw.submission.feedback.id });
    feedbackEndpoints[4]!.response!.parse(examples);
    expect(
      await db.classifierExample.findUnique({
        where: { feedbackId: raw.submission.feedback.id },
      }),
    ).toMatchObject({ origin: 'fixture' });
    expect(examples.examples).toEqual([]);
  } finally {
    invalidateFeatureRules();
  }
});
