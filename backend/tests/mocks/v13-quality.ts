import { db } from '../../src/db/client.js';
import { config } from '../../src/config.js';
import raw from './data/v13-quality.json' with { type: 'json' };

export async function loadQualityFixtures() {
  if (config.NODE_ENV !== 'test') throw new Error('Quality fixtures require explicit mock mode.');
  const alert = raw.alerts.alerts[0]!;
  await db.sourceQualityAlert.upsert({
    where: { id: alert.id },
    create: {
      id: alert.id,
      sourceId: alert.sourceId,
      origin: 'fixture',
      code: alert.code,
      severity: alert.severity,
      openedAt: new Date(),
      lastSeenAt: new Date(),
    },
    update: {},
  });
  const now = Date.now();
  for (let offset = 0; offset < 169; offset++)
    await db.sourceQualitySample.upsert({
      where: { id: 'fixture-quality-' + offset },
      create: {
        id: 'fixture-quality-' + offset,
        sourceId: alert.sourceId,
        origin: 'fixture',
        observedAt: new Date(now - offset * 3600000),
        success: true,
        itemCount: offset < 3 ? 0 : 3,
        inputCount: 50,
        invalidCount: 0,
        duplicateCount: 1,
        parseError: false,
        newestItemAt: new Date(now - Math.max(4, offset) * 3600000),
      },
      update: {},
    });
}
