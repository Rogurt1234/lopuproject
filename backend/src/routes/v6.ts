import {
  localizationCatalog,
  uiCatalogueMessages,
  languageSchema,
  localizedCity,
  requestLanguage,
} from '../lib/localization.js';
import { Router } from 'express';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { db } from '../db/client.js';
import { databaseWrite } from '../db/write.js';
import { requireUser, clearSessionCookie } from '../middleware/auth.js';
import { AppError } from '../lib/errors.js';
import { onboardingSubject, onboardingState, saveOnboarding } from '../services/onboarding.js';
import { stepSchema } from '../api/preferences-types.js';
import { onboardingPreview } from '../services/onboarding-preview.js';
import {
  featureCatalog,
  newsCatalog,
  energyCatalog,
  mapCatalog,
  marketPresets,
} from '../services/catalogs.js';
import { getPreferences } from '../services/preferences.js';
import { accountUser } from '../services/account-security.js';
import { serializeArticle } from '../services/news.js';
import { closeUserStreams } from '../services/stream.js';
import { mapPresets } from '../services/maps/presets.js';
import { assertHouseholdDeletion } from '../services/households/account.js';
import { requestEnergy } from '../services/request-energy.js';
import { requestUiLocale } from '../lib/ui-locale.js';
import { additionalAccountData } from '../services/account-export.js';
export const v6Router = Router({ caseSensitive: true });
v6Router.get('/onboarding', async (req, res) => {
  res.json(await onboardingState(await onboardingSubject(req, res), req, true));
});
v6Router.put('/onboarding/steps/:stepId', async (req, res) => {
  res.json(
    await saveOnboarding(
      await onboardingSubject(req, res),
      req,
      stepSchema.parse(req.params.stepId),
      z.record(z.string(), z.unknown()).parse(req.body.data),
    ),
  );
});
for (const name of ['complete', 'skip'] as const)
  v6Router.post(`/onboarding/${name}`, async (req, res) => {
    const saved = await saveOnboarding(
      await onboardingSubject(req, res),
      req,
      undefined,
      undefined,
      name === 'complete' ? 'completed' : 'skipped',
    );
    res.json({ preferences: saved.preferences, onboarding: saved.onboarding, redirectTo: '/' });
  });
v6Router.post('/onboarding/preview', async (req, res) => {
  const base = req.user
    ? await getPreferences(req.user.id)
    : (await onboardingSubject(req, res)).preferences;
  res.json(
    await onboardingPreview(base, z.record(z.string(), z.unknown()).parse(req.body.preferences)),
  );
});
v6Router.get('/catalog/i18n', (req, res) => {
  const { language } = z.object({ language: languageSchema.optional() }).strict().parse(req.query);
  const selected = language ?? requestLanguage(req, res);
  res.json({ ...localizationCatalog(selected), messages: uiCatalogueMessages(selected) });
});
v6Router.get('/catalog/features', async (req, res) => {
  res.json(await featureCatalog(req.user?.id, await requestEnergy(req), requestUiLocale(req, res)));
});
v6Router.get('/catalog/news', async (_req, res) => {
  res.json(await newsCatalog());
});
v6Router.get('/catalog/energy', async (_req, res) => {
  res.json(await energyCatalog());
});
v6Router.get('/catalog/map', async (_req, res) => {
  res.json(await mapCatalog());
});
v6Router.get('/catalog/markets/presets', (_req, res) => {
  res.json({ presets: marketPresets, updatedAt: new Date().toISOString(), stale: false });
});
v6Router.get('/presets', (_req, res) => {
  res.json({ presets: mapPresets, updatedAt: new Date().toISOString(), stale: false });
});
v6Router.get('/cities/nearest', async (req, res) => {
  const lat = Number(req.query.lat),
    lon = Number(req.query.lon),
    rad = (n: number) => (n * Math.PI) / 180,
    distance = (p: { lat: number; lon: number }) =>
      6371 *
      2 *
      Math.asin(
        Math.min(
          1,
          Math.sqrt(
            Math.sin(rad(p.lat - lat) / 2) ** 2 +
              Math.cos(rad(lat)) * Math.cos(rad(p.lat)) * Math.sin(rad(p.lon - lon) / 2) ** 2,
          ),
        ),
      ),
    cities = await db.city.findMany(),
    city = cities.sort((a, b) => distance(a) - distance(b))[0]!;
  res.json({
    city: localizedCity(city, requestLanguage(req, res)),
    timezone: 'Europe/Tallinn',
    distanceKm: distance(city),
    updatedAt: new Date().toISOString(),
    stale: false,
  });
});
v6Router.get('/me/export', requireUser, async (req, res) => {
  const userId = req.user!.id,
    [saved, history, holdings, alerts, notifications, engagement, devices] = await Promise.all([
      db.savedArticle.findMany({
        where: { userId },
        include: { article: { include: { source: true, saved: { where: { userId } } } } },
      }),
      db.readingHistory.findMany({ where: { userId } }),
      db.holding.findMany({ where: { userId } }),
      db.alertRule.findMany({ where: { userId } }),
      db.notification.findMany({ where: { userId } }),
      db.interestWeight.findMany({ where: { userId } }),
      db.device.findMany({
        where: { ownerId: userId },
        select: { id: true, name: true, room: true, settings: true, createdAt: true },
      }),
    ]);
  res.json({
    exportedAt: new Date().toISOString(),
    additionalData: await additionalAccountData(userId),
    user: await accountUser(userId),
    preferences: await getPreferences(userId),
    savedArticles: saved.map((s) => serializeArticle(s.article)),
    history,
    holdings,
    alerts,
    notifications,
    engagement,
    devices,
  });
});
v6Router.delete('/me', requireUser, async (req, res) => {
  const userId = req.user!.id,
    row = await db.user.findUniqueOrThrow({ where: { id: userId } });
  if (!(await bcrypt.compare(String(req.body.password), row.passwordHash)))
    throw new AppError(403, 'PASSWORD_INCORRECT', 'Password is incorrect.');
  await assertHouseholdDeletion(userId);
  const { unpairDevice } = await import('../services/devices.js');
  for (const d of await db.device.findMany({ where: { ownerId: userId } }))
    await unpairDevice(d.id, userId);
  await databaseWrite(() =>
    db.$transaction(async (tx) => {
      await tx.user.update({ where: { id: userId }, data: { id: userId } });
      await tx.household.updateMany({
        where: { ownerId: userId },
        data: { updatedAt: new Date() },
      });
      await assertHouseholdDeletion(userId, tx);
      await tx.newsRanking.deleteMany({ where: { userId } });
      await tx.apiCache.deleteMany({ where: { key: 'device:feed-revision:user:' + userId } });
      await tx.featureFlag.deleteMany({ where: { scopeType: 'user', scopeId: userId } });
      const { eraseBroadcastReplay } = await import('../services/admin/erasure.js');
      await eraseBroadcastReplay(tx, userId);
      await tx.adminBroadcast.deleteMany({ where: { authorId: userId } });
      await tx.adminAudit.updateMany({
        where: { targetType: { in: ['users', 'user'] }, targetId: userId },
        data: { targetId: null },
      });
      await tx.user.delete({ where: { id: userId } });
    }),
  );
  closeUserStreams(userId);
  clearSessionCookie(res);
  res.sendStatus(204);
});
