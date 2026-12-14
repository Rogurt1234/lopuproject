import type { Digest, Prisma } from '@prisma/client';
import { db } from '../db/client.js';
import { additionalExportSchema, exportExclusions, type ExportKind } from '../api/privacy-types.js';
import { digestContentSchema } from '../api/schemas.js';
import { marketSafeDigest } from './market-policy.js';
import { upgradeDigestArticles } from './digest.js';
import { digestText } from './digest-presentation.js';
import { getPreferences } from './preferences.js';
import { integrationDto, homeActionDto } from './home-connections.js';
import { connectionDto } from './calendars/manage.js';
import { parcelDto } from './households/parcels.js';
import { inviteDto } from './households/dto.js';
import { auditDto } from './admin/audit.js';
import { flagDto } from './admin/flags-store.js';
import { broadcastDto } from './admin/broadcasts.js';
import { curationDto } from './admin/curation.js';
import { feedbackDto } from './admin/feedback.js';
import { consentDto, logRequestDto } from './admin/diagnostics.js';
import { logRecordSchema } from '../api/admin-types.js';
import { jobRequestDto } from './admin/job-requests.js';
import { z } from 'zod';
import { classifierExampleCore } from './feedback/examples.js';
import { emailDeliveryDto, emailSuppressionDto } from './email/report.js';
import { emailOrigin } from './email/policy.js';
import { pushOrigin } from './push/configuration.js';
import { pushCategoriesSchema } from '../api/push-types.js';
import { pushSubscriptionDto } from './push/subscriptions.js';
import { pushDeliveryDto } from './push/dto.js';
import { releaseOrigin } from './releases.js';
import { config } from '../config.js';
import { openIntegrationBytes } from './integration-crypto.js';
import { serializeImage } from './image-assets.js';
import { clientErrorDto, clientErrorOrigin } from './client-errors.js';

