import { z } from 'zod';
import { strict as o, timestamp as t } from './v4-types.js';

const count = z.number().int().nonnegative();
export const finalisationMeta = { updatedAt: t, stale: z.boolean() };
export const twoLanguageText = o({ et: z.string(), en: z.string() });
export const loanSettingsSchema = o({
  enabled: z.boolean(),
  tenorMonths: z.union([z.literal(3), z.literal(6), z.literal(12)]),
  marginPct: z.number().min(0).max(20),
  balanceEur: z.number().min(0).max(10000000),
  remainingMonths: z.number().int().min(1).max(600),
  previousRatePct: z.number().min(-5).max(30).nullable(),
  nextResetDate: z.iso.date().nullable(),
});
export type LoanSettings = z.infer<typeof loanSettingsSchema>;
export const defaultLoan: LoanSettings = {
  enabled: false,
  tenorMonths: 6,
  marginPct: 1.5,
  balanceEur: 0,
  remainingMonths: 240,
  previousRatePct: null,
  nextResetDate: null,
};
export const questionIds = [
  'name',
  'city',
  'nearby-stops',
  'interests',
  'news-balance',
  'electricity',
  'network-operator',
  'network-package',
  'energy-contract',
  'fixed-price',
  'consumption',
  'stocks',
  'markets',
  'watchlist',
  'loan',
  'transport',
  'favourite-stops',
  'screen',
  'orientation',
] as const;
export const questionIdSchema = z.enum(questionIds);
export type QuestionId = z.infer<typeof questionIdSchema>;
export const questionValueSchema = z.union([
  z.string().max(200),
  z.number().finite(),
  z.boolean(),
  z.array(z.string().max(100)).max(100),
  loanSettingsSchema,
  z.null(),
]);
export type QuestionValue = z.infer<typeof questionValueSchema>;
export const answerInputSchema = o({
  answer: questionValueSchema,
  skipped: z.boolean().default(false),
  revision: count,
});
export const questionSchema = o({
  id: questionIdSchema,
  title: twoLanguageText,
  help: twoLanguageText.nullable(),
  kind: z.enum(['text', 'number', 'boolean', 'choice', 'multi', 'loan']),
  options: z.array(
    o({ value: z.union([z.string(), z.number(), z.boolean()]), label: twoLanguageText }),
  ),
  defaultAnswer: questionValueSchema,
  optional: z.boolean(),
  visible: z.boolean(),
});
export const answersSchema = z.partialRecord(
  questionIdSchema,
  o({ answer: questionValueSchema, skipped: z.boolean(), answeredAt: t }),
);
export const questionnaireSchema = o({
  revision: count,
  status: z.enum(['pending', 'in_progress', 'completed', 'skipped']),
  currentQuestionId: questionIdSchema.nullable(),
  questions: z.array(questionSchema),
  answers: answersSchema,
  startedAt: t.nullable(),
  completedAt: t.nullable(),
  ...finalisationMeta,
});
export const adminModeSchema = o({ adminModeEnabled: z.boolean(), ...finalisationMeta });
export const addressInputSchema = o({
  address: z.string().trim().min(4).max(200),
  storeAddress: z.boolean().default(false),
  revision: count,
});
export const addressResponseSchema = o({
  stops: z
    .array(
      o({
        id: z.string(),
        name: z.string(),
        lat: z.number().min(-90).max(90),
        lon: z.number().min(-180).max(180),
        distanceMeters: count,
        walkingMinutes: count,
      }),
    )
    .max(5),
  storedAddress: z.string().nullable(),
  addressStorageConsent: z.boolean(),
  questionnaire: questionnaireSchema,
  attribution: z.literal('Maa- ja Ruumiamet, In-AKS'),
  ...finalisationMeta,
});
export const adminModeInputSchema = o({ adminModeEnabled: z.boolean() });
export const loanResponseSchema = o({ loan: loanSettingsSchema, ...finalisationMeta });
export const introQuerySchema = o({ lang: z.enum(['et', 'en']).optional() });
export const introSchema = o({
  productName: z.literal('Hommik'),
  language: z.enum(['et', 'en']),
  features: z.tuple([z.string(), z.string(), z.string()]),
});
export const usageModuleSchema = z.enum([
  'news',
  'weather',
  'electricity',
  'markets',
  'currency',
  'map',
  'signals',
  'transport',
  'calendar',
  'settings',
  'search',
]);
export const usageKindSchema = z.enum(['open', 'expand', 'detail', 'search-empty']);
export const usageInputSchema = o({
  kind: usageKindSchema,
  module: usageModuleSchema,
  count: z.number().int().min(1).max(100).default(1),
});
export const statisticsQuerySchema = o({
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
});
export const userStatisticsSchema = o({
  total: count,
  verified: count,
  unverified: count,
  registrations: z.array(o({ date: z.iso.date(), count })),
  active: o({
    dau: count,
    wau: count,
    mau: count,
    method: z.literal('hyperloglog'),
    relativeError: z.literal(0.0325),
  }),
  retention: z.array(
    o({
      signupWeek: z.iso.date(),
      registered: count,
      weeks: z.array(o({ week: count, active: count, rate: z.number().min(0).max(1) })),
    }),
  ),
  ...finalisationMeta,
});
export const onboardingStatisticsSchema = o({
  started: count,
  completed: count,
  skipped: count,
  averageCompletionSeconds: z.number().nonnegative().nullable(),
  questions: z.array(o({ id: questionIdSchema, answered: count, skipped: count, dropoffs: count })),
  ...finalisationMeta,
});
export const usageStatisticsSchema = o({
  items: z.array(o({ day: z.iso.date(), kind: usageKindSchema, module: usageModuleSchema, count })),
  ...finalisationMeta,
});
export const deviceStatisticsSchema = o({
  total: count,
  online: count,
  offline: count,
  versions: z.array(o({ appVersion: z.string(), agentVersion: z.string(), count })),
  errors: count,
  ...finalisationMeta,
});
export const systemStatisticsSchema = o({
  endpoints: z.array(
    o({
      endpoint: z.string(),
      method: z.string(),
      requests: count,
      errors: count,
      errorRate: z.number().min(0).max(1),
      p50Ms: z.number().nonnegative(),
      p95Ms: z.number().nonnegative(),
    }),
  ),
  sources: z.array(
    o({
      id: z.string(),
      available: z.boolean(),
      lastSuccessAt: t.nullable(),
      lastError: z.string().nullable(),
    }),
  ),
  jobFailures: z.array(o({ name: z.string(), count })),
  window: z.literal('since-process-start'),
  ...finalisationMeta,
});
