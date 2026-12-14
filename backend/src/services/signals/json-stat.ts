import { z } from 'zod';
const category = z.object({
  index: z.union([z.array(z.string()), z.record(z.string(), z.number())]),
  label: z.record(z.string(), z.string()).optional(),
});
export const jsonStatSchema = z.object({
  class: z.literal('dataset'),
  label: z.string().optional(),
  updated: z.string().optional(),
  id: z.array(z.string()),
  size: z.array(z.number().int().nonnegative()),
  dimension: z.record(z.string(), z.object({ category })),
  value: z.union([z.array(z.number().nullable()), z.record(z.string(), z.number().nullable())]),
});
export function jsonStatRows(value: unknown) {
  const data = jsonStatSchema.parse(value),
    count = data.size.reduce((a, b) => a * b, 1),
    labels = data.id.map((id) => {
      const index = data.dimension[id]!.category.index;
      return Array.isArray(index)
        ? index
        : Object.entries(index)
            .sort((a, b) => a[1] - b[1])
            .map(([key]) => key);
    });
  if (count > 100000) throw new Error('DATASET_TOO_LARGE');
  return Array.from({ length: count }, (_, index) => {
    let remainder = index;
    const dimensions: Record<string, string> = {};
    for (let i = data.id.length - 1; i >= 0; i--) {
      const size = data.size[i]!;
      dimensions[data.id[i]!] = labels[i]![remainder % size]!;
      remainder = Math.floor(remainder / size);
    }
    const v = Array.isArray(data.value) ? data.value[index] : data.value[String(index)];
    return { dimensions, value: v ?? null };
  });
}
