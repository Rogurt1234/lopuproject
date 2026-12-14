import type { FlagDecision } from '../../api/feature-types.js';

const keys: Record<string, string[]> = {
  'tartunlp-tts': ['data.news', 'data.narration', 'integration.tartunlp-tts'],
  'api.tartunlp.ai': ['data.news', 'data.translations', 'integration.tartunlp-translation'],
  'translation.local': ['data.news', 'data.translations', 'integration.argos-translation'],
  usgs: ['layer.earthquakes'],
  eonet: ['layer.natural'],
  gdacs: ['layer.disasters'],
  firms: ['layer.wildfires', 'integration.firms'],
  gdelt: ['layer.conflict'],
  'weather-ee': ['layer.weather-alerts', 'data.weather'],
  meteoalarm: ['layer.weather-alerts'],
  opensky: ['layer.flights', 'integration.opensky'],
  aisstream: ['layer.ships', 'integration.ais'],
  'news-events': ['data.news', 'layer.news-events'],
  'market-data': ['data.markets'],
  'country-reference': ['data.countries'],
  worldbank: ['data.countries'],
  'stat-ee': ['data.countries'],
  mfa: ['data.countries'],
  elering: ['data.electricity'],
  ecb: ['data.signals'],
  fed: ['data.signals'],
  boe: ['data.signals'],
  commodities: ['data.signals'],
  eurostat: ['data.signals'],
  euribor: ['data.signals'],
  'capital-weather': ['data.weather'],
  'ecb-fx': ['data.currency'],
};
export const sourceRuleKeys = (id: string): readonly string[] => keys[id] ?? [];
export function sourceFlagBlock(id: string, decisions: ReadonlyMap<string, FlagDecision>) {
  const required = keys[id] ?? [];
  const blocked = required
    .map((key) => decisions.get(key))
    .find((decision) => decision && (!decision.enabled || decision.reason === 'ACCOUNT_DISABLED'));
  return blocked
    ? blocked.reason === 'FLAGS_UNAVAILABLE'
      ? 'FEATURE_FLAGS_UNAVAILABLE'
      : 'FEATURE_DISABLED'
    : null;
}
