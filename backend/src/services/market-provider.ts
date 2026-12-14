import type { Instrument } from '@prisma/client';
import type { z } from 'zod';
import type { quoteSchema } from './markets.js';
import type { chartPayloadSchema, MarketRange, CandleInterval } from './market-candles.js';
import { legacyLoadChart } from './market-candles.js';
import { legacyQuoteFor } from './market-data.js';
import { legacyMarketProfile } from './market-insights.js';
import { licensedMarketMode } from './market-policy.js';
import { TwelveDataProvider } from './twelvedata-provider.js';
export type ProviderResult<T> = { data: T; updatedAt: string; stale: boolean };
export type ProviderQuote = z.infer<typeof quoteSchema>;
export type ProviderChart = z.infer<typeof chartPayloadSchema>;
export type ProviderProfile = {
  symbol: string;
  name: string;
  exchange: string;
  currency: string;
  sector: string | null;
  marketCap: number | null;
  fiftyTwoWeekLow: number | null;
  fiftyTwoWeekHigh: number | null;
  peRatio: number | null;
  dividendYield: number | null;
  provider: string;
  updatedAt: string;
  stale: boolean;
};
export interface MarketDataProvider {
  readonly id: string;
  readonly commercialDisplay: boolean;
  quote(instrument: Instrument): Promise<ProviderResult<ProviderQuote>>;
  quotes?(instruments: Instrument[], ttlMs: number): Promise<void>;
  chart(
    instrument: Instrument,
    range: MarketRange,
    interval: CandleInterval,
    period?: { from: string; to: string },
  ): Promise<ProviderResult<ProviderChart>>;
  profile(instrument: Instrument): Promise<ProviderProfile>;
}
const legacy: MarketDataProvider = {
  id: 'legacy',
  commercialDisplay: false,
  quote: (i) => legacyQuoteFor(i.symbol),
  chart: (i, r, n, p) => legacyLoadChart(i.symbol, r, n, p),
  profile: (i) => legacyMarketProfile(i.symbol),
};
const licensed = new TwelveDataProvider();
export const marketProvider = (): MarketDataProvider => (licensedMarketMode() ? licensed : legacy);
