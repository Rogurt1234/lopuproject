import cron from 'node-cron';
import { db } from '../db/client.js';
import { config } from '../config.js';
import { logger } from '../logger.js';
import { refreshNews, precomputeNewsRankings } from '../services/news.js';
import { getElectricity } from '../services/electricity.js';
import { notifyElectricityPublication } from '../services/electricity-publication.js';
import { refreshIndexHeatmaps } from '../services/index-heatmaps.js';
import { refreshIndexReferences } from '../services/index-references.js';
import { refreshScreenSnapshots } from '../services/screen.js';
import { warmTransportSearch } from '../services/transport.js';
import { precomputeElectricitySummaries } from '../services/energy-data.js';
import { marketQuotes } from '../services/market-data.js';
import { getCurrency } from '../services/currency.js';
import { getWeather } from '../services/weather.js';
import { INSTRUMENTS } from '../db/symbols.js';
import { ZONE } from '../lib/time.js';
import { clusterStories } from '../services/stories.js';
import { checkPriceAlerts } from '../services/electricity-tools.js';
import { buildDailyDigests } from '../services/digest.js';
import { z } from 'zod';
import { monitoredJob } from '../services/monitoring.js';
import { logFeedHealth } from '../services/feed-health.js';
import { AppError } from '../lib/errors.js';
export let startupComplete: Promise<void> = Promise.resolve();
import { synchronizeEvents } from '../services/events.js';
import { trimStream } from '../services/stream.js';
import { databaseWrite } from '../db/write.js';
import { purgeLicensedMarketData } from '../services/market-policy.js';
import { invalidateDeviceFeeds } from '../services/device-feed-updates.js';
import { evaluateAlertRules } from '../services/alert-rules.js';
import { deliverQueuedNotifications } from '../services/notification-email.js';
import { refreshNationalTransit } from '../services/daily/national-transit.js';
import { privacyRetention } from '../services/privacy-retention.js';
import { checkDataQuality } from '../services/quality/report.js';
import { analyticsRetention } from '../services/analytics/retention.js';
import { emailRetention } from '../services/email/retention.js';
import { deliverQueuedPush } from '../services/push/queue.js';
import { cleanupPush } from '../services/push/cleanup.js';
import { remoteRetention } from '../services/remote-notices.js';
import { processPendingNarration, cleanupNarration } from '../services/narration/service.js';
import { updateClassifiers, pruneClassifierHistory } from '../services/classifiers/train.js';
import { refreshDisplayImages } from '../services/display-images.js';
import { recordStorageSnapshot } from '../services/storage-stats.js';
import { prunePublisherImages } from '../services/media-retention.js';

