export const searchFold = (value: string) =>
  value
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLocaleLowerCase('et')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
export function searchGrams(value: string) {
  const result = new Set<string>();
  for (let i = 0; i < value.length - 2; i++) result.add(value.slice(i, i + 3));
  return result;
}
function dice(left: string, right: string) {
  if (left === right) return 1;
  if (left.length < 3 || right.length < 3) return 0;
  const a = searchGrams(left),
    b = searchGrams(right);
  let overlap = 0;
  for (const value of a) if (b.has(value)) overlap++;
  return (2 * overlap) / (a.size + b.size);
}
export function wordSearchScore(query: string, value: string) {
  const q = searchFold(query),
    text = searchFold(value);
  if (!q || !text) return 0;
  if (q === text) return 3;
  if (text.startsWith(q)) return 2.5;
  if (text.includes(q)) return 2;
  const words = text.split(' '),
    terms = q.split(' ');
  const scores = terms.map((term) =>
    Math.max(
      0,
      ...words.map((word) => (word === term ? 1 : word.startsWith(term) ? 0.95 : dice(term, word))),
    ),
  );
  return scores.every((score) => score >= 0.4)
    ? scores.reduce((sum, value) => sum + value, 0) / scores.length
    : 0;
}
export function matchCatalog<T>(rows: T[], q: string, limit: number, text: (row: T) => string) {
  const matches = rows
      .map((row, index) => ({ row, index, score: wordSearchScore(q, text(row)) }))
      .filter((row) => row.score > 0)
      .sort((a, b) => b.score - a.score || a.index - b.index),
    exact = matches.filter((row) => row.score >= 2),
    selected = exact.length ? exact : matches;
  return {
    items: selected.slice(0, limit).map((row) => row.row),
    total: selected.length,
    totalExact: true,
    match: (exact.length ? 'exact' : selected.length ? 'fuzzy' : 'none') as
      | 'exact'
      | 'fuzzy'
      | 'none',
  };
}
