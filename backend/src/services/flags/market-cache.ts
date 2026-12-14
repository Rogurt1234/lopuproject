import { evaluateFeature } from './index.js';

export async function legacyMarketCacheKey(key: string) {
  const decisions = await Promise.all(
    ['integration.finnhub', 'integration.alpha-vantage'].map((feature) => evaluateFeature(feature)),
  );
  const enabled = decisions.map((row) => row.decision.enabled);
  return enabled.every(Boolean) ? key : key + ':features:' + enabled.map(Number).join('');
}
