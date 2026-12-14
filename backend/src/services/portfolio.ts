import type { Holding } from '@prisma/client';
import { db } from '../db/client.js';
import { marketQuotes } from './market-data.js';
import { exchangeRates } from './currency-history.js';
import { AppError } from '../lib/errors.js';
export function valueHolding(
  holding: Pick<Holding, 'quantity' | 'buyPrice' | 'currency'>,
  quote: { price: number; currency: string } | undefined,
  rates: Record<string, number>,
) {
  const buyFx = rates[holding.currency],
    currentFx = quote ? rates[quote.currency] : undefined;
  if (!buyFx || !currentFx || !quote)
    return {
      currentPrice: quote?.price ?? null,
      currentValueEur: null,
      costEur: null,
      profitLossEur: null,
      profitLossPct: null,
    };
  const costEur = (holding.quantity * holding.buyPrice) / buyFx,
    currentValueEur = (holding.quantity * quote.price) / currentFx,
    profitLossEur = currentValueEur - costEur;
  return {
    currentPrice: quote.price,
    currentValueEur,
    costEur,
    profitLossEur,
    profitLossPct: costEur === 0 ? null : (profitLossEur / costEur) * 100,
  };
}
export async function portfolio(userId: string) {
  const rows = await db.holding.findMany({ where: { userId }, orderBy: { id: 'asc' } });
  let rates: Record<string, number> = { EUR: 1 },
    quotes: Awaited<ReturnType<typeof marketQuotes>>['quotes'] = [],
    stale = false;
  if (rows.length) {
    const results = await Promise.allSettled([
      exchangeRates(),
      marketQuotes([...new Set(rows.map((row) => row.symbol))]),
    ]);
    const fx = results[0],
      market = results[1];
    if (fx.status === 'fulfilled') {
      rates = fx.value.byCode;
      stale ||= fx.value.stale;
    } else stale = true;
    if (market.status === 'fulfilled') {
      quotes = market.value.quotes;
      stale ||= market.value.stale;
    } else stale = true;
  }
  const valued = rows.map(({ userId: _owner, ...holding }) => ({
    ...holding,
    ...valueHolding(
      holding,
      quotes.find((quote) => quote.symbol === holding.symbol),
      rates,
    ),
  }));
  const totalCostEur = valued.reduce((sum, row) => sum + (row.costEur ?? 0), 0),
    totalValueEur = valued.reduce((sum, row) => sum + (row.currentValueEur ?? 0), 0),
    profitLossEur = totalValueEur - totalCostEur;
  return {
    holdings: valued.map((row) => ({
      ...row,
      allocationPct:
        row.currentValueEur === null
          ? null
          : totalValueEur === 0
            ? 0
            : (row.currentValueEur / totalValueEur) * 100,
    })),
    totalCostEur,
    totalValueEur,
    profitLossEur,
    profitLossPct: totalCostEur === 0 ? null : (profitLossEur / totalCostEur) * 100,
    partial: valued.some((row) => row.currentValueEur === null),
    updatedAt: new Date().toISOString(),
    stale,
  };
}
export async function checkInstrument(symbol: string) {
  if (!(await db.instrument.findFirst({ where: { symbol, active: true } })))
    throw new AppError(
      400,
      'INVALID_INSTRUMENT',
      'Choose an active instrument from /markets/search.',
    );
}
export async function dailyPortfolioChange(userId: string) {
  const holdings = await db.holding.findMany({ where: { userId } });
  if (!holdings.length) return { changeEur: 0, stale: false };
  const [fx, data] = await Promise.all([
    exchangeRates(),
    marketQuotes([...new Set(holdings.map((row) => row.symbol))]),
  ]);
  let changeEur = 0;
  for (const holding of holdings) {
    const quote = data.quotes.find((row) => row.symbol === holding.symbol),
      rate = quote ? fx.byCode[quote.currency] : undefined;
    if (!quote || !rate) return { changeEur: null, stale: true };
    changeEur += (holding.quantity * quote.change) / rate;
  }
  return { changeEur, stale: fx.stale || data.stale };
}