async function report(
  name: string,
  work: () => Promise<unknown>,
  trigger: 'manual' | 'startup' | 'cron' = 'manual',
) {
  try {
    await monitoredJob(name, work, trigger);
  } catch (error) {
    logger.error({ job: name, err: error }, 'Scheduled job failed');
  }
}
export async function refreshWatchlists() {
  const preferences = await db.preferences.findMany({ select: { watchlist: true } });
  const symbols = [
    ...new Set([
      ...INSTRUMENTS.filter((item) => item.active).map((item) => item.symbol),
      ...preferences.flatMap((row) => z.array(z.string()).parse(row.watchlist)),
    ]),
  ];
  return marketQuotes(symbols);
}
export async function cleanup() {
  await trimStream();
  const now = new Date(),
    daysAgo = (days: number) => new Date(+now - days * 86400000);
  await databaseWrite(() =>
    db.$transaction([
      db.newsRanking.deleteMany({ where: { expiresAt: { lt: now } } }),
      db.session.deleteMany({ where: { expiresAt: { lt: now } } }),
      db.quoteObservation.deleteMany({ where: { observedAt: { lt: daysAgo(30) } } }),
      db.accountToken.deleteMany({ where: { expiresAt: { lt: now } } }),
      db.devicePlan.deleteMany({ where: { expiresAt: { lt: daysAgo(1) } } }),
      db.deviceShown.deleteMany({ where: { shownAt: { lt: daysAgo(7) } } }),
      db.deviceAction.deleteMany({ where: { expiresAt: { lt: daysAgo(7) } } }),
      db.shortLink.deleteMany({ where: { createdAt: { lt: daysAgo(7) } } }),
      db.interestWeight.deleteMany({ where: { updatedAt: { lt: daysAgo(90) } } }),
      db.fetchFailure.deleteMany({ where: { lastFailedAt: { lt: daysAgo(14) } } }),
      db.jobRun.deleteMany({ where: { startedAt: { lt: daysAgo(30) } } }),
      db.jobLease.deleteMany({ where: { expiresAt: { lt: daysAgo(1) } } }),
    ]),
  );
  await privacyRetention(now);
  await prunePublisherImages(now);
  await recordStorageSnapshot(now);
  await pruneClassifierHistory();
}
export async function ingestNewsJob() {
  const results = await refreshNews(undefined, true);
  const clustering = await clusterStories();
  if (clustering.skipped)
    throw new AppError(503, 'STORY_PROJECTION_BUSY', 'Story updates are busy; retry shortly.');
  await synchronizeEvents({ emit: true });
  await precomputeNewsRankings();
  await invalidateDeviceFeeds('news');
  await logFeedHealth();
  if (results.some((result) => result.status === 'rejected' || result.value.stale))
    throw new AppError(503, 'FEED_REFRESH_FAILED', 'One or more feeds could not be refreshed.');
}
async function refreshWeather() {
  const cities = await db.city.findMany();
  const results = await Promise.allSettled(cities.map((city) => getWeather(city, 'et')));
  if (results.length && results.every((result) => result.status === 'rejected'))
    throw new AppError(503, 'UPSTREAM_UNAVAILABLE', 'Weather could not be refreshed.');
}
export async function runJobs(trigger: 'manual' | 'startup' = 'manual') {
  await Promise.allSettled([
    report('news', ingestNewsJob, trigger),
    report(
      'electricity',
      async () => {
        await getElectricity('today');
        await getElectricity('tomorrow');
        await checkPriceAlerts();
        await notifyElectricityPublication();
      },
      trigger,
    ),
    report('currency', getCurrency, trigger),
    report('weather', refreshWeather, trigger),
    report('markets', refreshWatchlists, trigger),
    report('index-heatmaps', refreshIndexHeatmaps, trigger),
    report('index-constituents', refreshIndexReferences, trigger),
    report('transport-stop-search', warmTransportSearch, trigger),
    report('electricity-summary', precomputeElectricitySummaries, trigger),
    report('cleanup', cleanup, trigger),
    report('remote-retention', remoteRetention, trigger),
    report('market-retention', purgeLicensedMarketData, trigger),
    report('alert-rules', evaluateAlertRules, trigger),
    report('notification-email', deliverQueuedNotifications, trigger),
    report('data-quality', checkDataQuality, trigger),
    report('analytics-retention', analyticsRetention, trigger),
    report('email-retention', emailRetention, trigger),
    report('push-delivery', deliverQueuedPush, trigger),
    report('push-cleanup', cleanupPush, trigger),
    report('narration', processPendingNarration, trigger),
    report('narration-cleanup', cleanupNarration, trigger),
    ...(trigger === 'manual' ? [report('national-transit', refreshNationalTransit, trigger)] : []),
  ]);
}
export function startJobs() {
  if (!config.JOBS_ENABLED) return () => {};
  const schedule = (
    expression: string,
    name: string,
    work: () => Promise<unknown>,
    timezone = ZONE,
  ) => cron.schedule(expression, () => report(name, work, 'cron'), { timezone, noOverlap: true });
  const tasks = [
    schedule('0 4 * * 1', 'classifier-training', () => updateClassifiers('train')),
    schedule('*/10 * * * *', 'news', ingestNewsJob),
    schedule('3-59/10 * * * *', 'display-images', async () => {
      if (await refreshDisplayImages()) {
        await prunePublisherImages();
        await invalidateDeviceFeeds('news');
      }
    }),
    schedule('* * * * *', 'narration', processPendingNarration),
    schedule('*/15 * * * *', 'narration-cleanup', cleanupNarration),
    schedule('*/15 * * * *', 'data-quality', checkDataQuality),
    schedule('*/15 * * * *', 'analytics-retention', analyticsRetention),
    schedule('*/15 * * * *', 'email-retention', emailRetention),
    schedule('* * * * *', 'push-delivery', deliverQueuedPush),
    schedule('17 * * * *', 'push-cleanup', cleanupPush),
    schedule('19 * * * *', 'remote-retention', remoteRetention),
    schedule('0 2 * * *', 'news-recluster', async () => {
      await clusterStories();
      await synchronizeEvents({ backfill: true, emit: true });
      await precomputeNewsRankings();
      await invalidateDeviceFeeds('news');
    }),
    schedule('5 * * * *', 'electricity', async () => {
      await getElectricity('today');
      await getElectricity('tomorrow');
      await checkPriceAlerts();
      await notifyElectricityPublication();
    }),
    schedule(
      '*/5 13-16 * * *',
      'tomorrow',
      async () => {
        await getElectricity('tomorrow');
        await checkPriceAlerts();
        await notifyElectricityPublication();
      },
      'Europe/Berlin',
    ),
    schedule('0 */6 * * *', 'currency', getCurrency),
    schedule('*/15 * * * *', 'weather', refreshWeather),
    schedule('*/5 * * * *', 'markets', refreshWatchlists),
    schedule('* * * * *', 'index-heatmaps', refreshIndexHeatmaps),
    schedule('*/15 * * * * *', 'screen-snapshots', refreshScreenSnapshots),
    schedule('*/5 * * * *', 'transport-stop-search', warmTransportSearch),
    schedule('* * * * *', 'electricity-summary', precomputeElectricitySummaries),
    schedule('10 4 1 * *', 'index-constituents', refreshIndexReferences),
    schedule('*/5 * * * *', 'market-retention', purgeLicensedMarketData),
    schedule('15 3 * * *', 'cleanup', cleanup),
    schedule('*/5 * * * *', 'alert-rules', evaluateAlertRules),
    schedule('* * * * *', 'notification-email', deliverQueuedNotifications),
    schedule('20 */6 * * *', 'national-transit', refreshNationalTransit),
  ];
  tasks.push(schedule('* * * * *', 'digests', buildDailyDigests));
  startupComplete = runJobs('startup');
  void report('national-transit', refreshNationalTransit, 'startup');
  return () => {
    for (const task of tasks) void task.stop();
  };
}
