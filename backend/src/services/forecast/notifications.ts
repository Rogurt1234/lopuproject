import { createHash } from 'node:crypto';
import { DateTime } from 'luxon';
import { db } from '../../db/client.js';
import { databaseWrite } from '../../db/write.js';
import { logger } from '../../logger.js';
import { getElectricityForecast } from './read.js';
import { dailyOutlook } from './outlook.js';
import { getPreferences } from '../preferences.js';
import { energySettings, tariffCatalog } from '../energy.js';
import { getElectricity, cheapestWindow } from '../electricity.js';
import { publishStream } from '../stream.js';
import { serializeNotification } from '../notifications.js';
import { deliverNotification } from '../delivery.js';
import type { ForecastWindow, ForecastSettings } from '../../api/forecast-types.js';
export function significantForecastChange(
  previous: number,
  current: number,
  settings: ForecastSettings,
) {
  const difference = current - previous,
    percent = (difference / Math.max(Math.abs(previous), 0.1)) * 100;
  return {
    significant:
      Math.abs(difference) >= settings.minChangeCentsKwh &&
      Math.abs(percent) >= settings.minChangePercent,
    difference,
    percent,
  };
}
async function tonightSuggestion(
  userId: string,
  tomorrowAverage: number,
): Promise<ForecastWindow | null> {
  const data = await getElectricity('today', userId);
  if (data.stale || !data.available) return null;
  const now = DateTime.now().setZone('Europe/Tallinn'),
    evening = now.startOf('day').set({ hour: 17 }),
    from = Math.ceil(Math.max(+now, +evening) / 900000) * 900000,
    rows = data.prices.filter((slot) => Date.parse(slot.from) >= from),
    best = cheapestWindow(
      rows.map((slot) => ({ from: slot.from, to: slot.to, price: slot.finalCentsKwh })),
      3,
    );
  if (!best || best.avgPrice >= tomorrowAverage) return null;
  return {
    date: now.toISODate()!,
    from: best.from,
    to: best.to,
    hours: 3,
    kwh: null,
    avgFinalCentsKwhP50: best.avgPrice,
    costEurP10: null,
    costEurP50: null,
    costEurP90: null,
    source: 'official',
    confidence: 'high',
  };
}
export async function evaluateForecastChanges() {
  const users = await db.forecastSettings.findMany({ where: { notifyChanges: true } }),
    catalogs = new Map<string, Awaited<ReturnType<typeof tariffCatalog>>>();
  let notified = 0,
    evaluated = 0;
  for (const settings of users)
    try {
      const data = await getElectricityForecast(7, settings.userId, false);
      if (data.stale || !data.generatedAt) continue;
      const preferences = await getPreferences(settings.userId),
        language: string = preferences.language,
        summary = dailyOutlook(data, language === 'en' ? 'en' : 'et'),
        energy = await energySettings(settings.userId),
        today = DateTime.now().setZone('Europe/Tallinn').toISODate()!;
      for (const day of summary.days) {
        evaluated++;
        if (!catalogs.has(day.date))
          catalogs.set(
            day.date,
            await tariffCatalog(DateTime.fromISO(day.date, { zone: 'Europe/Tallinn' }).toJSDate()),
          );
        const catalog = catalogs.get(day.date)!,
          fingerprint = createHash('sha256')
            .update(
              JSON.stringify({
                energy,
                components: catalog.components,
                network: catalog.networks.filter(
                  (network) =>
                    network.operator === energy.operator && network.package === energy.package,
                ),
              }),
            )
            .digest('hex'),
          snapshotId = createHash('sha256')
            .update(
              JSON.stringify({
                date: day.date,
                average: day.avgFinalCentsKwh,
                source: day.source,
                model: data.modelVersion,
              }),
            )
            .digest('hex'),
          old = await db.forecastNoticeState.findUnique({
            where: { userId_date: { userId: settings.userId, date: day.date } },
          });
        if (old?.snapshotId === snapshotId && old.tariffFingerprint === fingerprint) continue;
        const change =
            old && old.tariffFingerprint === fingerprint
              ? significantForecastChange(old.avgFinalCentsKwh, day.avgFinalCentsKwh, settings)
              : null,
          direction = change && change.difference > 0 ? 'up' : 'down',
          key = [day.date, today, direction].join(':'),
          id =
            'forecast:' +
            createHash('sha256')
              .update(settings.userId + ':' + key)
              .digest('hex'),
          suggestion =
            change?.significant &&
            change.difference > 0 &&
            day.date === DateTime.now().setZone('Europe/Tallinn').plus({ days: 1 }).toISODate()
              ? await tonightSuggestion(settings.userId, day.avgFinalCentsKwh)
              : null,
          price = day.avgFinalCentsKwh.toLocaleString(language === 'en' ? 'en-GB' : 'et-EE', {
            maximumFractionDigits: 1,
          }),
          body =
            language === 'en'
              ? `${day.date}: average final price ${price} c/kWh; the outlook has changed. ${suggestion ? 'A cheaper published window is available this evening.' : ''}`.trim()
              : `${day.date}: keskmine lõpphind ${price} s/kWh; varasem hinnang on muutunud. ${suggestion ? 'Täna õhtul on olemas soodsam avaldatud hinnaga ajavahemik.' : ''}`.trim();
        const notice = await databaseWrite(() =>
          db.$transaction(async (tx) => {
            await tx.forecastNoticeState.upsert({
              where: { userId_date: { userId: settings.userId, date: day.date } },
              create: {
                userId: settings.userId,
                date: day.date,
                snapshotId,
                avgFinalCentsKwh: day.avgFinalCentsKwh,
                tariffFingerprint: fingerprint,
                notifiedKey: change?.significant ? key : null,
              },
              update: {
                snapshotId,
                avgFinalCentsKwh: day.avgFinalCentsKwh,
                tariffFingerprint: fingerprint,
                ...(change?.significant ? { notifiedKey: key } : {}),
              },
            });
            if (!change?.significant || (await tx.notification.findUnique({ where: { id } })))
              return null;
            return tx.notification.create({
              data: {
                id,
                userId: settings.userId,
                type: 'forecast',
                title:
                  language === 'en'
                    ? 'Hommik: electricity outlook'
                    : 'Hommik: elektri hinnaprognoos',
                body,
                deliveryDate: today,
                data: {
                  date: day.date,
                  previousFinalCentsKwh: old!.avgFinalCentsKwh,
                  currentFinalCentsKwh: day.avgFinalCentsKwh,
                  changePercent: change.percent,
                  suggestedWindow: suggestion,
                },
              },
            });
          }),
        );
        if (notice) {
          notified++;
          await publishStream(
            'alert.triggered',
            {
              ruleId: 'forecast',
              notification: serializeNotification(notice),
              updatedAt: notice.createdAt.toISOString(),
              stale: false,
            },
            undefined,
            'real',
            settings.userId,
          );
          await deliverNotification(notice);
        }
      }
    } catch (error) {
      logger.warn({ err: error, userId: settings.userId }, 'Forecast change evaluation failed');
    }
  return { evaluated, notified };
}
