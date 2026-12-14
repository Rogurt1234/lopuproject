import type { Prisma } from '@prisma/client';
import { db } from '../../db/client.js';
type Scalar = string | number | boolean | null;
export type AdminSnapshot = Record<string, Scalar | string[]>;
const fields = new Set([
  'id',
  'key',
  'active',
  'enabled',
  'role',
  'emailVerified',
  'disabledAt',
  'revision',
  'status',
  'errorCode',
  'operator',
  'package',
  'code',
  'valueExVat',
  'unit',
  'scopeType',
  'scopeId',
  'rolloutPercent',
  'mode',
  'priority',
  'expiresAt',
  'channel',
  'version',
  'rollout',
  'generation',
  'paired',
  'targetKind',
  'recipientCount',
  'kind',
  'name',
  'accepted',
  'queued',
  'supersedePrevious',
  'label',
  'public',
  'verified',
  'name_et',
  'name_en',
]);
const wrappers = new Set([
  'user',
  'flag',
  'source',
  'broadcast',
  'request',
  'release',
  'experiment',
  'curation',
  'model',
  'component',
  'network',
  'device',
]);
export function auditSummary(value: unknown): AdminSnapshot | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const result: AdminSnapshot = {};
  const collect = (input: object, prefix = '') => {
    for (const [key, value] of Object.entries(input)) {
      if (
        wrappers.has(key) &&
        value &&
        typeof value === 'object' &&
        !Array.isArray(value) &&
        !prefix
      )
        collect(value, key + '.');
      else if (
        fields.has(key) &&
        (value === null ||
          typeof value === 'string' ||
          typeof value === 'boolean' ||
          typeof value === 'number')
      )
        result[prefix + key] = typeof value === 'string' ? value.slice(0, 200) : value;
      else if (fields.has(key) && value instanceof Date) result[prefix + key] = value.toISOString();
    }
  };
  collect(value);
  return Object.keys(result).length ? result : null;
}
export async function adminTargetSnapshot(
  targetType: string | null,
  id: string | null,
  client: Prisma.TransactionClient = db,
): Promise<AdminSnapshot | null> {
  if (!id) return null;
  switch (targetType) {
    case 'users':
      return auditSummary(
        await client.user.findUnique({
          where: { id },
          select: { id: true, role: true, emailVerified: true, disabledAt: true },
        }),
      );
    case 'sources':
      return auditSummary(
        await client.newsSource.findUnique({ where: { id }, select: { id: true, active: true } }),
      );
    case 'feature-flags':
      return auditSummary(
        await client.featureFlag.findUnique({
          where: { id },
          select: {
            id: true,
            key: true,
            enabled: true,
            scopeType: true,
            scopeId: true,
            revision: true,
            rolloutPercent: true,
          },
        }),
      );
    case 'curated-stories':
      return auditSummary(
        await client.storyCuration.findUnique({
          where: { storyId: id },
          select: { mode: true, priority: true, expiresAt: true },
        }),
      );
    case 'broadcasts':
      return auditSummary(
        await client.adminBroadcast.findUnique({
          where: { id },
          select: {
            id: true,
            targetKind: true,
            recipientCount: true,
            cancelledAt: true,
            expiresAt: true,
          },
        }),
      );
    case 'devices':
      return auditSummary(
        await client.device.findUnique({
          where: { id },
          select: { id: true, generation: true, ownerId: true },
        }),
      );
    case 'experiments':
      return auditSummary(
        await client.experiment.findUnique({
          where: { id },
          select: { id: true, key: true, status: true, revision: true },
        }),
      );
    default:
      return null;
  }
}
