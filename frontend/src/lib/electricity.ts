import { useSyncExternalStore } from 'react';
import type { FinalSlot, PriceBreakdown } from '../api/types';
import { readStorage, writeStorage } from './storage';

export type PriceLevel = 'cheap' | 'mid' | 'dear';

/** EUR/MWh → cents per kWh. */
export const toCents = (eurPerMwh: number) => eurPerMwh / 10;

/**
 * What a price shows: the final price people pay per kWh (energy, margin, network, state fees and
 * VAT, for the chosen package), or the bare exchange price. Final is the default everywhere.
 */
export type PriceMode = 'final' | 'spot';

type Slot = Pick<FinalSlot, 'price'> & Partial<Pick<FinalSlot, 'finalCentsKwh' | 'spotCentsKwh'>>;

/** The slot's price in cents/kWh for the mode; older slots without final fields fall back to spot. */
export function slotCents(slot: Slot, mode: PriceMode): number {
  if (mode === 'final' && typeof slot.finalCentsKwh === 'number') return slot.finalCentsKwh;
  return typeof slot.spotCentsKwh === 'number' ? slot.spotCentsKwh : toCents(slot.price);
}

/** The four parts a final price is drawn in: energy (with margin), network, state fees, VAT. */
export type PriceComponent = 'energy' | 'network' | 'state' | 'vat';
export const PRICE_COMPONENTS: PriceComponent[] = ['energy', 'network', 'state', 'vat'];

export function componentsOf(breakdown: PriceBreakdown): Record<PriceComponent, number> {
  return {
    energy: breakdown.energy + breakdown.sellerMargin,
    network: breakdown.network,
    state: breakdown.renewable + breakdown.supplySecurity + breakdown.balancing + breakdown.excise,
    vat: breakdown.vat,
  };
}

/** Splits the day's prices into thirds so colours are relative to that day, not a fixed scale. */
export function levelsOf(values: number[]): (value: number) => PriceLevel {
  const sorted = [...values].sort((a, b) => a - b);
  const low = sorted[Math.floor(sorted.length / 3)] ?? 0;
  const high = sorted[Math.floor((sorted.length * 2) / 3)] ?? 0;
  return (value) => (value < low ? 'cheap' : value >= high ? 'dear' : 'mid');
}

/** The same thirds for slots in the given mode. */
export function priceLevels(prices: Slot[], mode: PriceMode = 'spot'): (slot: Slot) => PriceLevel {
  const level = levelsOf(prices.map((slot) => slotCents(slot, mode)));
  return (slot) => level(slotCents(slot, mode));
}

export const levelClass: Record<PriceLevel, string> = {
  cheap: 'text-cheap',
  mid: 'text-ink',
  dear: 'text-dear',
};

/* The chosen mode is shared by the dashboard, /elekter and the wall display, and remembered here. */
const KEY = 'hommik.priceMode';
const listeners = new Set<() => void>();
let mode: PriceMode = readStorage(KEY, (value) => (value === 'spot' ? 'spot' : null)) ?? 'final';

export function setPriceMode(next: PriceMode): void {
  mode = next;
  writeStorage(KEY, next);
  listeners.forEach((listener) => listener());
}

export function usePriceMode(): [PriceMode, (mode: PriceMode) => void] {
  const value = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => mode,
  );
  return [value, setPriceMode];
}
