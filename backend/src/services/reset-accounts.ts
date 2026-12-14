import { Prisma } from '@prisma/client';
import { db } from '../db/client.js';
import { defaultDisplaySettings } from '../api/device-types.js';

const models = Prisma.dmmf.datamodel.models;
const retained = new Set(['Device', 'FeatureFlag', 'StreamMessage']);
const personal = new Set([
  'User',
  'Organization',
  'PairingCode',
  'DevicePlan',
  'DeviceAction',
  'DeviceEngagement',
  'DeviceShown',
  'ShortLink',
  'DeviceLogConsent',
  'DeviceLogRequest',
  'ReleaseAcknowledgement',
  'ClientError',
  'FeedbackReport',
  'NewsRanking',
  'AnalyticsBatch',
  'AnalyticsCounter',
  'ExperimentLedger',
  'ExperimentCounter',
  'DailyActivitySketch',
  'AdminAudit',
  'AdminJobRequest',
  'AdminBroadcast',
  'StoryCuration',
]);
// Discover owned descendants from the actual schema so new cascade-owned tables
// cannot silently be omitted. Device registrations and global flags survive.
for (const model of models)
  if (
    !retained.has(model.name) &&
    model.fields.some(
      (f) => f.kind === 'object' && f.type === 'User' && f.relationFromFields?.length,
    )
  )
    personal.add(model.name);
let changed = true;
while (changed) {
  changed = false;
  for (const model of models)
    if (
      !retained.has(model.name) &&
      !personal.has(model.name) &&
      model.fields.some(
        (f) =>
          f.kind === 'object' &&
          personal.has(f.type) &&
          f.relationFromFields?.length &&
          f.relationOnDelete === 'Cascade',
      )
    ) {
      personal.add(model.name);
      changed = true;
    }
}
const ordered: string[] = [],
  visiting = new Set<string>();
function visit(name: string) {
  if (visiting.has(name)) return;
  visiting.add(name);
  for (const model of models)
    if (
      personal.has(model.name) &&
      model.fields.some(
        (f) => f.kind === 'object' && f.type === name && f.relationFromFields?.length,
      )
    )
      visit(model.name);
  ordered.push(name);
}
for (const name of personal) if (models.some((m) => m.name === name)) visit(name);
// Identifiers below come exclusively from generated Prisma metadata, never input.
const table = (name: string) => {
  const model = models.find((m) => m.name === name);
  if (!model || !/^[A-Za-z][A-Za-z0-9_]*$/.test(model.dbName ?? name))
    throw new Error('Unrecognised reset table');
  return '"' + (model.dbName ?? name) + '"';
};
const privateFlagWhere: Prisma.FeatureFlagWhereInput = {
  OR: [
    { createdById: { not: null } },
    { scopeType: { in: ['user', 'device', 'household', 'organization'] } },
  ],
};
const privateStreamWhere: Prisma.StreamMessageWhereInput = {
  OR: [{ recipientUserId: { not: null } }, { recipientDeviceId: { not: null } }],
};
const privateCachePrefixes = [
  'user:',
  'preferences:',
  'screen:',
  'daily:',
  'onboarding:',
  'device:',
  'digest:',
  'home:',
  'calendar:',
  'portfolio:',
  'loan:',
  'parcel:',
  'forecast-notice:',
];
const privateCacheWhere: Prisma.ApiCacheWhereInput = {
  OR: privateCachePrefixes.map((prefix) => ({ key: { startsWith: prefix } })),
};
async function counts(tx: Prisma.TransactionClient) {
  const rows: { table: string; deleteCount: number }[] = [];
  for (const name of ordered) {
    const result = await tx.$queryRawUnsafe<{ count: bigint | number }[]>(
      'SELECT COUNT(*) AS count FROM ' + table(name),
    );
    rows.push({ table: name, deleteCount: Number(result[0]!.count) });
  }
  rows.push(
    {
      table: 'FeatureFlag (personal scope/author)',
      deleteCount: await tx.featureFlag.count({ where: privateFlagWhere }),
    },
    {
      table: 'StreamMessage (private)',
      deleteCount: await tx.streamMessage.count({ where: privateStreamWhere }),
    },
    {
      table: 'ApiCache (private prefixes)',
      deleteCount: await tx.apiCache.count({ where: privateCacheWhere }),
    },
  );
  return rows;
}
export async function accountResetPlan() {
  return db.$transaction(counts, { timeout: 60000 });
}
export async function resetAllAccounts() {
  return db.$transaction(
    async (tx) => {
      const before = await counts(tx);
      await tx.featureFlag.deleteMany({ where: privateFlagWhere });
      await tx.streamMessage.deleteMany({ where: privateStreamWhere });
      await tx.apiCache.deleteMany({ where: privateCacheWhere });
      // Generations invalidate old private feed plans, stream replays and pairings.
      await tx.device.updateMany({
        data: {
          ownerId: null,
          generation: { increment: 1 },
          name: 'Hommik',
          room: null,
          settings: defaultDisplaySettings() as Prisma.InputJsonValue,
          health: Prisma.DbNull,
          lastSeenAt: null,
        },
      });
      for (const name of ordered) await tx.$executeRawUnsafe('DELETE FROM ' + table(name));
      const after = await counts(tx);
      if (after.some((row) => row.deleteCount !== 0))
        throw new Error('Account reset did not complete');
      return {
        before,
        after,
        devices: await tx.device.count(),
        sharedArticles: await tx.article.count(),
      };
    },
    { timeout: 60000 },
  );
}
