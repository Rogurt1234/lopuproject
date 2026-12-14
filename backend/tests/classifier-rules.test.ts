import { it, expect } from 'vitest';
import {
  learnRules,
  predictClassifier,
  contextPhrases,
  type ReviewedExample,
} from '../src/services/classifiers/rules.js';
import {
  evaluateClassifier,
  splitClassifierExamples,
} from '../src/services/classifiers/evaluate.js';
import {
  geographyWithClassifier,
  categoryWithClassifier,
} from '../src/services/classifiers/context.js';
import { NEWS_CATEGORIES } from '../src/lib/news-categories.js';
function reviewedCases(): ReviewedExample[] {
  return Array.from({ length: 32 }, (_, i) => {
    const control = i < 24 ? i >= 20 : i >= 29;
    return {
      id: 'case-' + i,
      group: 'story-' + i,
      updatedAt: new Date(Date.UTC(2026, 10, 1, i)),
      language: 'en',
      title: control
        ? 'Researchers discover planet with telescope in galaxy'
        : 'Pollen sampling station expands monitoring',
      summary: control
        ? 'A science research project publishes findings.'
        : 'The sampling station measures pollen levels.',
      label: control ? 'science' : 'health',
      baselineLabel: control ? 'science' : 'muu',
      baselineConfidence: control ? 0.9 : 0,
      allowedLabels: NEWS_CATEGORIES,
      contentHash: i.toString(16).padStart(64, '0'),
    };
  });
}
it('holds out the newest quarter of whole story groups', () => {
  const rows = reviewedCases(),
    { train, test } = splitClassifierExamples(rows);
  expect(train).toHaveLength(24);
  expect(test).toHaveLength(8);
  expect(test.map((r) => r.id)).toEqual(rows.slice(24).map((r) => r.id));
  const duplicate = { ...rows[0]!, id: 'duplicate', updatedAt: rows[31]!.updatedAt };
  const grouped = splitClassifierExamples([...rows, duplicate]);
  expect(grouped.test.some((r) => r.id === 'case-0')).toBe(true);
  expect(grouped.train.some((r) => r.group === duplicate.group)).toBe(false);
});
it('passes activation checks only on a measured held-out improvement with controls', () => {
  const result = evaluateClassifier(reviewedCases(), 'category', 'real');
  expect(result.decision).toBeNull();
  expect(result.metrics).toMatchObject({
    trainingSamples: 24,
    evaluationSamples: 8,
    baselineAccuracy: 3 / 8,
    candidateAccuracy: 1,
    improvedPredictions: 5,
    regressedPredictions: 0,
  });
});
it('never trains from held-out labels or outcome fields', () => {
  const rows = reviewedCases(),
    original = evaluateClassifier(rows, 'category', 'real');
  const poisoned = evaluateClassifier(
    rows.map((r, i) => (i >= 24 ? { ...r, label: 'sport' } : r)),
    'category',
    'real',
  );
  expect(poisoned.model).toEqual(original.model);
  expect(poisoned.metrics.candidateAccuracy).not.toBe(original.metrics.candidateAccuracy);
});
it('rejects insufficient data and absent baseline controls', () => {
  expect(evaluateClassifier(reviewedCases().slice(0, 4), 'category', 'real').decision).toBe(
    'INSUFFICIENT_LABELS',
  );
  expect(
    evaluateClassifier(
      reviewedCases().map((r) => ({ ...r, baselineLabel: 'muu', baselineConfidence: 0 })),
      'category',
      'real',
    ).decision,
  ).toBe('INSUFFICIENT_CONTROLS');
});
it('rejects regression even when aggregate accuracy improves', () => {
  const rows = reviewedCases();
  rows[31] = {
    ...rows[24]!,
    id: 'regression',
    group: 'story-31',
    updatedAt: rows[31]!.updatedAt,
    label: 'science',
    baselineLabel: 'science',
  };
  const result = evaluateClassifier(rows, 'category', 'real');
  expect(result.metrics.candidateAccuracy!).toBeGreaterThan(result.metrics.baselineAccuracy!);
  expect(result.decision).toBe('REGRESSION');
});
it('requires distinct supporting groups instead of repeated reports', () => {
  const rows = reviewedCases()
    .slice(0, 20)
    .map((r) => ({ ...r, group: 'one-story' }));
  expect(learnRules(rows, 'category', 'real').rules).toHaveLength(0);
});
it('does not make a rule for a single ambiguous word', () => {
  expect(contextPhrases('Jordan', '')).toEqual(new Map());
  expect(
    learnRules(
      reviewedCases()
        .slice(0, 3)
        .map((r) => ({ ...r, title: 'Jordan', summary: '' })),
      'category',
      'real',
    ).rules,
  ).toHaveLength(0);
});
it('requires corroborating phrases and preserves confident static predictions', () => {
  const rows = reviewedCases(),
    model = learnRules(rows.slice(0, 24), 'category', 'real');
  expect(predictClassifier(rows[24]!, model)).toEqual({ label: 'health', applied: true });
  expect(predictClassifier({ ...rows[24]!, baselineConfidence: 0.8 }, model).applied).toBe(false);
  expect(
    predictClassifier({ ...rows[24]!, title: 'Pollen sampling', summary: '' }, model).applied,
  ).toBe(false);
  expect(predictClassifier({ ...rows[24]!, language: 'fi' }, model).applied).toBe(false);
  expect(predictClassifier({ ...rows[24]!, allowedLabels: ['science'] }, model).applied).toBe(
    false,
  );
});
it('keeps normalized language rules separate and rejects poisoned labels', () => {
  const rows = reviewedCases()
      .slice(0, 3)
      .map((r) => ({
        ...r,
        language: 'ru',
        title: 'Станция измеряет уровень пыльцы',
        summary: '',
      })),
    model = learnRules(rows, 'category', 'real');
  expect(predictClassifier({ ...rows[0]!, language: 'ru-RU' }, model).applied).toBe(true);
  expect(predictClassifier({ ...rows[0]!, language: 'en' }, model).applied).toBe(false);
  expect(() =>
    learnRules(
      rows.map((r) => ({ ...r, label: '__proto__' })),
      'category',
      'real',
    ),
  ).toThrow();
});
it('preserves actual feed annotations at ingestion and only reorders detected countries', () => {
  const rows = reviewedCases(),
    model = {
      id: 'test-model',
      version: 'test-version',
      payload: learnRules(rows.slice(0, 24), 'category', 'real'),
    };
  expect(
    categoryWithClassifier(
      { title: rows[24]!.title, summary: rows[24]!.summary, feedCategories: ['Sport'] },
      'en',
      model,
    ).category,
  ).toBe('sport');
  const geoModel = {
      ...model,
      payload: learnRules(
        rows.slice(0, 20).map((r) => ({ ...r, label: 'FI' })),
        'location',
        'real',
      ),
    },
    base = {
      countries: [
        { iso2: 'EE', confidence: 0.6 },
        { iso2: 'FI', confidence: 0.5 },
      ],
      primaryCountry: 'EE',
      mentionedCountries: [{ iso2: 'FI', confidence: 0.5 }],
      location: { name: 'Estonia', lat: 58.6, lon: 25.8 },
    },
    countries = new Map([['FI', { nameEn: 'Finland', lat: 64, lon: 26 }]]),
    result = geographyWithClassifier(
      base,
      rows[24]!.title,
      rows[24]!.summary,
      'en',
      geoModel,
      countries,
    );
  expect(result.geo.primaryCountry).toBe('FI');
  expect(result.geo.location).toEqual({ name: 'Finland', lat: 64, lon: 26 });
  expect(
    geographyWithClassifier(
      { ...base, countries: [base.countries[0]!] },
      rows[24]!.title,
      rows[24]!.summary,
      'en',
      geoModel,
      countries,
    ).modelId,
  ).toBeNull();
});
