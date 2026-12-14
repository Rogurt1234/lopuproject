import type { Prisma } from '@prisma/client';
import { evaluateFeature } from './index.js';
import type { FeatureSubject } from '../../api/feature-types.js';

export async function streamFeatureAllowed(
  type: string,
  payload: Prisma.JsonValue,
  subject: FeatureSubject,
) {
  const keys = type.startsWith('transport.')
    ? ['data.transport']
    : type === 'price.tick'
      ? ['data.markets']
      : type === 'event.breaking' || type === 'event.updated'
        ? ['data.news']
        : type === 'electricity.published'
          ? ['data.electricity']
          : type === 'electricity.forecast.updated'
            ? ['data.electricity', 'integration.forecast']
            : type === 'device.broadcast'
              ? ['device.broadcasts']
              : ['home.updated', 'device.home.updated', 'automation.updated'].includes(type)
                ? ['integration.smart-home']
                : [];
  if (
    type === 'price.tick' &&
    payload &&
    typeof payload === 'object' &&
    !Array.isArray(payload) &&
    typeof payload.provider === 'string'
  ) {
    const provider = payload.provider.toLowerCase();
    if (provider.includes('finnhub')) keys.push('integration.finnhub');
    if (provider.includes('twelve')) keys.push('integration.twelve-data');
    if (provider.includes('alpha')) keys.push('integration.alpha-vantage');
  }
  for (const key of keys) {
    const result = await evaluateFeature(key, subject);
    if (!result.decision.enabled || result.decision.reason === 'ACCOUNT_DISABLED') return false;
  }
  return true;
}
