import { Router } from 'express';
import { clockSettingsPatch, serverTimeResponse, timeQuery } from '../api/clock.js';
import { timeAt } from '../lib/wall-clock.js';
import { requireUser } from '../middleware/auth.js';
import { saveClockSettings, savedClockSettings } from '../services/wall-clock.js';

export const timeRouter = Router({ caseSensitive: true });
timeRouter.get('/time', (req, res) => {
  res.set('Cache-Control', 'no-store');
  const { timezone } = timeQuery.parse(req.query);
  res.json(serverTimeResponse.parse(timeAt(Date.now(), timezone)));
});

export const clockSettingsRouter = Router({ caseSensitive: true });
clockSettingsRouter.get('/me/clock-settings', requireUser, async (req, res) => {
  res.json(await savedClockSettings(req.user!.id));
});
clockSettingsRouter.put('/me/clock-settings', requireUser, async (req, res) => {
  res.json(await saveClockSettings(req.user!.id, clockSettingsPatch.parse(req.body)));
});
