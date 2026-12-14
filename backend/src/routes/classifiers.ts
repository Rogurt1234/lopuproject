import { Router } from 'express';
import { classifierRetrain } from '../api/classifier-types.js';
import { classifierStatusReport, classifierAccuracy } from '../services/classifiers/metadata.js';
import { assertClassifierEnabled } from '../services/classifiers/policy.js';
import { createJobRequest } from '../services/admin/job-requests.js';
export const classifiersRouter = Router({ caseSensitive: true });
classifiersRouter.get('/admin/classifiers/status', async (_req, res) =>
  res.json(await classifierStatusReport()),
);
classifiersRouter.get('/admin/classifiers/accuracy', async (req, res) =>
  res.json(await classifierAccuracy(req.query)),
);
classifiersRouter.post('/admin/classifiers/retrain', async (req, res) => {
  const { mode } = classifierRetrain.parse(req.body);
  await assertClassifierEnabled();
  res
    .status(202)
    .json(
      await createJobRequest(
        req.user!.id,
        mode === 'train' ? 'classifier-training' : 'classifier-evaluation',
        req.adminAuditId,
      ),
    );
});
