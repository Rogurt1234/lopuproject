import { beforeAll, afterAll, afterEach, it, expect, vi } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { db } from '../src/db/client.js';
import { seed } from '../src/db/seed.js';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';
import { classifierEndpoints } from '../src/api/v25-classifiers.js';
import { classifierStatus, classifierHistory } from '../src/api/classifier-types.js';
import {
  updateClassifiers,
  pruneClassifierHistory,
  storedEvaluationMetrics,
} from '../src/services/classifiers/train.js';
import {
  classifierStatusReport,
  classifierAccuracy,
} from '../src/services/classifiers/metadata.js';
import {
  loadClassifierContext,
  recheckClassifierContext,
  categoryWithClassifier,
} from '../src/services/classifiers/context.js';
import { reviewedCorpus } from '../src/services/classifiers/data.js';
import { articleContentHash } from '../src/services/feedback/examples.js';
import { invalidateFeatureRules } from '../src/services/flags/index.js';
import { deploymentEnvironment } from '../src/services/admin/flag-catalog.js';
import { drainAdminJobRequests } from '../src/services/admin/job-requests.js';
import { loadClassifierFixtures } from '../tests/mocks/v25-classifiers.js';
import { ingestFeed } from '../src/services/news.js';
import { assertDatabaseMode } from '../src/services/runtime.js';
import fixture from '../tests/mocks/data/v25-classifiers.json' with { type: 'json' };

const app = createApp(),
  origin = 'http://localhost:5173',
  prefix = 'classifier-' + randomUUID(),
  admin = request.agent(app).set('Origin', origin),
  user = request.agent(app).set('Origin', origin),
  original = {
    MOCK_MODE: config.MOCK_MODE,
    NODE_ENV: config.NODE_ENV,
    HTTP_RETRIES: config.HTTP_RETRIES,
  },
  ids: string[] = [],
  flags: string[] = [];
let adminId = '',
  userId = '';
