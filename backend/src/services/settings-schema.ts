import { z } from 'zod';
import { AppError } from '../lib/errors.js';
import { logger } from '../logger.js';
import { settingSectionSchema, type SettingsCatalogue } from '../api/settings-schema-types.js';
import { cached } from './cache.js';
import { defaultPreferences } from './preferences.js';
import { settingsDefinitions } from './settings-definition.js';

const FRESH_MS = 5 * 60000;
const MAX_AGE_MS = 24 * 3600000;
const payloadSchema = z
  .object({
    version: z.literal(31),
    mode: z.enum(['real', 'mock']),
    builtAt: z.iso.datetime({ offset: true }),
    items: z.array(settingSectionSchema),
  })
  .strict();
type Snapshot = { data: z.infer<typeof payloadSchema>; updatedAt: string; stale: boolean };
const previous = new Map<'real' | 'mock', Snapshot>();
export function resetSettingsCatalogueMemory() {
  previous.clear();
}
export async function settingsCatalogue(): Promise<SettingsCatalogue> {
  const mode = 'real';
  const parse = (input: unknown) => {
    const data = payloadSchema.parse(input);
    const age = Date.now() - Date.parse(data.builtAt);
    if (data.mode !== mode || age < -60000 || age > MAX_AGE_MS)
      throw new Error('Settings catalogue origin or age is invalid.');
    return data;
  };
  let snapshot: Snapshot;
  try {
    snapshot = await cached(
      'settings-schema:v31:' + mode,
      FRESH_MS,
      parse,
      async () => ({
        version: 31,
        mode,
        builtAt: new Date().toISOString(),
        items: settingsDefinitions(await defaultPreferences()),
      }),
      { strictOrigin: true },
    );
    previous.set(mode, structuredClone(snapshot));
  } catch (error) {
    logger.warn({ err: error, mode, source: 'settings-schema' }, 'Settings catalogue read failed');
    const stored = previous.get(mode);
    if (!stored || !parseable(stored.data, parse))
      throw new AppError(503, 'UPSTREAM_UNAVAILABLE', 'Settings are temporarily unavailable.');
    snapshot = { ...stored, stale: true };
  }
  return {
    schemaVersion: 1,
    items: structuredClone(snapshot.data.items),
    nextCursor: null,
    updatedAt: snapshot.updatedAt,
    stale: snapshot.stale,
    source: {
      id: 'hommik:settings-schema',
      type: 'derived',
      observedAt: snapshot.updatedAt,
    },
  };
}
function parseable(value: unknown, parse: (value: unknown) => unknown) {
  try {
    parse(value);
    return true;
  } catch {
    return false;
  }
}
