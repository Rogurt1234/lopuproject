import { z } from 'zod';
import { forecastService } from './service.js';
export const optimizationInput = z
  .object({
    prices: z.array(z.number().finite()).max(768),
    groups: z.array(z.number().int().min(0).max(9)).max(768),
    contiguous: z.array(z.boolean()).max(768),
    minimum: z.record(z.string().regex(/^\d$/), z.number().int().min(0).max(96)),
    needed: z.number().int().min(0).max(768),
    maxRun: z.number().int().min(1).max(96),
    initialRun: z.number().int().min(0).max(96),
  })
  .strict()
  .refine(
    (v) => v.prices.length === v.groups.length && v.prices.length === v.contiguous.length,
    'Slot arrays must match',
  );
export type OptimizationInput = z.infer<typeof optimizationInput>;
export const optimizationResult = z
  .object({
    status: z.enum(['planned', 'infeasible', 'unavailable']),
    selected: z.array(z.number().int().nonnegative()).max(768),
    objective: z.number().finite().nullable(),
    reason: z.string().nullable(),
  })
  .strict();
export function validSelection(input: OptimizationInput, selected: number[]) {
  if (
    selected.length !== input.needed ||
    new Set(selected).size !== selected.length ||
    selected.some((i) => i < 0 || i >= input.prices.length)
  )
    return false;
  const chosen = new Set(selected);
  let run = input.initialRun;
  for (let i = 0; i < input.prices.length; i++) {
    if (i && !input.contiguous[i]) run = 0;
    run = chosen.has(i) ? run + 1 : 0;
    if (run > input.maxRun) return false;
  }
  return Object.entries(input.minimum).every(
    ([group, min]) => selected.filter((i) => input.groups[i] === Number(group)).length >= min,
  );
}
export async function optimizeDeadline(input: OptimizationInput) {
  const body = optimizationInput.parse(input),
    result = await forecastService('/plan', optimizationResult.parse, body);
  if (result.status === 'planned' && !validSelection(body, result.selected))
    throw new Error('INVALID_OPTIMIZER_SELECTION');
  return result;
}
