import { z } from 'zod';
import specification from './section-states.json' with { type: 'json' };
import { serverErrorCodeSchema } from './error-catalog.js';
import { requestContext } from '../../lib/request-context.js';

const rules = z
  .array(
    z
      .object({
        operation: z.string(),
        section: z.string(),
        kind: z.enum(['self-trade', 'no-capital', 'user-required']),
        code: serverErrorCodeSchema,
        message: z.string(),
      })
      .strict(),
  )
  .parse(specification.rules);
const object = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

export function assertSectionStates(policies: Record<string, Record<string, unknown>>) {
  for (const rule of rules)
    if (!policies[rule.operation]?.[rule.section])
      throw new Error(
        'Obsolete aggregate applicability rule: ' + rule.operation + ' ' + rule.section,
      );
}

export function applySectionStates(operation: string, value: Record<string, unknown>) {
  const overrides = new Map<
    string,
    { status: 'unavailable'; error: { code: string; message: string } }
  >();
  let converted = value;
  for (const rule of rules.filter((row) => row.operation === operation)) {
    const section = object(value.sections) ? value.sections[rule.section] : undefined,
      observed =
        object(section) &&
        (section.status === 'ok' || section.status === 'stale') &&
        section.data != null,
      missing =
        object(section) &&
        !observed &&
        (section.status === 'ok' ||
          section.status === 'stale' ||
          (section.status === 'error' &&
            object(section.error) &&
            section.error.code === 'UPSTREAM_UNAVAILABLE'));
    const subject = requestContext.getStore()?.featureSubject;
    const matches =
      rule.kind === 'self-trade'
        ? value.iso2 === 'EE'
        : rule.kind === 'no-capital'
          ? object(value.profile) &&
            value.profile.available === true &&
            value.profile.capital === null &&
            missing
          : subject !== undefined && !subject.userId;
    if (!matches) continue;
    overrides.set(rule.section, {
      status: 'unavailable',
      error: { code: rule.code, message: rule.message },
    });
    if (rule.kind === 'user-required' && Array.isArray(converted.items))
      converted = {
        ...converted,
        items: converted.items.map((row) =>
          object(row) && row.id === rule.section ? { ...row, sample: null } : row,
        ),
      };
  }
  return { converted, overrides };
}