const record = (kind: ExportKind, items: unknown[]) => ({ kind, items });
async function digestRecord(row: Digest, timezone: string) {
  const raw = await upgradeDigestArticles(marketSafeDigest(row.content, row.marketPolicy));
  const current = digestContentSchema.safeParse(raw);
  let content: unknown;
  if (current.success) {
    current.data.agenda = null;
    current.data.text = digestText(current.data, row.date, timezone);
    content = current.data;
  } else if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    const { agenda: _agenda, text: _text, ...publicContent } = raw;
    content = publicContent;
  } else content = raw;
  return {
    id: row.id,
    date: row.date,
    createdAt: row.createdAt,
    emailedAt: row.emailedAt,
    content,
  };
}
async function exportFeatureFlags(userId: string) {
  const devices = await db.device.findMany({ where: { ownerId: userId }, select: { id: true } });
  const rows = await db.featureFlag.findMany({
    where: {
      OR: [
        { createdById: userId },
        { scopeType: 'user', scopeId: userId },
        { scopeType: 'device', scopeId: { in: devices.map((row) => row.id) } },
      ],
    },
  });
  return record('featureFlags', rows.map(flagDto));
}
async function exportReleaseAcknowledgements(userId: string) {
  const devices = await db.device.findMany({
    where: { ownerId: userId },
    select: { id: true, generation: true },
  });
  const rows = devices.length
    ? await db.releaseAcknowledgement.findMany({
        where: {
          release: { origin: releaseOrigin() },
          OR: devices.map((device) => ({ deviceId: device.id, generation: device.generation })),
        },
        select: { releaseId: true, deviceId: true, generation: true, seenAt: true },
      })
    : [];
  return record('releaseAcknowledgements', rows);
}
/** Portable, owner-scoped records. Explicit DTO projections keep credentials out of exports. */
export async function additionalAccountData(userId: string) {
  const owner = { userId },
    rule = { rule: { userId } },
    calendar = { connection: { userId } };
  const preferences = await getPreferences(userId);
  const records = await Promise.all([
    db.questionnaire
      .findUnique({
        where: { userId },
        select: { revision: true, answers: true, startedAt: true, completedAt: true },
      })
      .then((row) => record('questionnaire', row ? [row] : [])),
    db.loanSettings
      .findUnique({ where: { userId }, select: { value: true } })
      .then((row) => record('loanSettings', row ? [row.value] : [])),
    db.user
      .findMany({
        where: { id: userId },
        select: {
          id: true,
          email: true,
          displayName: true,
          createdAt: true,
          role: true,
          emailVerified: true,
          disabledAt: true,
          onboardingStatus: true,
          onboardingProgress: true,
          onboardingCompletedAt: true,
          onboardingSkippedAt: true,
        },
      })
      .then((rows) => record('account', rows)),
    db.session
      .findMany({ where: owner, select: { createdAt: true, expiresAt: true } })
      .then((rows) => record('sessions', rows)),
    db.accountToken
      .findMany({ where: owner, select: { kind: true, createdAt: true, expiresAt: true } })
      .then((rows) => record('securityTokens', rows)),
    db.newsFilter.findMany({ where: owner }).then((rows) => record('newsFilters', rows)),
    db.newsRanking.findMany({ where: owner }).then((rows) => record('newsRankings', rows)),
    db.interestWeight.findMany({ where: owner }).then((rows) => record('interests', rows)),
    db.favoriteStop.findMany({ where: owner }).then((rows) => record('favoriteStops', rows)),
    db.priceAlert.findMany({ where: owner }).then((rows) => record('priceAlerts', rows)),
    db.savedArticle.findMany({ where: owner }).then((rows) => record('articleSaves', rows)),
    db.alertRule.findMany({ where: owner }).then((rows) => record('alertRules', rows)),
    db.alertRuleMatch.findMany({ where: rule }).then((rows) => record('alertMatches', rows)),
    db.notificationDelivery
      .findMany({ where: { notification: owner } })
      .then((rows) => record('notificationDeliveries', rows)),
    db.pushSubscription
      .findMany({ where: { ...owner, origin: pushOrigin() } })
      .then((rows) => record('pushSubscriptions', rows.map(pushSubscriptionDto))),
    db.digest
      .findMany({ where: owner })
      .then(async (rows) =>
        record(
          'digests',
          await Promise.all(rows.map((row) => digestRecord(row, preferences.location.timezone))),
        ),
      ),
    db.device
      .findMany({
        where: { ownerId: userId },
        select: {
          id: true,
          generation: true,
          lastSeenAt: true,
          health: true,
          events: true,
          shown: true,
          actions: true,
          links: true,
          plans: { select: { id: true, generation: true, cacheKey: true, expiresAt: true } },
        },
      })
      .then((rows) => record('deviceActivity', rows)),
    db.homeIntegration.findMany({ where: owner, include: { entities: true } }).then((rows) =>
      record(
        'integrations',
        rows.map((row) => ({ connection: integrationDto(row), entities: row.entities })),
      ),
    ),
    db.homeAction
      .findMany({ where: owner })
      .then((rows) => record('homeActions', rows.map(homeActionDto))),
    db.automationRule.findMany({ where: owner }).then((rows) => record('automationRules', rows)),
    db.automationPlan.findMany({ where: rule }).then((rows) => record('automationPlans', rows)),
    db.automationAction.findMany({ where: rule }).then((rows) => record('automationActions', rows)),
    db.automationEnergyDay
      .findMany({ where: rule })
      .then((rows) => record('automationEnergy', rows)),
    db.automationRuntimeDay
      .findMany({ where: rule })
      .then((rows) => record('automationRuntime', rows)),
    db.calendarConnection
      .findMany({ where: owner })
      .then(async (rows) =>
        record('calendarConnections', await Promise.all(rows.map(connectionDto))),
      ),
    db.calendarSnapshot
      .findMany({ where: calendar })
      .then((rows) => record('calendarSnapshots', rows)),
    db.calendarMutation
      .findMany({
        where: calendar,
        select: { connectionId: true, requestId: true, result: true, createdAt: true },
      })
      .then((rows) => record('calendarMutations', rows)),
    db.calendarOAuthState
      .findMany({ where: owner, select: { provider: true, expiresAt: true } })
      .then((rows) => record('calendarAuthorizations', rows)),
    db.parcelBookmark
      .findMany({ where: owner })
      .then((rows) => record('parcelBookmarks', rows.map(parcelDto))),
    db.householdMember
      .findMany({ where: owner })
      .then((rows) => record('householdMemberships', rows)),
    db.household
      .findMany({ where: { ownerId: userId } })
      .then((rows) => record('households', rows)),
    db.householdInvite.findMany({ where: { inviterId: userId } }).then((rows) =>
      record(
        'householdInvitations',
        rows.map((row) => ({ householdId: row.householdId, ...inviteDto(row) })),
      ),
    ),
    db.householdDevice.findMany({ where: owner }).then((rows) => record('householdDevices', rows)),
    db.sharedList
      .findMany({ where: { authorId: userId } })
      .then((rows) => record('sharedLists', rows)),
    db.sharedItem
      .findMany({ where: { authorId: userId } })
      .then((rows) => record('sharedItems', rows)),
    db.householdNote
      .findMany({ where: { authorId: userId } })
      .then((rows) => record('householdNotes', rows)),
    db.householdReminder
      .findMany({ where: { authorId: userId } })
      .then((rows) => record('householdReminders', rows)),
    db.householdNotice
      .findMany({ where: { reminder: { authorId: userId } } })
      .then((rows) => record('householdNotices', rows)),
    db.forecastSettings.findMany({ where: owner }).then((rows) => record('forecastSettings', rows)),
    db.forecastNoticeState
      .findMany({ where: owner })
      .then((rows) => record('forecastNotices', rows)),
    db.streamMessage
      .findMany({ where: { recipientUserId: userId }, select: { type: true, createdAt: true } })
      .then((rows) => record('privateStreamHistory', rows)),
    db.adminAudit
      .findMany({ where: { actorId: userId } })
      .then((rows) => record('adminActions', rows.map(auditDto))),
    exportFeatureFlags(userId),
    db.adminBroadcast
      .findMany({ where: { authorId: userId } })
      .then((rows) => record('broadcasts', rows.map(broadcastDto))),
    db.storyCuration
      .findMany({ where: { actorId: userId } })
      .then((rows) => record('storyCurations', rows.map(curationDto))),
    db.feedbackReport
      .findMany({ where: { reporterUserId: userId } })
      .then((rows) => record('feedback', rows.map(feedbackDto))),
    db.deviceLogConsent
      .findMany({
        where: { ownerId: userId, device: { ownerId: userId } },
        include: { device: { select: { generation: true } } },
      })
      .then((rows) =>
        record(
          'diagnosticConsents',
          rows.filter((row) => row.generation === row.device.generation).map(consentDto),
        ),
      ),
    db.deviceLogRequest
      .findMany({
        where: { consent: { ownerId: userId }, device: { ownerId: userId } },
        include: { consent: true, device: { select: { generation: true } } },
      })
      .then((rows) =>
        record(
          'diagnosticRequests',
          rows
            .filter((row) => row.generation === row.device.generation)
            .map((row) => ({
              ...logRequestDto(row, row.consent),
              records:
                !row.consent.revokedAt && +row.consent.expiresAt > Date.now()
                  ? z.array(logRecordSchema).parse(row.records)
                  : [],
            })),
        ),
      ),
    db.adminJobRequest
      .findMany({ where: { requestedById: userId } })
      .then((rows) => record('adminJobRequests', rows.map(jobRequestDto))),
    db.organizationMember
      .findMany({ where: { userId }, include: { organization: { select: { name: true } } } })
      .then((rows) =>
        record(
          'organizationMemberships',
          rows.map((row) => ({
            organizationId: row.organizationId,
            name: row.organization.name,
            role: z.enum(['owner', 'admin', 'editor']).parse(row.role),
            active: row.active,
            verifiedAt: row.verifiedAt,
            createdAt: row.createdAt,
          })),
        ),
      ),
    db.organizationDevice
      .findMany({
        where: { device: { ownerId: userId } },
        include: { device: { select: { generation: true } } },
      })
      .then((rows) =>
        record(
          'organizationDevices',
          rows
            .filter((row) => row.generation === row.device.generation)
            .map(({ device: _device, ...row }) => row),
        ),
      ),
    db.classifierExample
      .findMany({ where: { feedback: { reporterUserId: userId } } })
      .then((rows) => record('classifierExamples', rows.map(classifierExampleCore))),
    db.analyticsConsent
      .findUnique({ where: { userId }, select: { enabled: true, updatedAt: true } })
      .then((row) => record('analyticsConsent', row ? [row] : [])),
    db.emailPreference
      .findUnique({
        where: { userId },
        select: { digest: true, alerts: true, invites: true, weeklyRecap: true, updatedAt: true },
      })
      .then((row) => record('emailPreferences', row ? [row] : [])),
    db.emailDelivery
      .findMany({ where: { userId, origin: emailOrigin() } })
      .then((rows) => record('emailDeliveries', rows.map(emailDeliveryDto))),
    db.emailSuppression
      .findMany({ where: { userId, origin: emailOrigin() } })
      .then((rows) => record('emailSuppressions', rows.map(emailSuppressionDto))),
    db.pushPreference.findUnique({ where: { userId } }).then((row) =>
      record(
        'pushPreferences',
        row
          ? [
              {
                categories: pushCategoriesSchema.parse(row.categories),
                updatedAt: row.updatedAt.toISOString(),
              },
            ]
          : [],
      ),
    ),
    db.pushDelivery
      .findMany({
        where: { notification: { userId }, subscription: { userId, origin: pushOrigin() } },
      })
      .then((rows) => record('pushDeliveries', rows.map(pushDeliveryDto))),
    exportReleaseAcknowledgements(userId),
    db.imageAsset.findMany({ where: { ownerId: userId, origin: 'real' } }).then((rows) =>
      record(
        'imageAssets',
        rows.map((row) => ({
          ...serializeImage(row),
          contentBase64: openIntegrationBytes(
            row.encryptedBytes,
            `image:${userId}:${row.id}`,
          ).toString('base64'),
        })),
      ),
    ),
    db.clientError
      .findMany({
        where: {
          userId,
          origin: clientErrorOrigin(),
          createdAt: { gte: new Date(Date.now() - config.CLIENT_ERROR_RETENTION_DAYS * 86400000) },
        },
      })
      .then((rows) => record('clientErrors', rows.map(clientErrorDto))),
  ]);
  return additionalExportSchema.parse(
    JSON.parse(
      JSON.stringify({ schemaVersion: 22, records, excluded: exportExclusions }),
    ) as Prisma.JsonValue,
  );
}
