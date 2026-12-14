import { rankArticles, matchesSuppression, type RankArticle } from '../news-ranking.js';
import { evaluationInput, evaluationReport, type EvaluationCase } from './schema.js';
import { qualityMetrics, meanMetrics } from './metrics.js';
export const rankingEvaluationLimitations = {
  et: 'Näidisandmete kvaliteedimõõdikud ei tõenda kasutajate paremat kaasatust. Kordustest vajab täpselt sama järjestusega salvestatud loendit. Koondloenduritest ei saa taastada artiklite klikke ega varasemaid valikuid.',
  en: 'Fixture quality metrics do not establish engagement gains. Replay requires the exact ordered logged slate. Aggregate counters cannot reconstruct article clicks or historical candidate choices. Matched-slate rates are observational, not causal.',
};
export function candidatesAt(row: EvaluationCase) {
  const at = Date.parse(row.asOf);
  return row.candidates
    .filter((c) => Date.parse(c.firstSeenAt) <= at && Date.parse(c.publishedAt) <= at)
    .map((c) => ({
      ...c,
      publishedAt: new Date(c.publishedAt),
      firstSeenAt: new Date(c.firstSeenAt),
      reEmittedAt:
        c.reEmittedAt && Date.parse(c.reEmittedAt) <= at ? new Date(c.reEmittedAt) : null,
    }));
}
export function evaluateRanking(input: unknown, now = new Date()) {
  const manifest = evaluationInput.parse(input),
    prepared = manifest.cases.map((row) => ({ row, candidates: candidatesAt(row) }));
  const policies = (['newest-first', 'source-cap-1', 'outlet-cap-2'] as const).map((policy) => {
    const metrics: ReturnType<typeof qualityMetrics>[] = [],
      replay = {
        availability: 'no_logged_slates' as 'matched_slates' | 'no_logged_slates',
        matchedCases: 0,
        unmatchedCases: 0,
        impressions: 0,
        clicks: 0,
        qrScans: 0,
        skips: 0,
      };
    for (const { row, candidates } of prepared) {
      const filters = row.filters ?? [],
        at = Date.parse(row.asOf),
        pool = candidates.filter((c) => !matchesSuppression(c, filters));
      const selected: RankArticle[] =
        policy === 'newest-first'
          ? [...pool]
              .sort((a, b) => +b.publishedAt - +a.publishedAt || b.id.localeCompare(a.id))
              .slice(0, 20)
          : rankArticles(candidates, filters, { now: at, limit: 20, policy });
      metrics.push(qualityMetrics(selected, pool, filters, at, row.labels));
      if (!row.loggedSlate) continue;
      replay.availability = 'matched_slates';
      // Outcomes remain held out; only an exact observed ordering has a denominator.
      if (
        selected.length !== row.loggedSlate.length ||
        selected.some((c, i) => c.id !== row.loggedSlate![i])
      ) {
        replay.unmatchedCases++;
        continue;
      }
      replay.matchedCases++;
      replay.impressions += row.loggedSlate.length;
      const distinct = new Set<string>();
      for (const event of row.outcomes ?? []) {
        const key = event.articleId + ':' + event.kind;
        if (distinct.has(key)) continue;
        distinct.add(key);
        replay[event.kind === 'click' ? 'clicks' : event.kind === 'qr' ? 'qrScans' : 'skips']++;
      }
    }
    return {
      id: policy,
      cases: manifest.cases.length,
      metrics: meanMetrics(metrics),
      replay: {
        ...replay,
        clickThroughRate: replay.impressions ? replay.clicks / replay.impressions : null,
        qrScanRate: replay.impressions ? replay.qrScans / replay.impressions : null,
        skipRate: replay.impressions ? replay.skips / replay.impressions : null,
      },
    };
  });
  return evaluationReport.parse({
    version: 1,
    generatedAt: now.toISOString(),
    origin: manifest.origin,
    policies,
    excluded: {
      notYetAvailable: prepared.reduce(
        (s, c) => s + c.row.candidates.length - c.candidates.length,
        0,
      ),
    },
    engagement: {
      available: false,
      reason: 'NO_HISTORICAL_SLATES',
      from: null,
      to: null,
      counts: null,
    },
    limitations: rankingEvaluationLimitations,
  });
}
