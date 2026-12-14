import type { Instrument } from '@prisma/client';
import type { ProviderChart } from '../../src/services/market-provider.js';
import {
  aggregateCandles,
  rangeDays,
  type CandleInterval,
  type MarketRange,
} from '../../src/services/market-candles.js';

const prices: Record<string, number> = {
  EFT1T: 19.25,
  HAE1T: 5.12,
  INF1T: 46.8,
  LVN1T: 5.03,
  NCN1T: 0.79,
  PKG1T: 0.64,
  TVE1T: 10.6,
  TAL1T: 0.68,
  LHV1T: 3.42,
  CPA1T: 2.71,
  TKM1T: 9.18,
  MRK1T: 29.5,
  SFG1T: 1.24,
  TSM1T: 1.09,
  HPR1T: 6.35,
  ARC1T: 1.48,
  DGR1R: 1.32,
  GRG1L: 0.99,
  APG1L: 3.16,
  IGN1L: 20.45,
  ROE1L: 0.91,
  VLP1L: 8.15,
  TEL1L: 1.82,
  AAPL: 238.14,
  MSFT: 432.56,
  NVDA: 156.71,
  GOOGL: 183.25,
  AMZN: 215.39,
  META: 599.48,
  TSLA: 347.52,
  IBM: 259.31,
  JPM: 257.48,
  V: 336.22,
  'SAP.DE': 233.66,
  'ASML.AS': 692.4,
  'SIE.DE': 221.38,
  'MC.PA': 645.5,
  SPY: 603.12,
  QQQ: 523.69,
  '^GSPC': 6058.7,
  '^NDX': 21552.9,
  '^GDAXI': 23048.7,
  BTC: 96240,
  ETH: 3270,
  SOL: 148.2,
  GOLD: 2800,
  BRENT: 76.2,
  TTF: 33.8,
  WHEAT: 550,
};
export const commodityFixtures = [
  { id: 'brent', symbol: 'BRENT', currency: 'USD' },
  { id: 'ttf', symbol: 'TTF', currency: 'EUR' },
  { id: 'gold', symbol: 'GOLD', currency: 'USD' },
  { id: 'wheat', symbol: 'WHEAT', currency: 'USD' },
] as const;

const dayMs = 86400_000;
const closeOffset = 16 * 3600_000;
const utcDay = (time: number) => Math.floor(time / dayMs) * dayMs;
const weekday = (day: number) => new Date(day).getUTCDay();

export function mockMarketSeries(symbol: string, asOf: number, everyDay = false) {
  const seed = Array.from(symbol).reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) % 997, 0);
  const base = prices[symbol] ?? 100 + (seed % 70);
  const precision = base < 5 ? 10000 : 100;
  const round = (price: number) => Math.round(price * precision) / precision;
  const tradingDay = (day: number) => everyDay || (weekday(day) !== 0 && weekday(day) !== 6);
  function priorSession(day: number) {
    do {
      day -= dayMs;
    } while (!tradingDay(day));
    return day;
  }
  const today = utcDay(asOf);
  const lastDay =
    tradingDay(today) && (everyDay || asOf >= today + closeOffset) ? today : priorSession(today);
  const stamp = (day: number) => Math.min(day + closeOffset, asOf);
  const cycle = (offset: number) =>
    0.015 * Math.sin(seed + offset * 1.17) +
    0.05 * Math.sin(seed / 11 + offset / 14) +
    0.08 * Math.cos(seed / 17 + offset / 57);
  const close = (day: number) => {
    const offset = (day - lastDay) / dayMs;
    return round(base * Math.exp(offset * 0.00015 + cycle(offset) - cycle(0)));
  };
  const makeCandle = (time: number, open: number, price: number, volume: number) => ({
    time: new Date(time).toISOString(),
    open,
    high: round(Math.max(open, price) * 1.003),
    low: round(Math.min(open, price) * 0.997),
    close: price,
    volume,
  });
  const dailyCandle = (day: number) =>
    makeCandle(
      stamp(day),
      close(priorSession(day)),
      close(day),
      20000 + ((day / dayMs + seed) % 271) * 747,
    );
  function dailyHistory(from: number, to: number) {
    const rows = [];
    for (
      let day = Math.max(utcDay(from), utcDay(to) - 21000 * dayMs);
      day <= lastDay && day <= to;
      day += dayMs
    ) {
      if (tradingDay(day) && stamp(day) >= from && stamp(day) <= to) rows.push(dailyCandle(day));
    }
    return rows;
  }
  function intradayHistory(from: number, to: number, interval: number) {
    const rows = [];
    const size = interval * 60000;
    const steps = Math.floor((8 * 60) / interval);
    for (const daily of dailyHistory(from, to)) {
      const end = Date.parse(daily.time);
      let open = daily.open;
      for (let step = 1; step <= steps; step++) {
        const time = end - (steps - step) * size;
        const progress = step / steps;
        const price = round(
          daily.open +
            (daily.close - daily.open) * progress +
            daily.close * Math.sin(progress * Math.PI) * Math.sin(seed + progress * 12) * 0.002,
        );
        if (time >= from && time <= to)
          rows.push(makeCandle(time, open, price, Math.round(daily.volume / steps)));
        open = price;
      }
    }
    return rows.slice(-2500);
  }
  const current = dailyCandle(lastDay);
  const change = round(current.close - current.open);
  return {
    current,
    change,
    changePct: Math.round((change / current.open) * 10000) / 100,
    dailyHistory,
    intradayHistory,
  };
}

export function fixtureChart(
  instrument: Pick<Instrument, 'symbol' | 'name' | 'kind' | 'currency'>,
  asOf: number,
  range: MarketRange,
  interval: CandleInterval,
  period?: { from: string; to: string },
): ProviderChart {
  const series = mockMarketSeries(instrument.symbol, asOf, instrument.kind === 'crypto');
  const current = series.current;
  const end = Date.parse(current.time);
  const from = period ? Date.parse(period.from) : utcDay(end) - (rangeDays[range] - 1) * dayMs;
  const to = period ? Math.min(Date.parse(period.to), end) : end;
  const intervalMinutes: Partial<Record<CandleInterval, number>> = {
    '1m': 1,
    '5m': 5,
    '15m': 15,
    '30m': 30,
    '1h': 60,
  };
  const minutes = intervalMinutes[interval];
  const raw = minutes ? series.intradayHistory(from, to, minutes) : series.dailyHistory(from, to);
  const candles = interval === '1wk' || interval === '1mo' ? aggregateCandles(raw, interval) : raw;
  return {
    meta: {
      currency: instrument.currency,
      regularMarketPrice: current.close,
      regularMarketTime: end / 1000,
      previousClose: current.open,
      chartPreviousClose: candles[0]?.open ?? current.open,
      regularMarketChangePercent: series.changePct,
      regularMarketVolume: current.volume,
      fiftyTwoWeekLow: current.close * 0.7,
      fiftyTwoWeekHigh: current.close * 1.2,
      longName: instrument.name,
    },
    candles,
    dividends:
      !minutes && candles.length > 10
        ? [{ time: candles[Math.floor(candles.length / 2)]!.time, amount: 0.2 }]
        : [],
    dividendsAvailable: !minutes,
    splits: [],
    provider: 'fixture',
  };
}
