import { config } from '../../src/config.js';
import type { OptimizationInput } from '../../src/services/forecast/optimizer.js';
export function mockOptimize(body: OptimizationInput) {
  if (config.NODE_ENV !== 'test') throw new Error('Fixture optimization requires the isolated test runner.');
  const selected = new Set<number>(),
    order = body.prices
      .map((price, index) => ({ price, index }))
      .sort((a, b) => a.price - b.price || a.index - b.index),
    canAdd = (index: number) => {
      let run = body.initialRun;
      for (let i = 0; i < body.prices.length; i++) {
        if (i && !body.contiguous[i]) run = 0;
        run = selected.has(i) || i === index ? run + 1 : 0;
        if (run > body.maxRun) return false;
      }
      return true;
    };
  for (const [group, count] of Object.entries(body.minimum))
    for (const item of order.filter((item) => body.groups[item.index] === Number(group)))
      if (
        [...selected].filter((i) => body.groups[i] === Number(group)).length < count &&
        canAdd(item.index)
      )
        selected.add(item.index);
  for (const item of order)
    if (selected.size < body.needed && !selected.has(item.index) && canAdd(item.index))
      selected.add(item.index);
  return selected.size === body.needed
    ? {
        status: 'planned' as const,
        selected: [...selected].sort((a, b) => a - b),
        objective: [...selected].reduce((sum, i) => sum + body.prices[i]!, 0),
        reason: null,
      }
    : {
        status: 'infeasible' as const,
        selected: [],
        objective: null,
        reason: 'CONSTRAINTS_INFEASIBLE',
      };
}
