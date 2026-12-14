import { createHash } from 'node:crypto';
import { config } from '../config.js';
import { db } from '../db/client.js';
import { databaseWrite } from '../db/write.js';
import { increment } from '../services/metrics.js';
type State = { failures: number; until: number; probing: boolean };
const states = new Map<string, State>();
export class CircuitOpen extends Error {
  constructor(public provider: string) {
    super('CIRCUIT_OPEN');
  }
}
export function clearCircuitState() {
  states.clear();
}
export function circuitStatus() {
  return [...states].map(([provider, s]) => ({
    provider,
    state:
      s.until > Date.now()
        ? ('open' as const)
        : s.probing || s.until
          ? ('half-open' as const)
          : ('closed' as const),
    failures: s.failures,
    retryAt: s.until ? new Date(s.until).toISOString() : null,
  }));
}
export async function withCircuit<T>(url: string, work: () => Promise<T>): Promise<T> {
  const parsed = new URL(url),
    provider = parsed.hostname;
  if (!states.has(provider) && states.size >= 200) states.delete(states.keys().next().value!);
  const s = states.get(provider) ?? { failures: 0, until: 0, probing: false };
  states.set(provider, s);
  if (s.until > Date.now() || s.probing) throw new CircuitOpen(provider);
  if (s.until) s.probing = true;
  try {
    const result = await work();
    s.failures = 0;
    s.until = 0;
    return result;
  } catch (error) {
    s.failures++;
    if (s.failures >= config.CIRCUIT_FAILURE_THRESHOLD)
      s.until = Date.now() + config.CIRCUIT_RESET_MS;
    await recordFetchFailure(url);
    throw error;
  } finally {
    s.probing = false;
  }
}
export async function recordFetchFailure(url: string, code = 'UPSTREAM_UNAVAILABLE') {
  const parsed = new URL(url);
  return recordOperationFailure(parsed.hostname, parsed.pathname, code);
}
export async function recordOperationFailure(
  provider: string,
  operationName: string,
  code: string,
) {
  const operation = createHash('sha256').update(operationName).digest('hex').slice(0, 20),
    fingerprint = createHash('sha256')
      .update(provider + operation)
      .digest('hex');
  increment('hommik_upstream_failures_total', { provider });
  await databaseWrite(() =>
    db.fetchFailure.upsert({
      where: { fingerprint },
      create: { fingerprint, provider, operation, code },
      update: { attempts: { increment: 1 }, lastFailedAt: new Date(), code },
    }),
  ).catch(() => undefined);
}
