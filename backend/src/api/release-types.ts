import { z } from 'zod';
import { valid } from 'semver';
import { strict as o, timestamp as t } from './v4-types.js';
import { adminMeta, resourceId } from './admin-types.js';
export const releaseVersion = z
  .string()
  .max(80)
  .refine((v) => valid(v) === v, 'Use a canonical semantic version.');
export const releaseChannel = z.enum(['stable', 'beta']);
const line = z.string().trim().min(1).max(500),
  title = z.string().trim().min(1).max(160);
export const releaseInput = o({
  version: releaseVersion,
  channel: releaseChannel,
  title: o({ et: title, en: title }),
  notes: o({
    et: z.array(line).min(1).max(10),
    en: z.array(line).min(1).max(10),
  }).refine((n) => n.et.length === n.en.length),
  publishedAt: t,
});
export const releaseNote = releaseInput.extend({ id: resourceId });
export const releaseQuery = o({
  since: t.optional(),
  version: releaseVersion.optional(),
  channel: releaseChannel.default('stable'),
  cursor: resourceId.optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
export const releaseList = o({
  releases: z.array(releaseNote),
  nextCursor: resourceId.nullable(),
  ...adminMeta,
});
export const deviceReleaseQuery = o({
  version: releaseVersion,
  channel: releaseChannel.default('stable'),
});
export const releaseSeenInput = o({ version: releaseVersion, channel: releaseChannel });
export const deviceReleaseNotes = o({
  releases: z.array(releaseNote),
  version: releaseVersion,
  channel: releaseChannel,
  generation: z.number().int().nonnegative(),
  available: z.boolean(),
  reason: z.enum(['FEATURE_DISABLED', 'FLAGS_UNAVAILABLE']).nullable(),
  ...adminMeta,
});
export const releaseCreated = o({ release: releaseNote, ...adminMeta });
