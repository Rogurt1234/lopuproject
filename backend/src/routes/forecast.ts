import { Router } from 'express';
import { z } from 'zod';
import { getElectricityForecast, forecastAccuracy } from '../services/forecast/read.js';
import { forecastSummary, bestForecastWindows } from '../services/forecast/outlook.js';
import {
  forecastSettings,
  saveForecastSettings,
  forecastAdmin,
} from '../services/forecast/manage.js';
import { getPreferences } from '../services/preferences.js';
import { forecastDays, forecastHours } from '../api/v9-schemas.js';
import { requireUser } from '../middleware/auth.js';
import { AppError } from '../lib/errors.js';
import { requestEnergy } from '../services/request-energy.js';
export const forecastRouter = Router({ caseSensitive: true });
forecastRouter.get('/electricity/forecast', async (req, res) =>
  res.json(
    await getElectricityForecast(
      forecastDays.parse(req.query.days),
      req.user?.id,
      true,
      await requestEnergy(req),
    ),
  ),
);
forecastRouter.get('/electricity/forecast/accuracy', async (_req, res) =>
  res.json(await forecastAccuracy()),
);
forecastRouter.get('/electricity/forecast/summary', async (req, res) => {
  const language = z
    .enum(['et', 'en'])
    .parse(req.query.language ?? (await getPreferences(req.user?.id)).language);
  res.json(
    await forecastSummary(
      forecastDays.parse(req.query.days),
      req.user?.id,
      language,
      await requestEnergy(req),
    ),
  );
});
forecastRouter.get('/electricity/forecast/best-days', async (req, res) =>
  res.json(
    await bestForecastWindows(
      forecastHours.parse(req.query.hours),
      req.query.kwh === undefined
        ? undefined
        : z.coerce.number().positive().max(1000).parse(req.query.kwh),
      req.user?.id,
      undefined,
      await requestEnergy(req),
    ),
  ),
);
forecastRouter.get('/me/forecast-settings', requireUser, async (req, res) =>
  res.json(await forecastSettings(req.user!.id)),
);
forecastRouter.put('/me/forecast-settings', requireUser, async (req, res) =>
  res.json(await saveForecastSettings(req.user!.id, req.body)),
);
forecastRouter.get('/admin/forecast', requireUser, async (req, res) => {
  if (req.role !== 'admin') throw new AppError(403, 'FORBIDDEN', 'Administrator role required.');
  res.json(await forecastAdmin());
});
