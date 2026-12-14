import { z } from 'zod';
import type { CalendarConnection } from '@prisma/client';
import { config } from '../../config.js';
import { db } from '../../db/client.js';
import { databaseWrite } from '../../db/write.js';
import { AppError } from '../../lib/errors.js';
import {
  openIntegration,
  sealIntegration,
  integrationEncryptionAvailable,
} from '../integration-crypto.js';
import { calendarHttp, calendarProviderData, readCalendarJson } from './http.js';
export const oauthCredentialsSchema = z.object({
  type: z.literal('oauth'),
  accessToken: z.string().min(1).max(8192),
  refreshToken: z.string().max(8192).nullable(),
  expiresAt: z.string(),
  scopes: z.array(z.string()),
});
export const icsCredentialsSchema = z.object({ type: z.literal('ics'), url: z.url() });
export const credentialScope = (row: Pick<CalendarConnection, 'userId' | 'id'>) =>
  'calendar:' + row.userId + ':' + row.id;
export const calendarCallback = (kind: 'google' | 'outlook' = 'outlook') =>
  new URL(
    kind === 'google' ? '/api/v1/me/calendars/oauth/google/callback' : '/connect/calendar/callback',
    config.PUBLIC_APP_URL,
  ).href;
export function oauthProvider(kind: 'google' | 'outlook') {
  const google = kind === 'google';
  return {
    clientId: google ? config.GOOGLE_CALENDAR_CLIENT_ID : config.OUTLOOK_CLIENT_ID,
    clientSecret: google ? config.GOOGLE_CALENDAR_CLIENT_SECRET : config.OUTLOOK_CLIENT_SECRET,
    authorize: google
      ? 'https://accounts.google.com/o/oauth2/v2/auth'
      : `https://login.microsoftonline.com/${config.OUTLOOK_TENANT}/oauth2/v2.0/authorize`,
    token: google
      ? 'https://oauth2.googleapis.com/token'
      : `https://login.microsoftonline.com/${config.OUTLOOK_TENANT}/oauth2/v2.0/token`,
    scope: google
      ? 'https://www.googleapis.com/auth/calendar.events.readonly'
      : config.CALENDAR_WRITES_ENABLED
        ? 'offline_access Calendars.ReadWrite'
        : 'offline_access Calendars.ReadBasic',
  };
}
export function calendarProviderAvailable(kind: 'google' | 'outlook' | 'ics') {
  if (!integrationEncryptionAvailable()) return false;
  if (kind === 'ics') return true;
  const provider = oauthProvider(kind);
  return Boolean(provider.clientId && provider.clientSecret);
}
export async function googleCalendarAllowed(userId: string) {
  if (config.GOOGLE_CALENDAR_PUBLISHED) return true;
  const allowed = new Set(
    config.GOOGLE_CALENDAR_TEST_EMAILS.split(',')
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean),
  );
  if (!allowed.size) return false;
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { emailVerified: true, email: true },
  });
  return Boolean(user?.emailVerified && allowed.has(user.email.toLowerCase()));
}
export async function requireGoogleCalendar(userId: string) {
  if (!(await googleCalendarAllowed(userId)))
    throw new AppError(
      503,
      'CALENDAR_PROVIDER_NOT_CONFIGURED',
      'Google Calendar is available only to configured test accounts.',
    );
}
export async function tokenExchange(
  kind: 'google' | 'outlook',
  parameters: Record<string, string>,
  fallbackScopes: string[],
) {
  if (!calendarProviderAvailable(kind))
    throw new AppError(
      503,
      'CALENDAR_PROVIDER_NOT_CONFIGURED',
      'Configure the calendar OAuth application first.',
    );

  const provider = oauthProvider(kind),
    responseSchema = z.object({
      access_token: z.string().min(1).max(8192),
      refresh_token: z.string().max(8192).optional(),
      expires_in: z
        .number()
        .positive()
        .max(31 * 86400),
      scope: z.string().optional(),
    });
  const exchange = await calendarHttp(provider.token, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: provider.clientId,
      client_secret: provider.clientSecret,
      ...parameters,
    }).toString(),
    allowStatus: [400],
  });
  const decoded = await readCalendarJson(exchange);
  if (exchange.status === 400) {
    const result = z.object({ error: z.string() }).safeParse(decoded);
    if (result.success && result.data.error === 'invalid_grant')
      throw new AppError(502, 'CALENDAR_AUTH_REQUIRED', 'Reconnect the calendar account.');
    throw new AppError(
      502,
      'CALENDAR_PROVIDER_UNAVAILABLE',
      'Calendar authorization request failed.',
    );
  }
  const response = calendarProviderData(responseSchema, decoded);
  return oauthCredentialsSchema.parse({
    type: 'oauth',
    accessToken: response.access_token,
    refreshToken: response.refresh_token ?? null,
    expiresAt: new Date(Date.now() + response.expires_in * 1000).toISOString(),
    scopes: response.scope ? response.scope.split(/\s+/).filter(Boolean) : fallbackScopes,
  });
}
export async function calendarAccessToken(row: CalendarConnection) {
  if (row.kind === 'google') await requireGoogleCalendar(row.userId);
  await (
    await import('../flags/index.js')
  ).assertFeatureRule('integration.' + (row.kind === 'ics' ? 'ics' : row.kind + '-calendar'), {
    userId: row.userId,
  });
  const current = oauthCredentialsSchema.parse(openIntegration(row.secret, credentialScope(row)));
  if (Date.parse(current.expiresAt) > Date.now() + 60000) return current.accessToken;
  if (!current.refreshToken)
    throw new AppError(
      502,
      'CALENDAR_AUTH_REQUIRED',
      'Reconnect this calendar to renew its access.',
    );
  if (row.kind !== 'google' && row.kind !== 'outlook')
    throw new AppError(400, 'CALENDAR_PROVIDER_INVALID', 'Unsupported calendar provider.');
  const next = await tokenExchange(
    row.kind,
    {
      grant_type: 'refresh_token',
      refresh_token: current.refreshToken,
      ...(row.kind === 'outlook' ? { scope: current.scopes.join(' ') } : {}),
    },
    current.scopes,
  );
  next.refreshToken ??= current.refreshToken;
  await databaseWrite(() =>
    db.calendarConnection.update({
      where: { id: row.id },
      data: { secret: sealIntegration(next, credentialScope(row)) },
    }),
  );
  return next.accessToken;
}
