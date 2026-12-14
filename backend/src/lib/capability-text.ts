import { z } from 'zod';
import input from '../api/capabilities-policy.json' with { type: 'json' };
import {
  capabilityRequirementsSchema,
  capabilityReasonCodeSchema,
} from '../api/capability-types.js';
import { uiTextSchema, type UiLocale } from './ui-locale.js';

export const capabilityPolicy = z
  .object({
    requirements: z.record(z.string(), capabilityRequirementsSchema.partial()),
    extras: z.array(
      z
        .object({
          id: z.string().min(1),
          name: uiTextSchema,
          requires: capabilityRequirementsSchema.partial(),
          implemented: z.boolean(),
        })
        .strict(),
    ),
    reasons: z.record(capabilityReasonCodeSchema, uiTextSchema),
  })
  .strict()
  .parse(input);

export function capabilityUiMessages(locale: UiLocale) {
  return {
    ...Object.fromEntries(
      Object.entries(capabilityPolicy.reasons).map(([code, text]) => [
        'capabilities.reason.' + code,
        text[locale],
      ]),
    ),
    ...Object.fromEntries(
      capabilityPolicy.extras.map((entry) => [
        'capabilities.feature.' + entry.id,
        entry.name[locale],
      ]),
    ),
  };
}
