import { DateTime } from 'luxon';
import { config } from '../config.js';
import { ZONE } from '../lib/time.js';
import type { PriceSlot } from './electricity.js';

export function priceUnits(priceEurMwh: number, vatRate = config.ELECTRICITY_VAT_RATE) {
  return {
    priceEurMwh,
    priceCentsKwh: priceEurMwh / 10,
    priceCentsKwhWithVat: (priceEurMwh / 10) * (1 + vatRate),
  };
}
export const withUnits = (slot: PriceSlot) => ({ ...slot, ...priceUnits(slot.price) });
export function windowUnits(avgPrice: number) {
  const units = priceUnits(avgPrice);
  return {
    avgPriceEurMwh: units.priceEurMwh,
    avgPriceCentsKwh: units.priceCentsKwh,
    avgPriceCentsKwhWithVat: units.priceCentsKwhWithVat,
  };
}
export function hourlyAverages(slots: readonly PriceSlot[]) {
  const groups = new Map<number, PriceSlot[]>();
  for (const slot of slots) {
    const start = DateTime.fromISO(slot.from).setZone(ZONE).startOf('hour').toMillis();
    groups.set(start, [...(groups.get(start) ?? []), slot]);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => a - b)
    .flatMap(([start, values]) => {
      const sorted = values.sort((a, b) => Date.parse(a.from) - Date.parse(b.from));
      let expected = start,
        weighted = 0;
      for (const slot of sorted) {
        if (Date.parse(slot.from) !== expected) return [];
        const duration = Date.parse(slot.to) - expected;
        if (duration <= 0) return [];
        weighted += slot.price * duration;
        expected = Date.parse(slot.to);
      }
      if (expected !== start + 3600_000) return [];
      return [
        withUnits({
          from: new Date(start).toISOString(),
          to: new Date(expected).toISOString(),
          price: weighted / 3600_000,
        }),
      ];
    });
}