async function clearCaches() {
  await db.apiCache.deleteMany({ where: { key: { startsWith: 'classifiers:v25:' } } });
}
async function corpus() {
  for (let i = 0; i < 32; i++) {
    const id = prefix + '-' + i,
      control = i < 24 ? i >= 20 : i >= 29,
      title = control
        ? 'Researchers discover planet with telescope in galaxy'
        : 'Pollen sampling station expands monitoring',
      summary =
        (control
          ? 'A science research project publishes findings.'
          : 'The sampling station measures pollen levels.') +
        ' Bulletin ' +
        i +
        '.',
      date = new Date(Date.UTC(2026, 10, 1, i));
    ids.push(id);
    await db.article.create({
      data: {
        id,
        guid: id,
        url: 'https://example.test/' + id,
        sourceId: prefix,
        title,
        summary,
        category: 'muu',
        publishedAt: date,
        firstSeenAt: date,
        origin: 'real',
      },
    });
    const report = await db.feedbackReport.create({
      data: {
        reporterKind: 'user',
        reporterUserId: userId,
        itemType: 'article',
        itemId: id,
        issue: 'category',
        comment: 'PRIVATE_SENTINEL_DO_NOT_LEARN',
        context: { private: 'PRIVATE_CONTEXT' },
        status: 'reviewed',
      },
    });
    await db.classifierExample.create({
      data: {
        feedbackId: report.id,
        articleId: id,
        origin: 'real',
        kind: 'category',
        category: control ? 'science' : 'health',
        language: 'en',
        title,
        summary,
        contentHash: articleContentHash('en', title, summary),
        updatedAt: date,
      },
    });
  }
}
async function disable(key = 'data.classifier-learning') {
  flags.push(
    (
      await db.featureFlag.create({
        data: { key, scopeType: 'global', environment: deploymentEnvironment(), enabled: false },
      })
    ).id,
  );
  invalidateFeatureRules();
}
beforeAll(async () => {
  config.MOCK_MODE = false;
  await seed();
  for (const [agent, name] of [
    [admin, 'admin'],
    [user, 'user'],
  ] as const) {
    const result = await agent
      .post('/api/v1/auth/register')
      .send({
        email: prefix + name + '@hommik.test',
        displayName: name,
        password: 'Cedar_Delta!Safe_57921',
      })
      .expect(201);
    if (name === 'admin') adminId = result.body.user.id;
    else userId = result.body.user.id;
  }
  await db.user.update({ where: { id: adminId }, data: { role: 'admin', emailVerified: true } });
  await db.newsSource.create({
    data: {
      id: prefix,
      name: prefix,
      feedUrl: 'https://example.test/' + prefix,
      language: 'en',
      category: 'muu',
    },
  });
});
afterEach(async () => {
  await drainAdminJobRequests();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  Object.assign(config, original);
  config.MOCK_MODE = false;
  await db.classifierHead.deleteMany();
  await db.classifierEvaluation.deleteMany();
  await db.classifierModel.deleteMany();
  await db.feedbackReport.deleteMany({ where: { reporterUserId: userId } });
  await db.article.deleteMany({ where: { sourceId: prefix } });
  ids.length = 0;
  await db.story.deleteMany({ where: { id: prefix } });
  await db.newsSource.update({ where: { id: prefix }, data: { active: true } });
  await db.featureFlag.deleteMany({ where: { id: { in: flags.splice(0) } } });
  await db.apiCache.deleteMany({
    where: { OR: [{ key: { startsWith: 'classifiers:v25:' } }, { key: 'rss:' + prefix }] },
  });
  await db.feedFetch.deleteMany({ where: { sourceId: prefix } });
  invalidateFeatureRules();
});
afterAll(async () => {
  await db.newsSource.delete({ where: { id: prefix } });
  await db.user.deleteMany({ where: { id: { in: [adminId, userId] } } });
  Object.assign(config, original);
  await db.$disconnect();
});
it('validates all exact mock fixtures and rejects unauthorized and ordinary users', async () => {
  for (const [i, body] of [fixture.status, fixture.history, fixture.queued].entries())
    classifierEndpoints[i]!.response!.parse(body);
  for (const endpoint of classifierEndpoints) {
    const anonymous = request(app)[endpoint.method]('/api/v1' + endpoint.path);
    await (endpoint.method === 'post' ? anonymous.send({}) : anonymous).expect(401);
    const normal = user[endpoint.method]('/api/v1' + endpoint.path);
    await (endpoint.method === 'post' ? normal.send({}) : normal).expect(403);
  }
});
it('reports missing real data honestly and validates strict input', async () => {
  const result = await admin.get('/api/v1/admin/classifiers/status').expect(200);
  classifierStatus.parse(result.body);
  expect(result.body).toMatchObject({
    available: false,
    reason: 'INSUFFICIENT_LABELS',
    data: { current: 0 },
  });
  expect(result.body.models.every((row: { accuracy: unknown }) => row.accuracy === null)).toBe(
    true,
  );
  for (const query of [
    '?unexpected=1',
    '?limit=51',
    '?kind=price',
    '?from=2024-01-01&to=2026-01-01',
    '?cursor=broken',
  ])
    await admin.get('/api/v1/admin/classifiers/accuracy' + query).expect(400);
  await admin.get('/api/v1/admin/classifiers/status?limit=1').expect(400);
  await admin.post('/api/v1/admin/classifiers/retrain').send({ mode: 'activate' }).expect(400);
});
it('uses the audited queue for evaluation without ever activating', async () => {
  const result = await admin.post('/api/v1/admin/classifiers/retrain').send({}).expect(202);
  expect(result.body.request.name).toBe('classifier-evaluation');
  await drainAdminJobRequests();
  expect(
    (await db.adminJobRequest.findUniqueOrThrow({ where: { id: result.body.request.id } })).status,
  ).toBe('success');
  expect(await db.classifierHead.count()).toBe(0);
  expect(await db.classifierEvaluation.count()).toBe(2);
  expect(
    await db.adminAudit.findFirst({
      where: { actorId: adminId, action: { contains: 'classifiers' }, status: 202 },
    }),
  ).toBeTruthy();
});
it('measures a candidate first, then activates only a proven improvement and retains its version', async () => {
  await corpus();
  await updateClassifiers('evaluate');
  expect(await db.classifierHead.count()).toBe(0);
  expect(await db.classifierEvaluation.findFirst({ where: { kind: 'category' } })).toMatchObject({
    decision: 'WOULD_ACTIVATE',
  });
  await updateClassifiers('train');
  const context = await loadClassifierContext();
  expect(context.category).not.toBeNull();
  expect(
    categoryWithClassifier(
      { title: 'Pollen sampling station expands monitoring' },
      'en',
      context.category,
    ).category,
  ).toBe('health');
  const model = await db.classifierModel.findUniqueOrThrow({ where: { id: context.category!.id } });
  expect(JSON.stringify(model)).not.toContain('PRIVATE_');
  await updateClassifiers('train');
  expect(
    await db.classifierEvaluation.findFirst({ where: { decision: 'UNCHANGED' } }),
  ).toBeTruthy();
  const status = await classifierStatusReport();
  expect(status.models[0]!.accuracy).toEqual({ baseline: 3 / 8, candidate: 1, samples: 8 });
});
it('deduplicates repeated approved reports instead of inflating evidence', async () => {
  await corpus();
  const example = await db.classifierExample.findFirstOrThrow({ where: { articleId: ids[0] } });
  const report = await db.feedbackReport.create({
    data: {
      reporterKind: 'user',
      reporterUserId: userId,
      itemType: 'article',
      itemId: ids[0]!,
      issue: 'category',
      comment: '',
      context: {},
      status: 'reviewed',
    },
  });
  const { id: _id, feedbackId: _feedbackId, location: _location, ...copy } = example;
  await db.classifierExample.create({
    data: { ...copy, feedbackId: report.id, updatedAt: new Date() },
  });
  expect((await reviewedCorpus()).data).toMatchObject({ reviewed: 33, scanned: 33, current: 32 });
});
it('invalidates live use after approval changes or erasure, despite a fresh status cache', async () => {
  await corpus();
  await updateClassifiers('train');
  const context = await loadClassifierContext();
  expect(context.category).toBeTruthy();
  expect((await classifierStatusReport()).available).toBe(true);
  const example = await db.classifierExample.findFirstOrThrow({ where: { articleId: ids[0] } });
  await db.classifierExample.delete({ where: { id: example.id } });
  expect((await loadClassifierContext()).category).toBeNull();
  expect(
    (await db.$transaction((tx) => recheckClassifierContext(tx, context))).category,
  ).toBeNull();
  await clearCaches();
  expect((await classifierStatusReport()).models[0]!.reason).toBe('LABELS_CHANGED');
});
it('keeps historical metrics after a source text update but rejects it for new training', async () => {
  await corpus();
  await updateClassifiers('train');
  await db.article.update({ where: { id: ids[0] }, data: { title: 'Corrected public title' } });
  expect((await reviewedCorpus()).data.current).toBe(31);
  expect((await loadClassifierContext()).category).toBeTruthy();
});
it('rejects inactive and hidden source articles for training and active model use', async () => {
  await corpus();
  await updateClassifiers('train');
  await db.newsSource.update({ where: { id: prefix }, data: { active: false } });
  expect((await loadClassifierContext()).category).toBeNull();
  expect((await reviewedCorpus()).data.current).toBe(0);
  await db.newsSource.update({ where: { id: prefix }, data: { active: true } });
  await db.story.create({ data: { id: prefix, title: 'Private test grouping' } });
  await db.article.update({ where: { id: ids[0] }, data: { storyId: prefix } });
  await db.storyCuration.create({
    data: {
      storyId: prefix,
      actorId: adminId,
      mode: 'hide',
      expiresAt: new Date(Date.now() + 60000),
    },
  });
  expect((await loadClassifierContext()).category).toBeNull();
});
it('rejects changed label approvals, baseline versions and corrupted metrics', async () => {
  await corpus();
  await updateClassifiers('train');
  const context = await loadClassifierContext(),
    id = context.category!.id,
    model = await db.classifierModel.findUniqueOrThrow({ where: { id } });
  await db.classifierModel.update({ where: { id }, data: { baselineVersion: 'obsolete' } });
  expect((await loadClassifierContext()).category).toBeNull();
  await db.classifierModel.update({
    where: { id },
    data: { baselineVersion: model.baselineVersion, metrics: {} },
  });
  expect((await loadClassifierContext()).category).toBeNull();
  await db.classifierModel.update({ where: { id }, data: { metrics: model.metrics! } });
  const example = await db.classifierExample.findFirstOrThrow({ where: { articleId: ids[0] } });
  await db.classifierExample.update({ where: { id: example.id }, data: { category: 'sport' } });
  expect((await loadClassifierContext()).category).toBeNull();
});
it('never promotes a late candidate after its reviewed lineage changes', async () => {
  await corpus();
  const originalFind = db.classifierExample.findMany.bind(db.classifierExample);
  const spy = vi.spyOn(db.classifierExample, 'findMany').mockImplementation((args) => {
    const operation = originalFind(args);
    // This await-only read barrier removes a label after the trainer's snapshot, before its transaction.
    return (async () => {
      const rows = await operation;
      const example = rows.find((row) => row.articleId === ids[0]);
      if (example) await db.classifierExample.deleteMany({ where: { id: example.id } });
      return rows;
    })() as typeof operation;
  });
  await updateClassifiers('train');
  spy.mockRestore();
  expect(await db.classifierHead.count()).toBe(0);
  expect(await db.classifierEvaluation.findFirst({ where: { kind: 'category' } })).toMatchObject({
    decision: 'LABELS_CHANGED',
  });
});
it('respects disabled ingestion/training flags outside shared caches', async () => {
  await corpus();
  await updateClassifiers('train');
  await classifierStatusReport();
  await disable();
  expect((await classifierStatusReport()).reason).toBe('FEATURE_DISABLED');
  expect((await loadClassifierContext()).category).toBeNull();
  await admin.get('/api/v1/admin/classifiers/accuracy').expect(200);
  await admin.post('/api/v1/admin/classifiers/retrain').send({ mode: 'train' }).expect(503);
  await expect(updateClassifiers('train')).rejects.toMatchObject({ code: 'FEATURE_DISABLED' });
});
it('paginates descending dated history and rejects a cursor reused with different filters', async () => {
  await updateClassifiers('evaluate');
  await updateClassifiers('evaluate');
  const first = await classifierAccuracy({ limit: 1 }),
    second = await classifierAccuracy({ limit: 1, cursor: first.nextCursor! });
  classifierHistory.parse(second);
  expect(second.evaluations[0]!.id).not.toBe(first.evaluations[0]!.id);
  await expect(
    classifierAccuracy({ limit: 1, kind: 'location', cursor: first.nextCursor! }),
  ).rejects.toMatchObject({ code: 'INVALID_CURSOR' });
  expect(
    (await classifierAccuracy({ from: '2000-01-01', to: '2000-01-02' })).evaluations,
  ).toHaveLength(0);
});
it('prunes old inactive models independently of the learning flag while keeping historical version attribution', async () => {
  await corpus();
  await updateClassifiers('train');
  const active = await db.classifierModel.findFirstOrThrow(),
    old = new Date(Date.now() - 53 * 7 * 86400000),
    obsolete = await db.classifierModel.create({
      data: {
        version: 'obsolete-test-version',
        origin: 'real',
        kind: active.kind,
        baselineVersion: active.baselineVersion,
        payload: active.payload!,
        metrics: active.metrics!,
        expectedExamples: 0,
        corpusHash: active.corpusHash,
        createdAt: old,
      },
    }),
    evaluation = await db.classifierEvaluation.findFirstOrThrow(),
    historical = await db.classifierEvaluation.create({
      data: {
        kind: evaluation.kind,
        mode: 'evaluate',
        status: evaluation.status,
        decision: evaluation.decision,
        modelId: obsolete.id,
        corpusHash: evaluation.corpusHash,
        metrics: {
          ...storedEvaluationMetrics.parse(evaluation.metrics),
          modelVersion: obsolete.version,
        },
      },
    });
  await db.classifierEvaluation.update({ where: { id: evaluation.id }, data: { createdAt: old } });
  await db.classifierModel.update({ where: { id: active.id }, data: { createdAt: old } });
  await disable();
  await pruneClassifierHistory();
  expect(await db.classifierEvaluation.findUnique({ where: { id: evaluation.id } })).toBeNull();
  expect(await db.classifierModel.findUnique({ where: { id: obsolete.id } })).toBeNull();
  expect(await db.classifierModel.findUnique({ where: { id: active.id } })).toBeTruthy();
  expect(
    (await classifierAccuracy({})).evaluations.find((row) => row.id === historical.id)
      ?.modelVersion,
  ).toBe(obsolete.version);
});
it('never accepts fixture cache rows or fixture models in real mode, even in tests', async () => {
  config.MOCK_MODE = true;
  await loadClassifierFixtures();
  config.MOCK_MODE = false;
  const mock = await db.apiCache.findUniqueOrThrow({
    where: { key: 'classifiers:v25:fixture:status' },
  });
  await db.apiCache.create({
    data: {
      key: 'classifiers:v25:real:status',
      origin: 'fixture',
      payload: mock.payload!,
      fetchedAt: new Date(),
      expiresAt: new Date(Date.now() + 60000),
    },
  });
  expect((await classifierStatusReport()).data.current).toBe(0);
  expect(
    (await db.apiCache.findUniqueOrThrow({ where: { key: 'classifiers:v25:real:status' } })).origin,
  ).toBe('real');
  expect((await classifierAccuracy({})).evaluations).toHaveLength(0);
  await expect(assertDatabaseMode()).rejects.toThrow('fixture-backed');
  await expect(loadClassifierFixtures()).rejects.toThrow('mock mode');
});
it('uses matching real stale metadata only within the 24-hour bound', async () => {
  await classifierStatusReport();
  await db.apiCache.update({
    where: { key: 'classifiers:v25:real:status' },
    data: { expiresAt: new Date(0) },
  });
  const spy = vi
    .spyOn(db.classifierHead, 'findMany')
    .mockRejectedValue(new Error('simulated metadata failure'));
  expect((await classifierStatusReport()).stale).toBe(true);
  await db.apiCache.update({
    where: { key: 'classifiers:v25:real:status' },
    data: { fetchedAt: new Date(Date.now() - 86400001) },
  });
  await expect(classifierStatusReport()).rejects.toMatchObject({
    code: 'CLASSIFIER_STATUS_UNAVAILABLE',
  });
  spy.mockRestore();
});
it('applies eligible learned rules to real ingestion and stores provenance in the same transaction', async () => {
  await corpus();
  await updateClassifiers('train');
  const source = await db.newsSource.findUniqueOrThrow({ where: { id: prefix } }),
    title = 'Pollen sampling station expands monitoring';
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async () =>
        new Response(
          `<rss version="2.0"><channel><title>Test</title><item><guid>new-runtime</guid><title>${title}</title><link>https://example.test/new-runtime</link><description>The sampling station measures pollen levels.</description><pubDate>${new Date().toUTCString()}</pubDate></item></channel></rss>`,
          { status: 200 },
        ),
    ),
  );
  await ingestFeed(source);
  const article = await db.article.findFirstOrThrow({
    where: { url: 'https://example.test/new-runtime' },
    include: { classification: true },
  });
  expect(article.category).toBe('health');
  expect(article.classification?.categoryModelId).toBeTruthy();
  expect(article.classification?.baselineCategory).toBe('muu');
});
