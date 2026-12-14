import { Router } from 'express';
import { electricityPlanQuerySchema } from '../api/data-finalisation-types.js';
import {
  electricityNowSummary,
  electricityMonth,
  electricityPlan,
} from '../services/energy-data.js';
import { requestEnergy } from '../services/request-energy.js';
export const energyDataRouter = Router({ caseSensitive: true });
energyDataRouter.get('/electricity/now-summary', async (req, res) => {
  res.json(
    await electricityNowSummary(
      req.user?.id ?? req.device?.ownerId ?? undefined,
      await requestEnergy(req),
    ),
  );
});
energyDataRouter.get('/electricity/month', async (req, res) => {
  res.json(
    await electricityMonth(
      req.user?.id ?? req.device?.ownerId ?? undefined,
      await requestEnergy(req),
    ),
  );
});
energyDataRouter.get('/electricity/plan', async (req, res) => {
  res.json(
    await electricityPlan(
      electricityPlanQuerySchema.parse(req.query),
      req.user?.id ?? req.device?.ownerId ?? undefined,
      await requestEnergy(req),
    ),
  );
});
