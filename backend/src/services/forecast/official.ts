import { db } from '../../db/client.js';
import { dataOrigin } from '../../lib/data.js';
export async function officialElectricityPrices(from: Date, to: Date) {
  const [collected, market] = await Promise.all([
    db.forecastObservation.findMany({
      where: {
        ...dataOrigin(),
        kind: 'price',
        area: 'EE',
        provider: 'elering-prices',
        validAt: { gte: from, lt: to },
      },
      orderBy: { validAt: 'asc' },
    }),
    db.electricityPrice.findMany({
      where: { area: 'ee', from: { gte: from, lt: to } },
      orderBy: { from: 'asc' },
    }),
  ]);
  const prices = new Map<string, { from: string; to: string; price: number }>();
  for (const row of collected) {
    const values = row.values;
    if (
      values &&
      typeof values === 'object' &&
      !Array.isArray(values) &&
      typeof values.price === 'number'
    )
      prices.set(row.validAt.toISOString(), {
        from: row.validAt.toISOString(),
        to: row.to.toISOString(),
        price: values.price,
      });
  }
  for (const row of market)
    prices.set(row.from.toISOString(), {
      from: row.from.toISOString(),
      to: row.to.toISOString(),
      price: row.priceEurMwh,
    });
  return [...prices.values()].sort((a, b) => a.from.localeCompare(b.from));
}
