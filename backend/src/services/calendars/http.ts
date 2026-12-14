import { setTimeout as delay } from 'node:timers/promises';
import { publicFetch } from '../../lib/public-url.js';
import { AppError } from '../../lib/errors.js';
import { z } from 'zod';
export function calendarProviderData<T>(schema: z.ZodType<T>, input: unknown): T {
  const parsed = schema.safeParse(input);
  if (!parsed.success)
    throw new AppError(
      502,
      'CALENDAR_SOURCE_INVALID',
      'Calendar provider returned an invalid response.',
    );
  return parsed.data;
}
export async function readCalendarJson(response: Response): Promise<unknown> {
  try {
    return (await response.json()) as unknown;
  } catch {
    throw new AppError(502, 'CALENDAR_SOURCE_INVALID', 'Calendar provider returned invalid JSON.');
  }
}
export async function calendarHttp(
  url: string,
  init: {
    method?: string;
    headers?: Record<string, string>;
    body?: string;
    allowStatus?: number[];
  } = {},
) {
  const { allowStatus, ...options } = init;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await publicFetch(url, { ...options, timeoutMs: 8000, maxBytes: 1000000 });
      if (!response.ok && response.status !== 409 && !allowStatus?.includes(response.status))
        throw new AppError(
          502,
          [400, 401, 403].includes(response.status)
            ? 'CALENDAR_AUTH_REQUIRED'
            : 'CALENDAR_PROVIDER_UNAVAILABLE',
          'Calendar provider request failed.',
        );
      return response;
    } catch (error) {
      if (error instanceof AppError && error.code === 'CALENDAR_AUTH_REQUIRED') throw error;
      if (attempt)
        throw new AppError(
          502,
          'CALENDAR_PROVIDER_UNAVAILABLE',
          'Calendar provider is unavailable.',
        );
      await delay(200);
    }
  }
  throw new AppError(502, 'CALENDAR_PROVIDER_UNAVAILABLE', 'Calendar provider is unavailable.');
}
export const calendarJson = async (url: string, init: Parameters<typeof calendarHttp>[1] = {}) =>
  readCalendarJson(await calendarHttp(url, init));
