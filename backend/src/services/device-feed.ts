import { randomUUID, createHash } from 'node:crypto';
import type { Device, Prisma } from '@prisma/client';
import { db } from '../db/client.js';
import { databaseWrite } from '../db/write.js';
import { AppError } from '../lib/errors.js';
import { deviceFeedSchema, displaySettingsSchema, type DisplayScene } from '../api/device-types.js';
import { getPreferences } from './preferences.js';
import { deviceDataPreferences, currentDeviceProfile } from './display-profile.js';
import { getNews } from './news.js';
import { learnedBoost, mayRepeat } from './device-learning.js';
import { findDisplayImages } from './display-images.js';
import { adjacentImage, sceneMeta } from './display-scenes.js';
import { publishDeviceStream } from './stream.js';
import { singleFlight } from './cache.js';
import { getWeather } from './weather.js';
import { getElectricity } from './electricity.js';
import { forecastSummary } from './forecast/outlook.js';
import { marketQuotes } from './market-data.js';
import { getEvents } from './events.js';
import { grid, interconnectors, incidents } from './maps/baltic.js';
import { batchDepartures } from './transport-live.js';
import { calendarToday } from './calendar.js';
import { dailyDigest } from './digest.js';
import { centralBanks } from './signals/central-banks.js';
import { commodities } from './signals/commodities.js';
import { macro } from './signals/macro.js';
import { marketPolicyId } from './market-policy.js';
import { deviceFeedRevision } from './device-feed-updates.js';
import { displayStoryHistory } from './device-story-history.js';
import { activeCurations } from './admin/curation.js';
import { effectiveFeatures } from './flags/index.js';
import { within } from '../lib/deadline.js';
import { logger } from '../logger.js';
import { calendarNow, withCalendarZone } from '../lib/time.js';
const SCENE_WAIT_MS = 2500;
const sceneId = (deviceId: string, generation: number, key: string) =>
  createHash('sha256').update(`${deviceId}:${generation}:${key}`).digest('hex').slice(0, 24);
const curationFingerprint = async () =>
  JSON.stringify(
    (await activeCurations()).map((row) => [row.storyId, row.mode, row.priority, +row.updatedAt]),
  );
