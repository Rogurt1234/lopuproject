import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { z } from 'zod';
import { db } from '../../db/client.js';
import { databaseWrite } from '../../db/write.js';
import { dataMeta } from '../../lib/data.js';
import { AppError } from '../../lib/errors.js';
import { calendarSettingsSchema } from '../../api/calendar-types.js';
import { sealIntegration, openIntegration } from '../integration-crypto.js';
import { sharingTarget, lockSharingTarget } from '../households/access.js';
import {
  calendarCallback,
  calendarProviderAvailable,
  oauthProvider,
  tokenExchange,
  credentialScope,
  requireGoogleCalendar,
} from './credentials.js';
const hash = (value: string) => createHash('sha256').update(value).digest('hex');
export async function startCalendarOAuth(
  userId: string,
  sessionId: string,
  kind: 'google' | 'outlook',
  input: z.input<typeof calendarSettingsSchema>,
) {
  if (kind === 'google') await requireGoogleCalendar(userId);
  if (!calendarProviderAvailable(kind))
    throw new AppError(
      503,
      'CALENDAR_PROVIDER_NOT_CONFIGURED',
      'Configure the calendar OAuth application first.',
    );
  const settings = calendarSettingsSchema.parse(input);
  await (
    await import('../flags/index.js')
  ).assertFeatureRule('integration.' + kind + '-calendar', { userId });
  await sharingTarget(userId, settings.householdId);
  if ((await db.calendarConnection.count({ where: { userId } })) >= 10)
    throw new AppError(409, 'CALENDAR_LIMIT', 'An account supports ten calendars.');
  if (
    (await db.calendarOAuthState.count({ where: { userId, expiresAt: { gt: new Date() } } })) >= 5
  )
    throw new AppError(
      429,
      'CALENDAR_AUTH_RATE_LIMITED',
      'Finish or wait for the pending calendar connection.',
    );
  const state = randomBytes(32).toString('hex'),
    verifier = randomBytes(32).toString('base64url'),
    id = hash(state),
    provider = oauthProvider(kind),
    expiresAt = new Date(Date.now() + 600000);
  await databaseWrite(() =>
    db.calendarOAuthState.create({
      data: {
        hash: id,
        userId,
        sessionId,
        provider: kind,
        secret: sealIntegration(
          { verifier, requestedScopes: provider.scope.split(' ') },
          'calendar-oauth:' + userId + ':' + sessionId + ':' + id,
        ),
        settings,
        expiresAt,
      },
    }),
  );
  const url = new URL(provider.authorize);
  url.searchParams.set('client_id', provider.clientId);
  url.searchParams.set('redirect_uri', calendarCallback(kind));
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', provider.scope);
  url.searchParams.set('state', state);
  url.searchParams.set('code_challenge', createHash('sha256').update(verifier).digest('base64url'));
  url.searchParams.set('code_challenge_method', 'S256');
  if (kind === 'google') {
    url.searchParams.set('access_type', 'offline');
    url.searchParams.set('include_granted_scopes', 'true');
    url.searchParams.set('prompt', 'consent');
  } else url.searchParams.set('response_mode', 'query');
  return { authorizationUrl: url.href, stateExpiresAt: expiresAt.toISOString(), ...dataMeta() };
}
export async function completeCalendarOAuth(
  userId: string,
  sessionId: string,
  kind: 'google' | 'outlook',
  code: string,
  state: string,
) {
  if (kind === 'google') await requireGoogleCalendar(userId);
  const row = await db.calendarOAuthState.findFirst({
    where: { hash: hash(state), userId, sessionId, provider: kind, expiresAt: { gt: new Date() } },
  });
  if (!row)
    throw new AppError(
      409,
      'CALENDAR_OAUTH_STATE_INVALID',
      'The authorization session expired or was already used.',
    );
  const settings = calendarSettingsSchema.parse(row.settings);
  await (
    await import('../flags/index.js')
  ).assertFeatureRule('integration.' + kind + '-calendar', { userId });
  await sharingTarget(userId, settings.householdId);
  const { verifier, requestedScopes } = z
    .object({ verifier: z.string(), requestedScopes: z.array(z.string()) })
    .parse(
      openIntegration(row.secret, 'calendar-oauth:' + userId + ':' + sessionId + ':' + row.hash),
    );
  if (
    !(
      await databaseWrite(() =>
        db.calendarOAuthState.deleteMany({
          where: { hash: row.hash, userId, sessionId, expiresAt: { gt: new Date() } },
        }),
      )
    ).count
  )
    throw new AppError(409, 'CALENDAR_OAUTH_STATE_INVALID', 'Authorization was already consumed.');
  const secret = await tokenExchange(
      kind,
      {
        grant_type: 'authorization_code',
        code,
        code_verifier: verifier,
        redirect_uri: calendarCallback(kind),
      },
      requestedScopes,
    ),
    id = randomUUID(),
    canCreate =
      kind === 'outlook' &&
      secret.scopes.some(
        (s) =>
          s === 'Calendars.ReadWrite' ||
          s === 'https://www.googleapis.com/auth/calendar.events' ||
          s === 'https://graph.microsoft.com/Calendars.ReadWrite',
      );
  return databaseWrite(() =>
    db.$transaction(async (tx) => {
      if (
        !(await tx.session.findFirst({
          where: { id: sessionId, userId, expiresAt: { gt: new Date() } },
          select: { id: true },
        }))
      )
        throw new AppError(
          409,
          'CALENDAR_OAUTH_STATE_INVALID',
          'The authorization session was revoked.',
        );
      await tx.user.update({ where: { id: userId }, data: { id: userId } });
      if ((await tx.calendarConnection.count({ where: { userId } })) >= 10)
        throw new AppError(409, 'CALENDAR_LIMIT', 'An account supports ten calendars.');
      await lockSharingTarget(tx, userId, settings.householdId);
      return tx.calendarConnection.create({
        data: {
          id,
          userId,
          kind,
          ...settings,
          sourceHost: kind === 'google' ? 'www.googleapis.com' : 'graph.microsoft.com',
          secret: sealIntegration(secret, credentialScope({ userId, id })),
          canCreate,
          origin: 'real',
        },
      });
    }),
  );
}
