import type { Candidate } from './candidates.js';
type Vector = Map<string, number>;
function normalized(vector: Vector) {
  const norm = Math.sqrt([...vector.values()].reduce((sum, value) => sum + value * value, 0));
  return new Map([...vector].map(([key, value]) => [key, norm ? value / norm : 0]));
}
const dot = (a: Vector, b: Vector) =>
  [...a].reduce((sum, [key, value]) => sum + value * (b.get(key) ?? 0), 0);
const order = (a: Candidate, b: Candidate) =>
  a.quote.publishedAt.localeCompare(b.quote.publishedAt) ||
  a.quote.articleId.localeCompare(b.quote.articleId) ||
  a.quote.start - b.quote.start;
export function selectMmr(pool: Candidate[]) {
  if (!pool.length) return [];
  const frequencies = new Map<string, number>();
  for (const candidate of pool)
    for (const token of new Set(candidate.tokens))
      frequencies.set(token, (frequencies.get(token) ?? 0) + 1);
  const vectors = pool.map((candidate) => {
      const counts = new Map<string, number>();
      for (const token of candidate.tokens) counts.set(token, (counts.get(token) ?? 0) + 1);
      return normalized(
        new Map(
          [...counts].map(([token, count]) => [
            token,
            (1 + Math.log(count)) *
              (1 + Math.log((pool.length + 1) / (frequencies.get(token)! + 1))),
          ]),
        ),
      );
    }),
    outletSizes = new Map<string, number>(),
    centroid: Vector = new Map();
  for (const candidate of pool)
    outletSizes.set(candidate.quote.outletId, (outletSizes.get(candidate.quote.outletId) ?? 0) + 1);
  for (const [index, candidate] of pool.entries())
    for (const [token, value] of vectors[index]!)
      centroid.set(
        token,
        (centroid.get(token) ?? 0) + value / outletSizes.get(candidate.quote.outletId)!,
      );
  const center = normalized(centroid),
    chosen: number[] = [],
    outlets = new Set<string>();
  while (chosen.length < 3) {
    let best = -1,
      bestScore = -Infinity;
    for (const [index, candidate] of pool.entries()) {
      if (outlets.has(candidate.quote.outletId)) continue;
      const redundancy = Math.max(
        0,
        ...chosen.map((selected) => dot(vectors[index]!, vectors[selected]!)),
      );
      if (redundancy >= 0.88) continue;
      const score = 0.7 * dot(vectors[index]!, center) - 0.3 * redundancy;
      if (
        best < 0 ||
        score > bestScore + 1e-10 ||
        (Math.abs(score - bestScore) <= 1e-10 && order(candidate, pool[best]!) < 0)
      ) {
        best = index;
        bestScore = score;
      }
    }
    if (best < 0) break;
    chosen.push(best);
    outlets.add(pool[best]!.quote.outletId);
  }
  return chosen
    .map((index) => pool[index]!)
    .sort(order)
    .map((row) => row.quote);
}