const featureFingerprint = async (deviceId: string) => {
  const { flags } = await effectiveFeatures({ deviceId });
  return {
    flags,
    revision: createHash('sha256')
      .update(
        JSON.stringify(flags.map((row) => [row.key, row.enabled, row.available, row.revision])),
      )
      .digest('hex')
      .slice(0, 20),
  };
};
export async function deviceFeed(device: Device) {
  if (!device.ownerId) throw new AppError(403, 'DEVICE_UNPAIRED', 'Pair this display first.');
  return singleFlight(
    `device-feed:${device.id}:${device.ownerId}:${device.generation}`,
    async () => {
      const { flags: features, revision: flagsRevision } = await featureFingerprint(device.id);
      const ownerId = device.ownerId!,
        preferences = await deviceDataPreferences(device, await getPreferences(ownerId)),
        profile = device.remoteProfile ? await currentDeviceProfile(device) : null,
        settings = displaySettingsSchema.parse(device.settings),
        revision = await db.preferences.findUniqueOrThrow({
          where: { userId: ownerId },
          select: { revision: true },
        }),
        feedRevision = await deviceFeedRevision(ownerId),
        curationRevision = await curationFingerprint(),
        cacheKey = `v47-flags:${device.generation}:${settings.revision}:${revision.revision}:${marketPolicyId()}:${feedRevision}:${createHash('sha256').update(curationRevision).digest('hex')}:${flagsRevision}`,
        old = await db.devicePlan.findFirst({
          where: {
            deviceId: device.id,
            generation: device.generation,
            cacheKey,
            expiresAt: { gt: new Date() },
          },
          orderBy: { expiresAt: 'desc' },
        });
      const assertCurrentContext = async () => {
        const [currentPreferences, currentFeed, currentCuration, currentFlags] = await Promise.all([
          db.preferences.findUnique({ where: { userId: ownerId }, select: { revision: true } }),
          deviceFeedRevision(ownerId),
          curationFingerprint(),
          featureFingerprint(device.id),
        ]);
        const current = await db.device.findUnique({
          where: { id: device.id },
          select: { ownerId: true, generation: true, settings: true },
        });
        if (
          !current ||
          current.ownerId !== ownerId ||
          current.generation !== device.generation ||
          !currentPreferences
        )
          throw new AppError(409, 'OWNERSHIP_CHANGED', 'Display ownership changed.');
        const currentSettings = displaySettingsSchema.safeParse(current.settings);
        if (
          !currentSettings.success ||
          currentSettings.data.revision !== settings.revision ||
          currentPreferences.revision !== revision.revision ||
          currentFeed !== feedRevision ||
          currentCuration !== curationRevision ||
          currentFlags.revision !== flagsRevision
        )
          throw new AppError(409, 'FEED_CHANGED', 'Display content changed; reload it.');
      };
      if (old) {
        const cached = deviceFeedSchema.safeParse(old.payload);
        if (
          cached.success &&
          cached.data.deviceId === device.id &&
          cached.data.generation === device.generation &&
          cached.data.displaySettings.revision === settings.revision
        ) {
          await assertCurrentContext();
          return cached.data;
        }
        logger.warn({ deviceId: device.id, planId: old.id }, 'Invalid cached display plan ignored');
      }
      return withCalendarZone(preferences.location.timezone, async () => {
        const now = new Date(),
          hour = calendarNow().setZone(preferences.location.timezone).hour,
          morning = hour >= 5 && hour < 11,
          evening = hour >= 17 && hour < 23,
          validUntil = new Date(+now + 1800000).toISOString(),
          scenes: DisplayScene[] = [],
          fingerprints = new Map<string, string>();
        let stale = false;
        const add = (
          type: DisplayScene['type'],
          data: unknown,
          articleIds: string[] = [],
          majorUpdate = false,
          options: Parameters<typeof sceneMeta>[3] = {},
        ) => {
          const option = settings.scenes.find((s) => s.type === type);
          if (option?.enabled) {
            const id = sceneId(device.id, device.generation, type + ':' + articleIds.join(','));
            if (options.media?.fingerprint) fingerprints.set(id, options.media.fingerprint);
            const metadata = sceneMeta(type, data, profile?.speed ?? 'normal', {
              ...options,
              scale: option.durationSec / (type === 'news' ? 30 : 20),
            });
            scenes.push({
              id,
              type,
              data,
              articleIds,
              majorUpdate,
              durationSec: metadata.dwellMs / 1000,
              createdAt: now.toISOString(),
              expiresAt: validUntil,
              ...metadata,
            });
          }
        };
        const enabled = (type: DisplayScene['type'], panel: string | null) =>
          Boolean(
            settings.scenes.find((s) => s.type === type)?.enabled &&
              (profile !== null ||
                panel === null ||
                preferences.features.enabled.includes(
                  panel as (typeof preferences.features.enabled)[number],
                )),
          );
        if (enabled('news', 'news') && features.find((row) => row.key === 'data.news')?.enabled) {
          const news = await getNews({ limit: 40, sort: 'top' }, ownerId, {
              cacheOnly: true,
              preferences,
              boost: await learnedBoost(ownerId),
            }),
            history = await db.deviceShown.findMany({
              where: {
                deviceId: device.id,
                generation: device.generation,
                shownAt: { gt: new Date(+now - 6 * 3600000) },
              },
            }),
            worlds = await db.worldEvent.findMany({
              where: { storyId: { in: news.items.flatMap((a) => (a.storyId ? [a.storyId] : [])) } },
            }),
            shown = await displayStoryHistory(history),
            world = new Map(worlds.map((w) => [w.storyId, w]));
          const selected = news.items
            .flatMap((article) => {
              const event = article.storyId ? world.get(article.storyId) : null,
                state = {
                  outletCount: event?.outletCount ?? 1,
                  importance: event?.importance ?? 0,
                  isBreaking: event?.isBreaking ?? false,
                };
              const prior = shown.get(article.storyId ?? article.id) ?? null;
              return mayRepeat(prior, state) ? [{ article, prior, state }] : [];
            })
            .slice(0, 20);
          const thumbnails = await findDisplayImages(
            selected.map(({ article }) => article.imageUrl),
          );
          let breaker = !history.some(
            (entry) => entry.isBreaking && +entry.shownAt > +now - 1800000,
          );
          for (const { article, state } of selected) {
            const summarySentences = (article.summary || article.title)
              .split(/(?<=[.!?])\s+/u)
              .filter(Boolean)
              .slice(0, 3)
              .map((text) => ({ text, articleId: article.id }));
            const media = thumbnails(article.imageUrl);
            const breaking = breaker && state.isBreaking;
            if (breaking) breaker = false;
            add(
              'news',
              {
                articleId: article.id,
                storyId: article.storyId,
                headline: article.title,
                summary: summarySentences.map((s) => s.text).join(' '),
                summarySentences,
                source: article.source,
                sourceName: article.sourceName,
                time: article.publishedAt,
                imageUrl: media?.images.find(({ format }) => format === 'webp')?.url ?? null,
                importance: state.importance,
              },
              [article.id],
              breaking,
              { media, phoneUrl: article.url, imageUrl: article.imageUrl },
            );
          }
          stale ||= news.stale;
        }
        const tasks: {
          type: DisplayScene['type'];
          panel: string | null;
          load: () => Promise<unknown>;
          applicable?: boolean;
        }[] = [
          {
            type: 'weather',
            panel: 'weather',
            load: () => getWeather(preferences.city, preferences.language),
          },
          {
            type: 'electricity',
            panel: 'electricity',
            load: async () => {
              if (evening) {
                const tomorrow = await getElectricity('tomorrow', ownerId);
                if (tomorrow.available) return tomorrow;
              }
              return getElectricity('today', ownerId);
            },
          },
          {
            type: 'electricity-week',
            panel: 'electricity',
            load: async () => {
              const summary = await forecastSummary(7, ownerId, preferences.language);
              if (!summary.available) throw new Error('No complete forecast day');
              return summary;
            },
          },
          {
            type: 'markets',
            panel: 'markets',
            applicable: preferences.watchlist.length > 0,
            load: () => marketQuotes(preferences.watchlist),
          },
          {
            type: 'world-event',
            panel: 'map',
            load: async () => {
              const r = await getEvents({ limit: 1 }, ownerId);
              if (!r.events.length) throw new Error('No current event');
              return r.events[0];
            },
          },
          {
            type: 'baltic',
            panel: 'baltic',
            load: async () => {
              const results = await Promise.allSettled([
                grid(),
                interconnectors(preferences.language),
                incidents(),
              ]);
              return {
                grid: results[0]!.status === 'fulfilled' ? results[0]!.value : null,
                interconnectors: results[1]!.status === 'fulfilled' ? results[1]!.value : null,
                incidents: results[2]!.status === 'fulfilled' ? results[2]!.value : null,
              };
            },
          },
          {
            type: 'transport',
            panel: 'transport',
            applicable: preferences.transport.favouriteStops.length > 0,
            load: async () => {
              const batch = await batchDepartures(
                preferences.transport.favouriteStops,
                profile ? undefined : ownerId,
              );
              return {
                stops: batch.stops.map((row) => ({
                  id: row.stop.id,
                  name: row.stop.name,
                  departures: {
                    stop: row.stop,
                    departures: row.departures
                      .filter((item) => {
                        const favourites = profile?.transport.favourites.filter(
                          (entry) => entry.stopId === row.stop.id,
                        );
                        return (
                          !favourites ||
                          favourites.some(
                            (entry) =>
                              (!entry.lineId || entry.lineId === item.lineId) &&
                              (entry.direction === undefined ||
                                String(entry.direction) === item.directionId),
                          )
                        );
                      })
                      .map((item) => ({
                        route: item.route,
                        mode: item.type === 'trolley' ? 'trol' : item.type,
                        destination: item.headsign,
                        scheduledAt: item.scheduledAt,
                        expectedAt: item.realtimeAt ?? item.scheduledAt,
                        delaySeconds: item.delaySeconds ?? 0,
                        realtime: item.isRealtime,
                      })),
                    updatedAt: row.updatedAt,
                    stale: row.stale,
                  },
                })),
              };
            },
          },
          {
            type: 'calendar',
            panel: null,
            load: () => calendarToday(undefined, preferences.language),
          },
          {
            type: 'digest',
            panel: 'digest',
            applicable: morning,
            load: () => dailyDigest(ownerId, device),
          },
          {
            type: 'signals',
            panel: 'signals',
            load: async () => {
              const r = await Promise.allSettled([
                centralBanks(preferences.language),
                commodities(preferences.language),
                macro('ee'),
              ]);
              return {
                centralBanks: r[0].status === 'fulfilled' ? r[0].value : null,
                commodities: r[1].status === 'fulfilled' ? r[1].value : null,
                macro: r[2].status === 'fulfilled' ? r[2].value : null,
              };
            },
          },
        ];
        const results = await Promise.allSettled(
          tasks.map(async (task) => {
            if (task.applicable === false || !enabled(task.type, task.panel)) return null;
            return { type: task.type, data: await within(task.load(), SCENE_WAIT_MS) };
          }),
        );
        for (const result of results) {
          if (result.status === 'rejected') {
            stale = true;
            continue;
          }
          if (result.value) {
            add(result.value.type, result.value.data);
            if (
              result.value.data &&
              typeof result.value.data === 'object' &&
              'stale' in result.value.data
            )
              stale ||= Boolean(result.value.data.stale);
          }
        }
        const priority = (scene: DisplayScene) =>
          morning
            ? ((
                { weather: 0, transport: 1, digest: 2, electricity: 3, news: 4 } as Partial<
                  Record<DisplayScene['type'], number>
                >
              )[scene.type] ?? 5)
            : evening
              ? (({ news: 0, electricity: 1 } as Partial<Record<DisplayScene['type'], number>>)[
                  scene.type
                ] ?? 2)
              : scene.type === 'news'
                ? 1
                : 0;
        if (settings.sceneOrder === 'fixed')
          scenes.sort(
            (a, b) =>
              settings.scenes.findIndex((s) => s.type === a.type) -
              settings.scenes.findIndex((s) => s.type === b.type),
          );
        else
          scenes.sort(
            (a, b) => priority(a) - priority(b) || Number(b.majorUpdate) - Number(a.majorUpdate),
          );
        let previousImage: string | null = null;
        for (const scene of scenes) {
          const current = fingerprints.get(scene.id) ?? null;
          if (adjacentImage(previousImage, current)) {
            scene.images = [];
            scene.imageQuality = 'low';
            if (scene.type === 'news') (scene.data as { imageUrl: string | null }).imageUrl = null;
            previousImage = null;
          } else previousImage = current;
        }
        const planId = randomUUID();
        const feed = deviceFeedSchema.parse({
          deviceId: device.id,
          generation: device.generation,
          planId,
          feedVersion: planId,
          displayOptions: {
            theme: profile?.theme ?? preferences.display.theme,
            heatmaps: profile?.markets.heatmaps ?? { baltic: true, us: true, eu: true },
          },
          scenes,
          displaySettings: settings,
          generatedAt: now.toISOString(),
          validUntil,
          ownerLeaseExpiresAt: new Date(+now + 86400000).toISOString(),
          available: scenes.length > 0,
          updatedAt: now.toISOString(),
          stale,
        });
        await databaseWrite(() =>
          db.$transaction(async (tx) => {
            const current = await tx.device.findUniqueOrThrow({ where: { id: device.id } });
            if (current.ownerId !== ownerId || current.generation !== device.generation)
              throw new AppError(409, 'OWNERSHIP_CHANGED', 'Display ownership changed.');
            await tx.devicePlan.create({
              data: {
                id: feed.planId,
                deviceId: device.id,
                generation: device.generation,
                cacheKey,
                payload: feed as Prisma.InputJsonValue,
                expiresAt: stale ? new Date(+now + 60000) : new Date(validUntil),
              },
            });
          }),
        );
        await assertCurrentContext();
        await publishDeviceStream(
          'feed.updated',
          { feedVersion: planId },
          device.id,
          device.generation,
        ).catch(() => logger.warn({ deviceId: device.id }, 'Feed version announcement failed'));
        return feed;
      });
    },
  );
}
