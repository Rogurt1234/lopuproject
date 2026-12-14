export type Rect = { x: number; y: number; w: number; h: number };
export type Tile<T> = Rect & { item: T };

type Sized<T> = { item: T; area: number };

const total = <T>(row: Sized<T>[]) => row.reduce((sum, entry) => sum + entry.area, 0);

/** Worst aspect ratio of a row laid along a side of the given length (Bruls et al.). */
function worst<T>(row: Sized<T>[], side: number): number {
  const sum = total(row);
  const areas = row.map((entry) => entry.area);
  const max = Math.max(...areas);
  const min = Math.min(...areas);
  return Math.max((side * side * max) / (sum * sum), (sum * sum) / (side * side * min));
}

function layoutRow<T>(row: Sized<T>[], rect: Rect, out: Tile<T>[]): Rect {
  const sum = total(row);
  if (rect.w >= rect.h) {
    const width = sum / rect.h;
    let y = rect.y;
    for (const entry of row) {
      const height = entry.area / width;
      out.push({ x: rect.x, y, w: width, h: height, item: entry.item });
      y += height;
    }
    return { x: rect.x + width, y: rect.y, w: rect.w - width, h: rect.h };
  }
  const height = sum / rect.w;
  let x = rect.x;
  for (const entry of row) {
    const width = entry.area / height;
    out.push({ x, y: rect.y, w: width, h: height, item: entry.item });
    x += width;
  }
  return { x: rect.x, y: rect.y + height, w: rect.w, h: rect.h - height };
}

/** Squarified treemap: tiles proportional to value, kept as close to square as the box allows. */
export function squarify<T>(input: { item: T; value: number }[], box: Rect): Tile<T>[] {
  const positive = input.filter((entry) => entry.value > 0).sort((a, b) => b.value - a.value);
  const sum = positive.reduce((acc, entry) => acc + entry.value, 0);
  if (sum <= 0 || box.w <= 0 || box.h <= 0) return [];
  const scale = (box.w * box.h) / sum;
  const items: Sized<T>[] = positive.map((entry) => ({ item: entry.item, area: entry.value * scale }));

  const out: Tile<T>[] = [];
  let rect = box;
  let row: Sized<T>[] = [];
  let index = 0;
  while (index < items.length) {
    const next = items[index];
    if (!next) break;
    const side = Math.min(rect.w, rect.h);
    if (row.length === 0 || worst([...row, next], side) <= worst(row, side)) {
      row.push(next);
      index += 1;
    } else {
      rect = layoutRow(row, rect, out);
      row = [];
    }
  }
  if (row.length > 0) layoutRow(row, rect, out);
  return out;
}
