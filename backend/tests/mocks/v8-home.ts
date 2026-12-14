import { z } from 'zod';
import { db } from '../../src/db/client.js';
import { config } from '../../src/config.js';
import { sealIntegration } from '../../src/services/integration-crypto.js';
import type { HomeRequest } from '../../src/services/home-provider.js';
import {
  homeResultSchema,
  homeEntitySchema,
  homeIntegrationSchema,
  automationRuleSchema,
} from '../../src/api/home-types.js';
import raw from './data/v8-home.json' with { type: 'json' };
export async function loadHomeFixtures() {
  if (config.NODE_ENV !== 'test') return;
  const owner = await db.user.findUniqueOrThrow({ where: { email: 'maps@hommik.example' } }),
    now = new Date();
  for (const item of raw.responses.integrations.integrations) {
    const row = homeIntegrationSchema.parse(item);
    const data = {
      id: row.id,
      userId: owner.id,
      key: row.kind === 'homeassistant' ? 'ha:' + owner.id : 'shelly:' + owner.id + ':fixture',
      kind: row.kind,
      name: row.name,
      transport: row.transport,
      url: row.url,
      deviceId: row.deviceId,
      secret: sealIntegration(
        { value: row.kind === 'homeassistant' ? 'fixture-long-lived-token' : null },
        `home:${owner.id}:${row.id}`,
      ),
      config: {
        indoorTemperatureEntityId: row.indoorTemperatureEntityId,
        indoorHumidityEntityId: row.indoorHumidityEntityId,
      },
      connected: true,
      automationReady: true,
      lastSuccessAt: now,
      origin: 'fixture',
    };
    await db.homeIntegration.upsert({
      where: { id: row.id },
      create: data,
      update: { lastSuccessAt: now, connected: true },
    });
    for (const entity of raw.responses.deviceHome.entities.filter(
      (e) => e.integrationId === row.id,
    )) {
      const observed = homeEntitySchema.parse({ ...entity, updatedAt: now.toISOString() });
      await db.homeEntity.upsert({
        where: { integrationId_entityId: { integrationId: row.id, entityId: entity.id } },
        create: { integrationId: row.id, entityId: entity.id, data: observed, observedAt: now },
        update: { data: observed, observedAt: now },
      });
    }
  }
  const rule = automationRuleSchema.parse(raw.responses.rule.rule);
  await db.automationRule.upsert({
    where: { id: rule.id },
    create: {
      id: rule.id,
      userId: owner.id,
      integrationId: rule.integrationId,
      entityId: rule.entityId,
      name: rule.name,
      kind: rule.kind,
      enabled: true,
      params: rule.params,
    },
    update: {},
  });
}
export function executeMockHome(request: HomeRequest, integrationId: string) {
  if (config.NODE_ENV !== 'test') throw new Error('Home fixture execution requires the isolated test runner.');
  const at = new Date().toISOString();
  if (request.operation === 'discover')
    return homeResultSchema.parse(raw.responses.discovery.action.result);
  const source = raw.responses.deviceHome.entities.filter((e) =>
    request.kind === 'shelly'
      ? e.integrationId === 'fixture-shelly'
      : e.integrationId === 'fixture-ha',
  );
  const entities = source.map((e) =>
    homeEntitySchema.parse({ ...e, integrationId, updatedAt: at }),
  );
  if (request.operation === 'refresh')
    return homeResultSchema.parse({
      kind: 'refresh',
      entities,
      truncated: false,
      automationReady: true,
    });
  const existing = entities.find((e) => e.id === request.entityId) ?? entities[0]!;
  return homeResultSchema.parse({
    kind: 'service',
    entity: {
      ...existing,
      id: request.entityId,
      state: request.on === null ? existing.state : request.on ? 'on' : 'off',
      targetC: request.temperatureC ?? existing.targetC,
    },
  });
}
export const homeFixtureDocument = z
  .object({
    endpointFixtures: z.record(z.string(), z.string()),
    streamFixtures: z.record(z.string(), z.string()),
    responses: z.record(z.string(), z.unknown()),
  })
  .parse(raw);
