import { DateTime } from 'luxon';
import { db } from '../../src/db/client.js';
import { config } from '../../src/config.js';
import { analyticsPolicy } from '../../src/services/analytics/policy.js';
export async function loadAnalyticsFixtures() {
  if (config.NODE_ENV !== 'test' || config.NODE_ENV === 'production')
    throw new Error('Analytics fixtures require explicit non-production mock mode.');
  const day = DateTime.now().setZone(analyticsPolicy.timezone).toISODate()!;
  await db.analyticsCounter.upsert({
    where: {
      origin_day_kind_feature_scene: {
        origin: 'fixture',
        day,
        kind: 'scene.view',
        feature: 'electricity',
        scene: 'electricity',
      },
    },
    create: {
      origin: 'fixture',
      day,
      kind: 'scene.view',
      feature: 'electricity',
      scene: 'electricity',
      count: 1n,
    },
    update: { count: 1n },
  });
}
