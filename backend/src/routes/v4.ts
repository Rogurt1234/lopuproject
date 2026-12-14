import { requestUiLocale } from '../lib/ui-locale.js';
import { Router } from 'express';
import { z } from 'zod';
import { requireUser } from '../middleware/auth.js';
import { AppError } from '../lib/errors.js';
import { layerIds, type LayerId } from '../api/v4-types.js';
import { ruleCreate, rulePatch, rulePatchWithId, timeInput } from '../api/v4-schemas.js';
import { queryBox } from '../services/maps/geo.js';
import { listLayers, layerCollection, timelineSummary } from '../services/maps/layers.js';
import { interconnectors, grid, incidents } from '../services/maps/baltic.js';
import { shipStats } from '../services/maps/ais.js';
import { countryPage, countryTimeline } from '../services/maps/countries.js';
import { centralBanks } from '../services/signals/central-banks.js';
import { commodities } from '../services/signals/commodities.js';
import { macro } from '../services/signals/macro.js';
import { euribor } from '../services/signals/euribor.js';
import { listRules, createRule, updateRule, deleteRule } from '../services/alert-rules.js';
import { readNotification } from '../services/notifications.js';
const id = (value: unknown) => z.string().min(1).max(200).parse(value),
  range = { from: timeInput.optional(), to: timeInput.optional() };
export const v4Router = Router({ caseSensitive: true });
v4Router.get('/layers', async (_req, res) => {
  res.json(await listLayers());
});
v4Router.get('/layers/:id', async (req, res) => {
  const layer = id(req.params.id);
  if (!layerIds.includes(layer as LayerId))
    throw new AppError(404, 'LAYER_NOT_FOUND', 'Unknown map layer.');
  const input = z
    .object({
      bbox: z.string().optional(),
      zoom: z.coerce.number().int().min(0).max(22).default(2),
      ...range,
      limit: z.coerce.number().int().min(1).max(5000).default(5000),
    })
    .strict()
    .parse(req.query);
  res.json(await layerCollection(layer as LayerId, { ...input, bbox: queryBox(input.bbox) }));
});
v4Router.get('/baltic/interconnectors', async (req, res) => {
  res.json(await interconnectors(requestUiLocale(req, res)));
});
v4Router.get('/baltic/grid', async (_req, res) => {
  res.json(await grid());
});
v4Router.get('/baltic/incidents', async (_req, res) => {
  res.json(await incidents());
});
v4Router.get('/baltic/ships', async (_req, res) => {
  res.json(await shipStats());
});
v4Router.get('/countries/:iso2/timeline', async (req, res) => {
  const input = z
    .object({
      ...range,
      limit: z.coerce.number().int().min(1).max(500).default(100),
      language: z.enum(['et', 'en']).optional(),
    })
    .strict()
    .parse(req.query);
  res.json(await countryTimeline(id(req.params.iso2), input, req.user?.id));
});
v4Router.get('/countries/:iso2', async (req, res) => {
  const { language } = z
    .object({ language: z.enum(['et', 'en']).optional() })
    .strict()
    .parse(req.query);
  res.json(await countryPage(id(req.params.iso2), req.user?.id, language));
});
v4Router.get('/signals/central-banks', async (req, res) => {
  res.json(await centralBanks(requestUiLocale(req, res)));
});
v4Router.get('/signals/commodities', async (req, res) => {
  res.json(await commodities(requestUiLocale(req, res)));
});
v4Router.get('/signals/macro', async (req, res) => {
  const { region } = z
    .object({ region: z.enum(['ee', 'eu']).default('ee') })
    .strict()
    .parse(req.query);
  res.json(await macro(region));
});
v4Router.get('/signals/euribor', async (req, res) => {
  res.json(await euribor(req.user?.id ?? req.device?.ownerId ?? undefined));
});
v4Router.get('/timeline/summary', async (req, res) => {
  const input = z
    .object({ ...range, bucket: z.enum(['hour', 'day']).default('day') })
    .strict()
    .parse(req.query);
  res.json(await timelineSummary(input));
});
v4Router.get('/me/alert-rules', requireUser, async (req, res) => {
  res.json(await listRules(req.user!.id));
});
v4Router.post('/me/alert-rules', requireUser, async (req, res) => {
  const input = ruleCreate.parse(req.body);
  res.status(201).json({ rule: await createRule(req.user!.id, input) });
});
v4Router.put('/me/alert-rules', requireUser, async (req, res) => {
  const { id: ruleId, ...input } = rulePatchWithId.parse(req.body);
  res.json({ rule: await updateRule(req.user!.id, ruleId, input) });
});
v4Router.delete('/me/alert-rules', requireUser, async (req, res) => {
  const input = z
    .object({ id: z.string().min(1).max(200) })
    .strict()
    .parse(req.body);
  await deleteRule(req.user!.id, input.id);
  res.sendStatus(204);
});
v4Router.put('/me/alert-rules/:id', requireUser, async (req, res) => {
  res.json({ rule: await updateRule(req.user!.id, id(req.params.id), rulePatch.parse(req.body)) });
});
v4Router.delete('/me/alert-rules/:id', requireUser, async (req, res) => {
  await deleteRule(req.user!.id, id(req.params.id));
  res.sendStatus(204);
});
v4Router.post('/me/notifications/:id/read', requireUser, async (req, res) => {
  z.object({})
    .strict()
    .parse(req.body ?? {});
  res.json({ notification: await readNotification(req.user!.id, id(req.params.id)) });
});
