import { controlHome } from '../services/home-controls.js';
import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { db } from '../db/client.js';
import { AppError } from '../lib/errors.js';
import { requireUser } from '../middleware/auth.js';
import { ownedDevice, requireDevice } from '../middleware/device.js';
import { integrationEncryptionAvailable } from '../services/integration-crypto.js';
import {
  homeMeta,
  homeOrigin,
  integrationDto,
  homeActionDto,
  ownHa,
  ownedIntegration,
  connectHa,
  connectShelly,
  integrationEntities,
  queueHomeAction,
} from '../services/home-connections.js';
import {
  removeHomeIntegration,
  claimHomeCommands,
  acceptHomeResult,
} from '../services/home-runtime.js';
import { indoorReadings, deviceHome } from '../services/home-dashboard.js';
import {
  automationDto,
  ownedAutomation,
  saveAutomation,
  deleteAutomation,
  setAutomationOverride,
  buildAutomationPlan,
  automationSavings,
} from '../services/automations.js';
import { automationActionSchema } from '../api/home-types.js';
export const homeRouter = Router({ caseSensitive: true });
homeRouter.use('/me/integrations', requireUser);
homeRouter.use('/me/automations', requireUser);
const ha = async (userId: string) => {
  const row = await ownHa(userId);
  if (!row) throw new AppError(404, 'HOME_INTEGRATION_NOT_FOUND', 'Connect Home Assistant first.');
  return row;
};
homeRouter.get('/me/integrations', async (req, res) =>
  res.json({
    integrations: (
      await db.homeIntegration.findMany({
        where: { userId: req.user!.id, ...homeOrigin() },
        orderBy: { createdAt: 'asc' },
      })
    ).map(integrationDto),
    ...homeMeta(),
  }),
);
homeRouter.get('/me/integrations/homeassistant', async (req, res) => {
  const row = await ownHa(req.user!.id);
  res.json({
    integration: row ? integrationDto(row) : null,
    available: Boolean(row && integrationDto(row).connected),
    reason: row
      ? row.lastError
      : integrationEncryptionAvailable()
        ? 'NOT_CONNECTED'
        : 'ENCRYPTION_NOT_CONFIGURED',
    ...homeMeta(),
  });
});
homeRouter.put('/me/integrations/homeassistant', async (req, res) =>
  res.json(await connectHa(req.user!.id, req.body)),
);
homeRouter.delete('/me/integrations/homeassistant', async (req, res) => {
  const row = await ownHa(req.user!.id);
  if (row) await removeHomeIntegration(req.user!.id, row.id);
  res.sendStatus(204);
});
homeRouter.get('/me/integrations/homeassistant/entities', async (req, res) => {
  const row = await ownHa(req.user!.id);
  res.json(
    row
      ? await integrationEntities(row)
      : { items: [], truncated: false, available: false, ...homeMeta() },
  );
});
homeRouter.post('/me/integrations/homeassistant/services', async (req, res) =>
  res.status(202).json(await controlHome(req.user!.id, (await ha(req.user!.id)).id, req.body)),
);
homeRouter.get('/me/integrations/indoor', async (req, res) =>
  res.json(await indoorReadings(req.user!.id)),
);
homeRouter.get('/me/integrations/shelly', async (req, res) =>
  res.json({
    integrations: (
      await db.homeIntegration.findMany({
        where: { userId: req.user!.id, kind: 'shelly', ...homeOrigin() },
        orderBy: { createdAt: 'asc' },
      })
    ).map(integrationDto),
    ...homeMeta(),
  }),
);
homeRouter.post('/me/integrations/shelly', async (req, res) =>
  res.status(201).json(await connectShelly(req.user!.id, req.body)),
);
homeRouter.post('/me/integrations/shelly/discover', async (req, res) => {
  const action = await queueHomeAction(
    req.user!.id,
    null,
    {
      kind: 'discover',
      operation: 'discover',
      url: null,
      secret: null,
      entityId: null,
      on: null,
      temperatureC: null,
      maxRuntimeSeconds: null,
      preferred: [],
    },
    'discover:' + randomUUID(),
    undefined,
    String(req.body.deviceId),
  );
  res.status(202).json({ action: homeActionDto(action), ...homeMeta() });
});
const shelly = async (userId: string, id: string) => {
  const row = await ownedIntegration(userId, id);
  if (row.kind !== 'shelly')
    throw new AppError(404, 'HOME_INTEGRATION_NOT_FOUND', 'Shelly not found.');
  return row;
};
homeRouter.get('/me/integrations/shelly/:id', async (req, res) => {
  const row = await shelly(req.user!.id, String(req.params.id)),
    snapshot = await integrationEntities(row);
  res.json({
    integration: integrationDto(row),
    items: snapshot.items,
    updatedAt: snapshot.updatedAt,
    stale: snapshot.stale,
  });
});
homeRouter.delete('/me/integrations/shelly/:id', async (req, res) => {
  await shelly(req.user!.id, String(req.params.id));
  await removeHomeIntegration(req.user!.id, String(req.params.id));
  res.sendStatus(204);
});
homeRouter.post('/me/integrations/shelly/:id/switch', async (req, res) => {
  const row = await shelly(req.user!.id, String(req.params.id));
  if (req.body.action === 'temperature')
    throw new AppError(400, 'HOME_CONTROL_UNSUPPORTED', 'Shelly supports switch operations.');
  res.status(202).json(await controlHome(req.user!.id, row.id, req.body));
});
homeRouter.get('/me/integrations/actions/:id', async (req, res) => {
  const action = await db.homeAction.findFirst({
    where: { id: String(req.params.id), userId: req.user!.id },
  });
  if (!action) throw new AppError(404, 'HOME_ACTION_NOT_FOUND', 'Action not found.');
  res.json({ action: homeActionDto(action), ...homeMeta() });
});
homeRouter.get('/me/automations', async (req, res) =>
  res.json({
    rules: (
      await db.automationRule.findMany({
        where: { userId: req.user!.id, integration: homeOrigin() },
        orderBy: { createdAt: 'asc' },
      })
    ).map(automationDto),
    ...homeMeta(),
  }),
);
homeRouter.post('/me/automations', async (req, res) =>
  res.status(201).json(await saveAutomation(req.user!.id, req.body)),
);
homeRouter.get('/me/automations/savings', async (req, res) =>
  res.json(
    await automationSavings(req.user!.id, req.query.month ? String(req.query.month) : undefined),
  ),
);
homeRouter.get('/me/automations/:id', async (req, res) =>
  res.json({
    rule: automationDto(await ownedAutomation(req.user!.id, String(req.params.id))),
    ...homeMeta(),
  }),
);
homeRouter.patch('/me/automations/:id', async (req, res) =>
  res.json(await saveAutomation(req.user!.id, req.body, String(req.params.id))),
);
homeRouter.delete('/me/automations/:id', async (req, res) => {
  await deleteAutomation(req.user!.id, String(req.params.id));
  res.sendStatus(204);
});
homeRouter.get('/me/automations/:id/schedule', async (req, res) =>
  res.json(
    (
      await buildAutomationPlan(
        await ownedAutomation(req.user!.id, String(req.params.id)),
        req.query.date ? String(req.query.date) : undefined,
      )
    ).data,
  ),
);
homeRouter.post('/me/automations/:id/override', async (req, res) =>
  res.json(await setAutomationOverride(req.user!.id, String(req.params.id), req.body)),
);
homeRouter.get('/me/automations/:id/actions', async (req, res) => {
  const rule = await ownedAutomation(req.user!.id, String(req.params.id)),
    limit = Number(req.query.limit ?? 20),
    cursor = req.query.cursor
      ? await db.automationAction.findFirst({
          where: { id: String(req.query.cursor), ruleId: rule.id },
        })
      : null;
  if (req.query.cursor && !cursor)
    throw new AppError(400, 'INVALID_CURSOR', 'Unknown action cursor.');
  const rows = await db.automationAction.findMany({
      where: {
        ruleId: rule.id,
        ...(cursor
          ? {
              OR: [
                { plannedAt: { lt: cursor.plannedAt } },
                { plannedAt: cursor.plannedAt, id: { lt: cursor.id } },
              ],
            }
          : {}),
      },
      orderBy: [{ plannedAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
    }),
    items = rows.slice(0, limit).map((a) =>
      automationActionSchema.parse({
        id: a.id,
        ruleId: a.ruleId,
        on: a.on,
        plannedAt: a.plannedAt.toISOString(),
        expiresAt: a.expiresAt.toISOString(),
        status: a.status,
        attempts: a.attempts,
        finishedAt: a.finishedAt?.toISOString() ?? null,
        error: a.error,
      }),
    );
  res.json({ items, nextCursor: rows.length > limit ? items.at(-1)!.id : null, ...homeMeta() });
});
homeRouter.get('/devices/:id/home', requireDevice, async (req, res) =>
  res.json(await deviceHome((await ownedDevice(req, String(req.params.id))).ownerId!)),
);
homeRouter.post('/devices/:id/home/actions', requireDevice, async (req, res) => {
  const device = await ownedDevice(req, String(req.params.id)),
    { integrationId, ...body } = req.body as { integrationId: string };
  res
    .status(202)
    .json(
      await controlHome(device.ownerId!, integrationId, body as Parameters<typeof controlHome>[2]),
    );
});
homeRouter.post('/devices/:id/automations/:ruleId/override', requireDevice, async (req, res) => {
  const device = await ownedDevice(req, String(req.params.id));
  res.json(await setAutomationOverride(device.ownerId!, String(req.params.ruleId), req.body));
});
homeRouter.post('/devices/:id/home-commands/claim', requireDevice, async (req, res) =>
  res.json(await claimHomeCommands(await ownedDevice(req, String(req.params.id)))),
);
homeRouter.post('/devices/:id/home-commands/:commandId/result', requireDevice, async (req, res) => {
  await acceptHomeResult(
    await ownedDevice(req, String(req.params.id)),
    String(req.params.commandId),
    req.body,
  );
  res.sendStatus(204);
});
