import { Router } from 'express';
import { resourceId } from '../api/admin-types.js';
import { z } from 'zod';
import { requireUser } from '../middleware/auth.js';
import { requireDevice, ownedDevice } from '../middleware/device.js';
import { adminDeviceDetail } from '../services/admin/devices.js';
import { listAdminUsers, setUserDisabled } from '../services/admin/users.js';
import { adminSources } from '../services/admin/sources.js';
import { jobCatalog } from '../services/admin/job-catalog.js';
import { createJobRequest, listJobRequests } from '../services/admin/job-requests.js';
import { adminAuditLog } from '../services/admin/audit.js';
import { flagCatalog } from '../services/admin/flag-catalog.js';
import {
  listFeatureFlags,
  saveFeatureFlag,
  removeFeatureFlag,
} from '../services/admin/flags-store.js';
import {
  createBroadcast,
  listBroadcasts,
  cancelBroadcast,
  deviceBroadcasts,
} from '../services/admin/broadcasts.js';
import { curatedStories, saveCuration, removeCuration } from '../services/admin/curation.js';
import { feedbackInbox, reviewFeedback } from '../services/admin/feedback.js';
import {
  ownerLogConsents,
  grantLogConsent,
  revokeLogConsent,
  requestDeviceLogs,
  listLogRequests,
  readDeviceLogs,
  submitDeviceLogs,
} from '../services/admin/diagnostics.js';
import { metadata } from '../services/admin/common.js';
import { evaluateFeature, effectiveFeatures } from '../services/flags/index.js';
import { featureKeySchema } from '../api/feature-types.js';
import {
  qualitySummary,
  qualityAlerts,
  acknowledgeQualityAlert,
} from '../services/quality/report.js';

export const adminRouter = Router({ caseSensitive: true });
adminRouter.get('/admin/data-quality', async (req, res) => {
  res.json(await qualitySummary(req.query));
});
adminRouter.get('/admin/data-quality/alerts', async (req, res) => {
  res.json(await qualityAlerts(req.query));
});
adminRouter.post('/admin/data-quality/alerts/:id/ack', async (req, res) => {
  res.json(await acknowledgeQualityAlert(req.user!.id, String(req.params.id), req.adminAuditId));
});
adminRouter.get('/me/feature-flags', requireUser, async (req, res) => {
  res.json(await effectiveFeatures({ userId: req.user!.id }));
});
adminRouter.get('/devices/:id/feature-flags', requireDevice, async (req, res) => {
  await ownedDevice(req, String(req.params.id));
  res.json(await effectiveFeatures({ deviceId: req.device!.id }));
});
adminRouter.get('/admin/feature-flags/evaluate', async (req, res) => {
  const { key, ...subject } = z
    .object({
      key: featureKeySchema,
      userId: resourceId.optional(),
      deviceId: resourceId.optional(),
      orgId: resourceId.optional(),
    })
    .strict()
    .parse(req.query);
  res.json(await evaluateFeature(key, subject));
});
for (const name of ['id', 'storyId', 'consentId', 'requestId', 'name'])
  adminRouter.param(name, (_req, _res, next, value: string) => {
    resourceId.parse(value);
    next();
  });
