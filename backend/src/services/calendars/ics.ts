import { Worker } from 'node:worker_threads';
import { z } from 'zod';
import sanitizeHtml from 'sanitize-html';
import { AppError } from '../../lib/errors.js';
import { calendarSourceEventSchema } from '../../api/calendar-types.js';
const result = z.object({
  ok: z.literal(true),
  events: z.array(calendarSourceEventSchema).max(1000),
  truncated: z.boolean(),
});
let active = 0;
const queue: (() => void)[] = [];
async function slot() {
  if (active >= 2) {
    if (queue.length >= 8)
      throw new AppError(503, 'CALENDAR_BUSY', 'Calendar parser is busy; retry shortly.');
    await new Promise<void>((resolve) => queue.push(resolve));
  } else active++;
  return () => {
    const next = queue.shift();
    if (next) next();
    else active--;
  };
}
export const calendarText = (value: string | null, max = 2000) =>
  value === null
    ? null
    : sanitizeHtml(value, { allowedTags: [], allowedAttributes: {} }).trim().slice(0, max);
export function calendarUrl(value: string | null) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}
export async function parseIcs(text: string, from: Date, to: Date, timezone: string) {
  if (Buffer.byteLength(text) > 5000000)
    throw new AppError(502, 'CALENDAR_TOO_LARGE', 'Calendar exceeds the input limit.');
  const release = await slot();
  try {
    return await new Promise<z.infer<typeof result>>((resolve, reject) => {
      const worker = new Worker(new URL('./ics-worker.mjs', import.meta.url), {
        workerData: { text, from: +from, to: +to, timezone },
        resourceLimits: {
          maxOldGenerationSizeMb: 48,
          maxYoungGenerationSizeMb: 16,
          stackSizeMb: 2,
        },
      });
      let done = false;
      const finish = (error?: Error, value?: z.infer<typeof result>) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        void worker.terminate().catch(() => undefined);
        if (error) reject(error);
        else resolve(value!);
      };
      const timer = setTimeout(
        () =>
          finish(
            new AppError(
              502,
              'CALENDAR_TOO_COMPLEX',
              'Calendar parsing exceeded its resource limit.',
            ),
          ),
        2000,
      );
      worker.once('message', (message: unknown) => {
        const parsed = result.safeParse(message);
        if (parsed.success)
          finish(undefined, {
            ...parsed.data,
            events: parsed.data.events.map((e) => ({
              ...e,
              title: calendarText(e.title, 200) ?? '',
              description: calendarText(e.description),
              location: calendarText(e.location, 200),
              url: calendarUrl(e.url),
            })),
          });
        else {
          const error = z.object({ code: z.string() }).safeParse(message),
            code =
              error.success &&
              ['CALENDAR_TOO_COMPLEX', 'CALENDAR_TIMEZONE_UNSUPPORTED'].includes(error.data.code)
                ? error.data.code
                : 'CALENDAR_SOURCE_INVALID';
          finish(new AppError(502, code, 'The calendar feed could not be interpreted safely.'));
        }
      });
      worker.once('error', () =>
        finish(
          new AppError(502, 'CALENDAR_TOO_COMPLEX', 'Calendar worker exceeded its resource limit.'),
        ),
      );
      worker.once('exit', () => {
        if (!done)
          finish(
            new AppError(
              502,
              'CALENDAR_SOURCE_INVALID',
              'Calendar worker stopped without a result.',
            ),
          );
      });
    });
  } finally {
    release();
  }
}
