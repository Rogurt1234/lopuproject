import { expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import fixture from './fixtures/ranking-evaluation.json' with { type: 'json' };
import {
  evaluationInput,
  evaluationReport,
  type EvaluationInput,
} from '../src/services/ranking-evaluation/schema.js';
import { evaluateRanking, candidatesAt } from '../src/services/ranking-evaluation/evaluate.js';
import {
  rankArticles,
  outletId,
  rankingFingerprint,
  RANKING_POLICY,
} from '../src/services/news-ranking.js';
const at = new Date('2026-12-04T09:00:00Z'),
  copy = () => structuredClone(evaluationInput.parse(fixture));
it('validates exact fixtures and deterministic reports without mutating input', () => {
  const input = copy(),
    before = JSON.stringify(input),
    a = evaluateRanking(input, at);
  expect(a).toEqual(evaluateRanking(input, at));
  expect(JSON.stringify(input)).toBe(before);
  evaluationReport.parse(a);
  expect(a.origin).toBe('fixture');
  expect(a.policies).toHaveLength(3);
  expect(a.limitations.et).toBeTruthy();
  expect(a.limitations.en).toBeTruthy();
});
it('uses canonical publishers to stop edition floods while preserving eligible alternatives', () => {
  const example = copy().cases[0]!,
    pool = candidatesAt(example),
    old = rankArticles(pool, [], {
      now: Date.parse(example.asOf),
      limit: 20,
      policy: 'source-cap-1',
    }),
    current = rankArticles(pool, [], { now: Date.parse(example.asOf), limit: 20 });
  expect(old.filter((row) => outletId(row.sourceId) === 'err').length).toBeGreaterThan(3);
  expect(current).toHaveLength(20);
  expect(current.filter((row) => outletId(row.sourceId) === 'err')).toHaveLength(3);
  for (const key of new Set(current.map((c) => outletId(c.sourceId))))
    expect(current.filter((c) => outletId(c.sourceId) === key).length).toBeLessThanOrEqual(3);
  for (let i = 2; i < current.length; i++)
    expect(
      current
        .slice(i - 2, i + 1)
        .every((c) => outletId(c.sourceId) === outletId(current[i]!.sourceId)),
    ).toBe(false);
  expect(new Set(current.map((c) => c.storyId)).size).toBe(current.length);
  const top = current.slice(0, 10);
  for (const topic of new Set(top.map((c) => c.topic)))
    expect(top.filter((c) => c.topic === topic).length).toBeLessThanOrEqual(2);
});
it('measures the diversity gain and exposes the fewer-results/freshness tradeoff', () => {
  const result = evaluateRanking(fixture, at),
    old = result.policies[1]!.metrics,
    current = result.policies[2]!.metrics;
  expect(current.outletDiversity!).toBeGreaterThan(old.outletDiversity!);
  expect(current.maxOutletTop20).toBeLessThan(old.maxOutletTop20);
  expect(current.selected).toBeLessThan(old.selected);
  expect(current.meanAgeHours!).toBeGreaterThan(old.meanAgeHours!);
  expect(current.duplicateStories).toBe(0);
  expect(current.suppressedShown).toBe(0);
});
it('cannot use future observations, future publish times, outcomes or relevance labels as features', () => {
  const input = copy(),
    future = input.cases.find((c) => c.id === 'future-observations')!,
    pool = candidatesAt(future);
  expect(pool.some((c) => ['not-yet-seen', 'future-date'].includes(c.id))).toBe(false);
  expect(evaluateRanking(input, at).excluded.notYetAvailable).toBe(2);
  const caseA = input.cases[0]!,
    originalMetrics = evaluateRanking({ ...input, cases: [caseA] }, at).policies.map(
      ({ metrics: { ndcg10: _ndcg, ...other } }) => other,
    ),
    before = rankArticles(candidatesAt(caseA), [], { now: Date.parse(caseA.asOf), limit: 20 }).map(
      (c) => c.id,
    );
  caseA.labels = Object.fromEntries(caseA.candidates.map((c) => [c.id, 3]));
  caseA.loggedSlate = before;
  caseA.observationComplete = true;
  caseA.outcomes = before.map((articleId) => ({
    articleId,
    kind: 'skip' as const,
    at: caseA.asOf,
  }));
  const after = rankArticles(candidatesAt(caseA), [], {
    now: Date.parse(caseA.asOf),
    limit: 20,
  }).map((c) => c.id);
  expect(after).toEqual(before);
  expect(
    evaluateRanking({ ...input, cases: [caseA] }, at).policies.map(
      ({ metrics: { ndcg10: _ndcg, ...other } }) => other,
    ),
  ).toEqual(originalMetrics);
  const article = caseA.candidates[0]!;
  article.reEmittedAt = new Date(Date.parse(caseA.asOf) + 60000).toISOString();
  expect(candidatesAt(caseA)[0]!.reEmittedAt).toBeNull();
});
it('deduplicates click retries and uses only exact ordered observed slates for rates', () => {
  const input = copy();
  input.cases = input.cases.filter((c) => c.id === 'logged-observation');
  for (const row of evaluateRanking(input, at).policies)
    expect(row.replay).toMatchObject({
      matchedCases: 1,
      unmatchedCases: 0,
      impressions: 1,
      clicks: 1,
      qrScans: 1,
      skips: 0,
      clickThroughRate: 1,
      qrScanRate: 1,
      skipRate: 0,
    });
  const example = copy().cases[0]!;
  example.loggedSlate = [example.candidates[0]!.id];
  example.observationComplete = true;
  example.outcomes = [{ articleId: example.loggedSlate[0]!, kind: 'click', at: example.asOf }];
  input.cases = [example];
  for (const row of evaluateRanking(input, at).policies)
    expect(row.replay).toMatchObject({
      matchedCases: 0,
      unmatchedCases: 1,
      impressions: 0,
      clickThroughRate: null,
      qrScanRate: null,
      skipRate: null,
    });
});
it('does not count a reordered slate or a subset as an exposure match', () => {
  const input = copy(),
    row = input.cases[0]!,
    selection = rankArticles(candidatesAt(row), [], { now: Date.parse(row.asOf), limit: 20 });
  row.loggedSlate = selection.map((c) => c.id).reverse();
  row.observationComplete = true;
  input.cases = [row];
  expect(evaluateRanking(input, at).policies[2]!.replay.matchedCases).toBe(0);
  row.loggedSlate = selection.map((c) => c.id).slice(0, 3);
  expect(evaluateRanking(input, at).policies[2]!.replay.clickThroughRate).toBeNull();
});
it('keeps empty samples and absent historical logs unavailable instead of inventing zero CTR', () => {
  const input: EvaluationInput = {
      version: 1,
      origin: 'real',
      cases: [{ id: 'empty', asOf: at.toISOString(), candidates: [] }],
    },
    result = evaluateRanking(input, at);
  for (const row of result.policies) {
    expect(row.metrics).toMatchObject({
      selected: 0,
      meanAgeHours: null,
      outletDiversity: null,
      ndcg10: null,
    });
    expect(row.replay).toMatchObject({
      availability: 'no_logged_slates',
      clickThroughRate: null,
      skipRate: null,
    });
  }
  expect(result.engagement).toMatchObject({ available: false, reason: 'NO_HISTORICAL_SLATES' });
});
it('rejects actor identifiers, unknown outcomes, duplicate candidates and incomplete observation windows', () => {
  for (const extra of [{ userId: 'private' }, { deviceId: 'private' }, { sessionId: 'private' }]) {
    const input = copy();
    Object.assign(input.cases[0]!, extra);
    expect(evaluationInput.safeParse(input).success).toBe(false);
  }
  const duplicate = copy();
  duplicate.cases[0]!.candidates.push(duplicate.cases[0]!.candidates[0]!);
  expect(evaluationInput.safeParse(duplicate).success).toBe(false);
  const incomplete = copy();
  incomplete.cases = [incomplete.cases.find((c) => c.id === 'logged-observation')!];
  delete incomplete.cases[0]!.observationComplete;
  expect(evaluationInput.safeParse(incomplete).success).toBe(false);
  const unknown = copy();
  unknown.cases.find((c) => c.id === 'logged-observation')!.outcomes![0]!.articleId = 'unknown';
  expect(evaluationInput.safeParse(unknown).success).toBe(false);
});
it('rejects time-reversed outcomes and observations outside the24hour window', () => {
  for (const delta of [-1, 86400001]) {
    const input = copy(),
      row = input.cases.find((c) => c.id === 'logged-observation')!;
    row.outcomes![0]!.at = new Date(Date.parse(row.asOf) + delta).toISOString();
    expect(evaluationInput.safeParse(input).success).toBe(false);
  }
});
it('versions fingerprints so old source-cap snapshots cannot mix policies', () => {
  const query = { sort: 'top' },
    legacy = createHash('sha256')
      .update(JSON.stringify({ query, userId: null, filters: [] }))
      .digest('hex');
  expect(RANKING_POLICY).toBe('outlet-cap-2');
  expect(rankingFingerprint(query)).not.toBe(legacy);
  expect(rankingFingerprint(query)).toBe(rankingFingerprint(query));
});
it('computes held-out NDCG and safely treats prototype-shaped candidate ids as unlabelled', () => {
  const candidates = copy().cases[0]!.candidates.slice(0, 2);
  candidates[0]!.id = 'constructor';
  candidates[1]!.id = 'toString';
  const result = evaluateRanking(
    {
      version: 1,
      origin: 'fixture',
      cases: [{ id: 'graded', asOf: '2026-12-03T12:00:00Z', candidates, labels: { toString: 3 } }],
    },
    at,
  );
  expect(result.policies[0]!.metrics.ndcg10).toBeCloseTo(1 / Math.log2(3));
  expect(
    evaluateRanking(
      {
        version: 1,
        origin: 'fixture',
        cases: [{ id: 'unlabelled', asOf: '2026-12-03T12:00:00Z', candidates, labels: {} }],
      },
      at,
    ).policies[0]!.metrics.ndcg10,
  ).toBeNull();
});
