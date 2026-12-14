import { Router } from 'express';
import { requireUser } from '../middleware/auth.js';
import {
  introQuerySchema,
  adminModeInputSchema,
  questionIdSchema,
} from '../api/finalisation-types.js';
import { requestUiLocale } from '../lib/ui-locale.js';
import { adminMode, setAdminMode } from '../services/admin/mode.js';
import { getLoan, updateLoan } from '../services/loans.js';
import { questionnaire, answerQuestion } from '../services/questionnaire.js';
import {
  userStatistics,
  onboardingStatistics,
  usageStatistics,
  deviceStatistics,
  systemStatistics,
  recordUsage,
} from '../services/admin/statistics.js';
import { metadata } from '../services/admin/common.js';
import { addressStops } from '../services/address-lookup.js';

export const finalisationRouter = Router({ caseSensitive: true });
finalisationRouter.post('/onboarding/address', requireUser, async (req, res) =>
  res.json(await addressStops(req.user!.id, req.body)),
);
finalisationRouter.get('/public/intro', (req, res) => {
  const input = introQuerySchema.parse(req.query),
    language = input.lang ?? requestUiLocale(req, res);
  res.json({
    productName: 'Hommik',
    language,
    features:
      language === 'en'
        ? [
            'The day’s important news.',
            'Weather and your final electricity price.',
            'Your markets and stops on one screen.',
          ]
        : [
            'Päeva tähtsamad uudised.',
            'Ilm ja lõplik elektrihind.',
            'Sinu turud ja peatused ühel ekraanil.',
          ],
  });
});
finalisationRouter.get('/me/admin-mode', requireUser, async (req, res) =>
  res.json(await adminMode(req.user!.id)),
);
finalisationRouter.put('/me/admin-mode', requireUser, async (req, res) =>
  res.json(await setAdminMode(req.user!.id, adminModeInputSchema.parse(req.body).adminModeEnabled)),
);
finalisationRouter.get('/onboarding/questions', requireUser, async (req, res) =>
  res.json(await questionnaire(req.user!.id)),
);
finalisationRouter.put('/onboarding/answers/:questionId', requireUser, async (req, res) =>
  res.json(
    await answerQuestion(req.user!.id, questionIdSchema.parse(req.params.questionId), req.body),
  ),
);
finalisationRouter.get('/me/loan', requireUser, async (req, res) =>
  res.json({ loan: await getLoan(req.user!.id), ...metadata() }),
);
finalisationRouter.put('/me/loan', requireUser, async (req, res) =>
  res.json({ loan: await updateLoan(req.user!.id, req.body), ...metadata() }),
);
finalisationRouter.post('/me/usage', requireUser, async (req, res) => {
  await recordUsage(req.body);
  res.status(202).json({ accepted: true });
});
for (const [name, handler] of Object.entries({
  users: userStatistics,
  onboarding: onboardingStatistics,
  usage: usageStatistics,
  devices: deviceStatistics,
  system: systemStatistics,
}))
  finalisationRouter.get('/admin/stats/' + name, async (req, res) =>
    res.json(await handler(req.query)),
  );
