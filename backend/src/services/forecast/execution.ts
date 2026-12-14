import { DateTime } from 'luxon';
import { db } from '../../db/client.js';
import { config } from '../../config.js';
import { energySettings, priceFinal } from '../energy.js';
export async function officialExecutionPrice(
  userId: string,
  planned: { source?: 'official' | 'forecast'; finalCentsKwh: number } | undefined,
  now = new Date(),
) {
  if (!planned || planned.source === 'forecast') return false;
  const start = DateTime.fromJSDate(now, { zone: 'Europe/Tallinn' }).startOf('day'),
    [stamp, slot] = await Promise.all([
      db.apiCache.findUnique({ where: { key: 'electricity:' + start.toJSDate().toISOString() } }),
      db.electricityPrice.findFirst({
        where: { area: 'ee', from: { lte: now }, to: { gt: now } },
        orderBy: { from: 'desc' },
      }),
    ]);
  if (
    !stamp ||
    +stamp.expiresAt <= +now ||
    (config.NODE_ENV !== 'test' && stamp.origin !== 'real') ||
    !slot
  )
    return false;
  const actual = (
    await priceFinal(
      [{ from: slot.from.toISOString(), to: slot.to.toISOString(), price: slot.priceEurMwh }],
      await energySettings(userId),
      start.toJSDate(),
    )
  ).prices[0]!;
  return Math.abs(actual.finalCentsKwh - planned.finalCentsKwh) < 1e-8;
}
