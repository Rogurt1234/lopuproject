import type { Request, Response } from 'express';
import { z } from 'zod';
import { db } from '../db/client.js';
import { databaseWrite } from '../db/write.js';
import { AppError } from '../lib/errors.js';
import { steps, statusSchema, stepSchema } from '../api/preferences-types.js';
import { getPreferences, normalizePreferences, updatePreferences } from './preferences.js';

const progressSchema = z.object({ completed: z.array(stepSchema), skipped: z.array(stepSchema) });
const terminal = (status: string) => status === 'completed' || status === 'skipped';
export async function onboardingSubject(req: Request, _res: Response) {
  if (!req.user) throw new AppError(401, 'AUTH_REQUIRED', 'Please sign in.');
  const user = await db.user.findUniqueOrThrow({ where: { id: req.user.id } });
  return {
    userId: user.id,
    status: statusSchema.parse(user.onboardingStatus),
    progress: user.onboardingProgress,
    preferences: await getPreferences(user.id),
  };
}
type Subject = Awaited<ReturnType<typeof onboardingSubject>>;
function progress(subject: Subject) {
  const old = progressSchema.safeParse(subject.progress);
  const completed = old.success ? old.data.completed : [],
    skipped = old.success ? old.data.skipped : [];
  const conditions = {
    energy:
      subject.preferences.features.enabled.includes('electricity') &&
      subject.preferences.energy.paysForElectricity,
    markets: subject.preferences.features.enabled.includes('markets'),
    map: subject.preferences.features.enabled.includes('map'),
    transport: subject.preferences.features.enabled.includes('transport'),
  };
  return {
    completed: [...new Set(completed)],
    skipped: steps.filter(
      (s) =>
        (!(s in conditions) && skipped.includes(s)) ||
        (s in conditions && !conditions[s as keyof typeof conditions]),
    ),
  };
}
export async function onboardingState(subject: Subject, req: Request, consumePrompt = false) {
  const p = progress(subject);
  let shouldPrompt = false;
  if (!terminal(subject.status) && consumePrompt && req.sessionId) {
    const claim = await databaseWrite(() =>
      db.session.updateMany({
        where: { id: req.sessionId, onboardingEligible: true },
        data: { onboardingEligible: false },
      }),
    );
    shouldPrompt = claim.count === 1;
  }
  return {
    status: subject.status,
    currentStep: terminal(subject.status)
      ? null
      : (steps.find((s) => !p.completed.includes(s) && !p.skipped.includes(s)) ?? null),
    completedSteps: p.completed,
    skippedSteps: p.skipped,
    shouldPrompt,
  };
}
export async function saveOnboarding(
  subject: Subject,
  req: Request,
  step?: (typeof steps)[number],
  data?: Record<string, unknown>,
  finish?: 'completed' | 'skipped',
) {
  subject.preferences = step
    ? await normalizePreferences(subject.preferences, { [step]: data ?? {} })
    : subject.preferences;
  const p = progress(subject);
  if (step && !p.completed.includes(step)) p.completed.push(step);
  let status: z.infer<typeof statusSchema> = terminal(subject.status)
    ? subject.status
    : (finish ?? 'in_progress');
  if (step) subject.preferences = await updatePreferences(subject.userId, { [step]: data ?? {} });
  await databaseWrite(() =>
    db.$transaction(async (tx) => {
      const current = await tx.user.update({
        where: { id: subject.userId },
        data: { id: subject.userId },
      });
      const wasTerminal = terminal(current.onboardingStatus),
        prior = progressSchema.safeParse(current.onboardingProgress);
      if (prior.success) p.completed = [...new Set([...prior.data.completed, ...p.completed])];
      if (wasTerminal) status = statusSchema.parse(current.onboardingStatus);
      await tx.user.update({
        where: { id: subject.userId },
        data: {
          onboardingStatus: status,
          onboardingProgress: p,
          ...(status === 'completed' && !wasTerminal ? { onboardingCompletedAt: new Date() } : {}),
          ...(status === 'skipped' && !wasTerminal ? { onboardingSkippedAt: new Date() } : {}),
        },
      });
      if (finish && !wasTerminal)
        await tx.questionnaire.upsert({
          where: { userId: subject.userId },
          create: { userId: subject.userId, startedAt: new Date(), completedAt: new Date() },
          update: { completedAt: new Date() },
        });
    }),
  );
  subject.status = status;
  if (!step) subject.preferences = await getPreferences(subject.userId);
  subject.progress = p;
  const state = await onboardingState(subject, req);
  return { preferences: subject.preferences, onboarding: state, nextStep: state.currentStep };
}
