import { Prisma, type Device, type Digest } from '@prisma/client';
import { db } from '../db/client.js';
import { getPreferences } from './preferences.js';
import { getStories } from './stories.js';
import { getWeather } from './weather.js';
import { getElectricity } from './electricity.js';
import { dailyPortfolioChange } from './portfolio.js';
import { deliverNotification } from './delivery.js';
import { databaseWrite } from '../db/write.js';
import { singleFlight } from './cache.js';
import { geotagArticle } from './geotagging.js';
import { DateTime } from 'luxon';
import { marketPolicyId, marketSafeDigest } from './market-policy.js';
import { upgradeCachedArticles } from '../lib/cached-articles.js';
import { forecastSummary, outlookDayText } from './forecast/outlook.js';
import { describeWeather } from './weather.js';
import { accountCalendars, displayCalendars, mergedAgenda } from './calendars/agenda.js';
import { filterDigestStories, digestText } from './digest-presentation.js';
import { snapshotSection } from './sections.js';
import { queueNotificationEmail } from './notification-email.js';
import type { DigestContent } from '../api/schemas.js';
import { filterCuratedDigest } from './admin/curation.js';
import { calendarNow, withCalendarZone } from '../lib/time.js';
async function hydrateDigestLocations(value: Prisma.JsonValue): Promise<Prisma.JsonValue> {
  if (Array.isArray(value)) return Promise.all(value.map(hydrateDigestLocations));
  if (value && typeof value === 'object') {
    if (
      typeof value.title === 'string' &&
      typeof value.summary === 'string' &&
      typeof value.source === 'string' &&
      typeof value.publishedAt === 'string' &&
      (!('countries' in value) || !('location' in value))
    )
      return { ...value, ...(await geotagArticle(value.title, value.summary)) };
    const entries = await Promise.all(
      Object.entries(value).map(
        async ([key, item]) => [key, await hydrateDigestLocations(item ?? null)] as const,
      ),
    );
    return Object.fromEntries(entries);
  }
  return value;
}
export async function upgradeDigestArticles(value: Prisma.JsonValue): Promise<Prisma.JsonValue> {
  return upgradeCachedArticles(await hydrateDigestLocations(value));
}
export async function dailyDigest(userId: string, device?: Device) {
  return (await import('./flags/index.js')).withFeatureSubject(
    device ? { userId, deviceId: device.id } : { userId },
    () => scopedDailyDigest(userId, device),
  );
}
async function scopedDailyDigest(userId: string, device?: Device) {
  if (device && device.ownerId !== userId) throw new Error('Digest device ownership mismatch');
  const preferences = await getPreferences(userId),
    date = calendarNow().setZone(preferences.location.timezone).toISODate()!,
    scope = null;
  const digest = await withCalendarZone(preferences.location.timezone, () =>
    singleFlight(`digest-build:${userId}:${date}:${scope ?? 'real'}`, async () => {
      let digest: Pick<Digest, 'content' | 'createdAt' | 'marketPolicy'> | null =
        scope === null
          ? await db.digest.findUnique({ where: { userId_date: { userId, date } } })
          : null;
      if (
        !digest ||
        !digest.content ||
        typeof digest.content !== 'object' ||
        Array.isArray(digest.content) ||
        digest.content.schemaVersion !== 10
      ) {
        const results = await Promise.allSettled([
          getStories(5, undefined, userId),
          getWeather(preferences.city, preferences.language),
          getElectricity('today', userId),
          dailyPortfolioChange(userId),
          forecastSummary(7, userId, preferences.language),
          mergedAgenda(userId, { date, days: 1 }, () => accountCalendars(userId)),
        ]);
        const [stories, weather, electricity, holdings, forecast, agenda] = results,
          unavailable = results.flatMap((result, index) =>
            result.status === 'rejected' || result.value.stale
              ? [['stories', 'weather', 'electricity', 'portfolio', 'forecast', 'agenda'][index]!]
              : [],
          );
        if (forecast.status === 'fulfilled' && !forecast.value.available)
          unavailable.push('forecast');
        const content: DigestContent = {
          schemaVersion: 10,
          language: preferences.language,
          text: '',
          stories: stories.status === 'fulfilled' ? stories.value.stories : [],
          weather: weather.status === 'fulfilled' ? weather.value : null,
          electricity: electricity.status === 'fulfilled' ? electricity.value.cheapestWindow : null,
          forecast: forecast.status === 'fulfilled' ? forecast.value : null,
          agenda:
            agenda.status === 'fulfilled' && agenda.value.calendars.length ? agenda.value : null,
          portfolioChangeEur: holdings.status === 'fulfilled' ? holdings.value.changeEur : null,
          unavailable,
        };
        content.text = digestText(content, date, preferences.location.timezone);
        digest =
          scope === null
            ? await db.digest.upsert({
                where: { userId_date: { userId, date } },
                create: {
                  userId,
                  date,
                  marketPolicy: marketPolicyId(),
                  content: JSON.parse(JSON.stringify(content)) as Prisma.InputJsonValue,
                },
                update: {
                  content: JSON.parse(JSON.stringify(content)) as Prisma.InputJsonValue,
                  marketPolicy: marketPolicyId(),
                },
              })
            : {
                content: JSON.parse(JSON.stringify(content)) as Prisma.JsonValue,
                createdAt: new Date(),
                marketPolicy: marketPolicyId(),
              };
      }
      return digest;
    }),
  );
  const schema = (await import('../api/schemas.js')).digestContentSchema;
  const content = schema.parse(
    await upgradeDigestArticles(marketSafeDigest(digest.content, digest.marketPolicy)),
  );
  content.language = preferences.language;
  if (content.weather)
    content.weather.current.description = describeWeather(
      content.weather.current.code,
      content.language,
    );
  if (content.forecast) {
    content.forecast.language = content.language;
    for (const day of content.forecast.days) day.text = outlookDayText(day, content.language);
  }
  content.stories = await filterCuratedDigest(await filterDigestStories(content, userId));
  content.unavailable = content.unavailable.filter((section) => section !== 'agenda');
  try {
    const agenda = await mergedAgenda(
      userId,
      { date, days: 1 },
      () => (device ? displayCalendars(device) : accountCalendars(userId)),
      Boolean(device),
    );
    content.agenda = agenda.calendars.length ? agenda : null;
    if (agenda.stale) content.unavailable.push('agenda');
  } catch {
    content.agenda = null;
    content.unavailable.push('agenda');
  }
  content.text = digestText(content, date, preferences.location.timezone);
  return {
    sections: {
      stories: snapshotSection(content.stories, content.unavailable.includes('stories')),
      weather: snapshotSection(content.weather, content.unavailable.includes('weather')),
      electricity: snapshotSection(
        content.electricity,
        content.unavailable.includes('electricity'),
      ),
      portfolio: snapshotSection(
        content.portfolioChangeEur,
        content.unavailable.includes('portfolio'),
      ),
      forecast: snapshotSection(content.forecast, content.unavailable.includes('forecast')),
      agenda: snapshotSection(content.agenda, content.unavailable.includes('agenda')),
    },
    date,
    content,
    createdAt: digest.createdAt.toISOString(),
    updatedAt: new Date().toISOString(),
    stale: content.unavailable.length > 0,
  };
}
export async function buildDailyDigests() {
  const users = await db.user.findMany({ include: { preferences: true } });
  for (const user of users) {
    const preferences = await getPreferences(user.id),
      schedule = preferences.notifications.digest,
      now = DateTime.now().setZone(preferences.location.timezone),
      due = DateTime.fromISO(now.toISODate() + 'T' + schedule.time, {
        zone: preferences.location.timezone,
      });
    if (!schedule.enabled || +now < +due || +now >= +due + 2 * 3600000) continue;
    const result = await dailyDigest(user.id),
      row = await db.digest.findUniqueOrThrow({
        where: { userId_date: { userId: user.id, date: result.date } },
      });
    const notification = await databaseWrite(() =>
      db.$transaction(async (tx) => {
        const id = 'digest:' + row.id;
        if (await tx.notification.findUnique({ where: { id } })) return null;
        return tx.notification.create({
          data: {
            id,
            userId: user.id,
            type: 'digest',
            deliveryDate: result.date,
            title:
              preferences.language === 'et'
                ? 'Sinu hommikukokkuvõte on valmis'
                : preferences.language === 'en'
                  ? 'Your morning briefing is ready'
                  : 'Ваш утренний обзор готов',
            body: result.date,
            data: { date: result.date },
          },
        });
      }),
    );
    if (notification) {
      if (schedule.channel === 'push') await deliverNotification(notification);
      else await (await import('./notifications.js')).publishUnread(user.id);
    }
    if (schedule.channel === 'email' && !row.emailedAt)
      await queueNotificationEmail('digest:' + row.id);
  }
}
