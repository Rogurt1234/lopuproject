import { createHash } from 'node:crypto';
import { DateTime } from 'luxon';
import { z } from 'zod';
import { db } from '../db/client.js';
import { databaseWrite } from '../db/write.js';
import { getElectricity } from './electricity.js';
import { weightedFinal } from './energy-data.js';
import { getPreferences } from './preferences.js';
import { completeRange } from './forecast/merge.js';
import { deliverNotification } from './delivery.js';
import { calendarNow, ZONE } from '../lib/time.js';
import { logger } from '../logger.js';

/** Publication notices reuse explicit electricity-alert / forecast-change subscriptions. */
export async function notifyElectricityPublication() {
  const [alerts, forecasts, rules] = await Promise.all([
    db.priceAlert.findMany({
      where: { enabled: true },
      select: { userId: true },
      distinct: ['userId'],
    }),
    db.forecastSettings.findMany({ where: { notifyChanges: true }, select: { userId: true } }),
    db.alertRule.findMany({
      where: { enabled: true, type: 'price' },
      select: { userId: true, params: true },
    }),
  ]);
  const userIds = [
    ...new Set(
      [
        ...alerts,
        ...forecasts,
        ...rules.filter(
          (row) => z.object({ kind: z.literal('electricity') }).safeParse(row.params).success,
        ),
      ].map((row) => row.userId),
    ),
  ];
  if (!userIds.length) return { notified: 0 };
  const day = calendarNow().setZone(ZONE).startOf('day').plus({ days: 1 }),
    end = day.plus({ days: 1 });
  let notified = 0;
  for (const userId of userIds)
    try {
      const user = await db.user.findUnique({
        where: { id: userId },
        select: { disabledAt: true },
      });
      if (!user || user.disabledAt) continue;
      const prices = await getElectricity('tomorrow', userId);
      if (prices.stale || !completeRange(prices.prices, day.toJSDate(), end.toJSDate())) continue;
      const average = weightedFinal(prices.prices, +day, +end).average;
      if (average === null) continue;
      const date = day.toISODate()!,
        id =
          'electricity-published:' +
          createHash('sha256')
            .update(userId + ':' + date)
            .digest('hex');
      let notice = await db.notification.findUnique({ where: { id } });
      if (!notice) {
        const prefs = await getPreferences(userId),
          english = prefs.language === 'en';
        const amount = average.toLocaleString(english ? 'en-GB' : 'et-EE', {
          maximumFractionDigits: 1,
        });
        try {
          notice = await databaseWrite(() =>
            db.notification.create({
              data: {
                id,
                userId,
                type: 'electricity-published',
                deliveryDate: date,
                title: english
                  ? 'Tomorrow’s electricity prices are published'
                  : 'Homsed elektrihinnad on avaldatud',
                body: english
                  ? `${date}: average final price ${amount} c/kWh with your selected network package.`
                  : `${DateTime.fromISO(date).toFormat('dd.MM')}: keskmine lõpphind sinu võrgupaketiga on ${amount} s/kWh.`,
                data: {
                  date,
                  averageFinalCentsKwh: average,
                  cheapestWindow: prices.cheapestWindow,
                  source: 'official',
                },
              },
            }),
          );
          notified++;
        } catch (error) {
          if (!error || typeof error !== 'object' || !('code' in error) || error.code !== 'P2002')
            throw error;
          notice = await db.notification.findUnique({ where: { id } });
        }
      }
      // Both queues deduplicate by notification ID; retrying recovers interrupted delivery setup.
      if (notice && !notice.readAt) await deliverNotification(notice);
    } catch (error) {
      logger.warn(
        { err: error, userId, operation: 'electricity-publication' },
        'Electricity publication notice will retry',
      );
    }
  return { notified };
}