adminRouter.get('/me/admin-access', requireUser, (req, res) => {
  res.json({ admin: req.role === 'admin', ...metadata() });
});
adminRouter.get('/admin/devices/:id', async (req, res) => {
  res.json(await adminDeviceDetail(req.user!.id, String(req.params.id)));
});
adminRouter.get('/admin/users', async (req, res) => {
  res.json(await listAdminUsers(req.query));
});
adminRouter.patch('/admin/users/:id', async (req, res) => {
  const body = z
    .object({ disabled: z.boolean(), reason: z.enum(['security', 'abuse', 'requested', 'other']) })
    .strict()
    .parse(req.body);
  res.json(
    await setUserDisabled(
      req.user!.id,
      String(req.params.id),
      body.disabled,
      body.reason,
      req.adminAuditId,
    ),
  );
});
adminRouter.get('/admin/data-sources', async (_req, res) => {
  res.json(await adminSources());
});
adminRouter.get('/admin/job-catalog', async (_req, res) => {
  res.json(await jobCatalog());
});
adminRouter.post('/admin/jobs/:name/runs', async (req, res) => {
  res
    .status(202)
    .json(await createJobRequest(req.user!.id, String(req.params.name), req.adminAuditId));
});
adminRouter.get('/admin/job-requests', async (req, res) => {
  res.json(await listJobRequests(req.query));
});
adminRouter.get('/admin/audit-log', async (req, res) => {
  res.json(await adminAuditLog(req.query));
});
adminRouter.get('/admin/feature-flags/catalog', (_req, res) => {
  res.json(flagCatalog());
});
adminRouter.get('/admin/feature-flags', async (req, res) => {
  res.json(await listFeatureFlags(req.query));
});
adminRouter.post('/admin/feature-flags', async (req, res) => {
  res.status(201).json(await saveFeatureFlag(req.user!.id, req.body, undefined, req.adminAuditId));
});
adminRouter.put('/admin/feature-flags/:id', async (req, res) => {
  res.json(await saveFeatureFlag(req.user!.id, req.body, String(req.params.id), req.adminAuditId));
});
adminRouter.delete('/admin/feature-flags/:id', async (req, res) => {
  await removeFeatureFlag(req.user!.id, String(req.params.id), req.adminAuditId);
  res.sendStatus(204);
});
adminRouter.post('/admin/broadcasts', async (req, res) => {
  res.status(201).json(await createBroadcast(req.user!.id, req.body, req.adminAuditId));
});
adminRouter.get('/admin/broadcasts', async (req, res) => {
  res.json(await listBroadcasts(req.query));
});
adminRouter.delete('/admin/broadcasts/:id', async (req, res) => {
  await cancelBroadcast(req.user!.id, String(req.params.id), req.adminAuditId);
  res.sendStatus(204);
});
adminRouter.get('/devices/:id/broadcasts', requireDevice, async (req, res) => {
  await ownedDevice(req, String(req.params.id));
  res.json(await deviceBroadcasts(req.device!.id, req.device!.generation));
});
adminRouter.get('/admin/curated-stories', async (req, res) => {
  res.json(await curatedStories(req.query));
});
adminRouter.put('/admin/curated-stories/:storyId', async (req, res) => {
  res.json(
    await saveCuration(req.user!.id, String(req.params.storyId), req.body, req.adminAuditId),
  );
});
adminRouter.delete('/admin/curated-stories/:storyId', async (req, res) => {
  await removeCuration(req.user!.id, String(req.params.storyId), req.adminAuditId);
  res.sendStatus(204);
});
adminRouter.get('/admin/feedback', async (req, res) => {
  res.json(await feedbackInbox(req.query));
});
adminRouter.patch('/admin/feedback/:id', async (req, res) => {
  res.json(
    await reviewFeedback(req.user!.id, String(req.params.id), req.body.status, req.adminAuditId),
  );
});
adminRouter.get('/me/devices/:id/log-consents', requireUser, async (req, res) => {
  res.json(await ownerLogConsents(req.user!.id, String(req.params.id)));
});
adminRouter.post('/me/devices/:id/log-consents', requireUser, async (req, res) => {
  res
    .status(201)
    .json(
      await grantLogConsent(req.user!.id, String(req.params.id), Number(req.body.durationMinutes)),
    );
});
adminRouter.delete('/me/devices/:id/log-consents/:consentId', requireUser, async (req, res) => {
  await revokeLogConsent(req.user!.id, String(req.params.id), String(req.params.consentId));
  res.sendStatus(204);
});
adminRouter.post('/admin/devices/:id/log-requests', async (req, res) => {
  res
    .status(202)
    .json(
      await requestDeviceLogs(
        req.user!.id,
        String(req.params.id),
        String(req.body.consentId),
        req.adminAuditId,
      ),
    );
});
adminRouter.get('/admin/devices/:id/log-requests', async (req, res) => {
  res.json(await listLogRequests(String(req.params.id)));
});
adminRouter.get('/admin/devices/:id/log-requests/:requestId', async (req, res) => {
  res.json(await readDeviceLogs(String(req.params.id), String(req.params.requestId)));
});
adminRouter.get('/devices/:id/log-requests', requireDevice, async (req, res) => {
  await ownedDevice(req, String(req.params.id));
  res.json(await listLogRequests(req.device!.id, true));
});
adminRouter.post('/devices/:id/log-requests/:requestId/result', requireDevice, async (req, res) => {
  await ownedDevice(req, String(req.params.id));
  res.json(
    await submitDeviceLogs(
      req.device!.id,
      req.device!.generation,
      String(req.params.requestId),
      req.body,
    ),
  );
});
