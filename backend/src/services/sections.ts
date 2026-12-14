import { AppError } from '../lib/errors.js';
import { within } from '../lib/deadline.js';
import { logger } from '../logger.js';
import { sectionSchema, type Section } from '../api/availability.js';
import { uiErrorText, type Language } from '../lib/localization.js';
export function snapshotSection(value: unknown, stale = false, language: Language = 'en'): Section {
  if (value === null || value === undefined)
    return {
      status: 'error',
      error: {
        code: 'UPSTREAM_UNAVAILABLE',
        message: uiErrorText(
          'UPSTREAM_UNAVAILABLE',
          'No observation is available for this section.',
          language,
        ),
      },
    };
  try {
    return sectionSchema.parse({
      status: stale ? 'stale' : 'ok',
      data: JSON.parse(JSON.stringify(value)),
    });
  } catch {
    return {
      status: 'error',
      error: { code: 'UPSTREAM_UNAVAILABLE', message: 'Invalid observation for this section.' },
    };
  }
}
export async function settleSections<K extends string>(
  loaders: Record<K, () => Promise<unknown>>,
  timeoutMs = 2500,
): Promise<Record<K, Section>> {
  const keys = Object.keys(loaders) as K[];
  const results = await Promise.allSettled(
    keys.map((key) =>
      within(Promise.resolve().then(loaders[key]), timeoutMs).then((value) => {
        const data: unknown = JSON.parse(JSON.stringify(value ?? null));
        const stale = Boolean(data && typeof data === 'object' && 'stale' in data && data.stale);
        return sectionSchema.parse({ status: stale ? 'stale' : 'ok', data });
      }),
    ),
  );
  return Object.fromEntries(
    results.map((result, index) => {
      let section: Section;
      if (result.status === 'fulfilled') {
        section = result.value;
      } else {
        logger.warn({ err: result.reason, section: keys[index] }, 'Aggregate section unavailable');
        section = {
          status: 'error',
          error: {
            code: result.reason instanceof AppError ? result.reason.code : 'UPSTREAM_UNAVAILABLE',
            message:
              result.reason instanceof AppError
                ? result.reason.message
                : 'Section temporarily unavailable.',
          },
        };
      }
      return [keys[index], section];
    }),
  ) as Record<K, Section>;
}
