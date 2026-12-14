import { db } from '../db/client.js';
import { integrationDto, integrationEntities, homeOrigin, homeMeta } from './home-connections.js';
import { automationDto } from './automations.js';
export async function indoorReadings(userId: string) {
  const rows = await db.homeIntegration.findMany({
    where: { userId, kind: 'homeassistant', ...homeOrigin() },
  });
  let temperatureC: number | null = null,
    humidityPct: number | null = null,
    stale = false,
    updatedAt = new Date(0).toISOString();
  const sensors: {
    integrationId: string;
    entityId: string;
    kind: 'temperature' | 'humidity';
    available: boolean;
  }[] = [];
  for (const row of rows) {
    const config = integrationDto(row),
      snapshot = await integrationEntities(row);
    if (snapshot.updatedAt > updatedAt) updatedAt = snapshot.updatedAt;
    for (const [kind, id] of [
      ['temperature', config.indoorTemperatureEntityId],
      ['humidity', config.indoorHumidityEntityId],
    ] as const) {
      if (!id) continue;
      const entity = snapshot.items.find((e) => e.id === id),
        value = kind === 'temperature' ? entity?.temperatureC : entity?.humidityPct,
        available = Boolean(
          entity?.available && !entity.stale && value !== null && value !== undefined,
        );
      sensors.push({ integrationId: row.id, entityId: id, kind, available });
      if (available) {
        if (kind === 'temperature') temperatureC = value!;
        else humidityPct = value!;
      }
      stale = stale || Boolean(entity?.stale);
    }
  }
  return {
    temperatureC,
    humidityPct,
    available: temperatureC !== null || humidityPct !== null,
    sensors,
    updatedAt: updatedAt === new Date(0).toISOString() ? new Date().toISOString() : updatedAt,
    stale,
  };
}
export async function deviceHome(userId: string) {
  const integrations = await db.homeIntegration.findMany({
      where: { userId, ...homeOrigin() },
      orderBy: { createdAt: 'asc' },
    }),
    snapshots = await Promise.all(integrations.map(integrationEntities));
  return {
    integrations: integrations.map(integrationDto),
    entities: snapshots.flatMap((s) => s.items),
    automations: (
      await db.automationRule.findMany({
        where: { userId, integration: homeOrigin() },
        orderBy: { createdAt: 'asc' },
      })
    ).map(automationDto),
    indoor: await indoorReadings(userId),
    ...homeMeta(),
    stale: snapshots.some((snapshot) => snapshot.stale),
  };
}
