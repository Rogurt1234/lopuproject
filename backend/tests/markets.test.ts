import { afterAll, afterEach, beforeAll, describe, it, expect, vi } from 'vitest';
import { db } from '../src/db/client.js';
import { config } from '../src/config.js';
import { getMarkets } from '../src/services/markets.js';

const mock = vi.fn<typeof fetch>();
const original = { finnhub: config.FINNHUB_KEY, alpha: config.ALPHAVANTAGE_KEY };
beforeAll(() => {
  config.FINNHUB_KEY = '';
  config.ALPHAVANTAGE_KEY = '';
});
afterEach(() => {
  vi.unstubAllGlobals();
  mock.mockReset();
});
afterAll(async () => {
  config.FINNHUB_KEY = original.finnhub;
  config.ALPHAVANTAGE_KEY = original.alpha;
  await db.$disconnect();
});
describe('authenticated global market providers', () => {
  it('maps Alpha Vantage string fields and persists actual observations', async () => {
    config.ALPHAVANTAGE_KEY = 'test-key';
    await db.apiCache.deleteMany({ where: { key: 'quote:TESTAV' } });
    mock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          'Global Quote': {
            '01. symbol': 'TESTAV',
            '05. price': '125.50',
            '09. change': '2.50',
            '10. change percent': '2.0325%',
          },
        }),
      ),
    );
    vi.stubGlobal('fetch', mock);
    const result = await getMarkets(['TESTAV']);
    expect(result.quotes[0]).toEqual({
      symbol: 'TESTAV',
      name: 'TESTAV',
      exchange: 'Unknown',
      price: 125.5,
      currency: 'USD',
      change: 2.5,
      changePct: 2.0325,
      sparkline: [125.5],
    });
    expect(result.stale).toBe(false);
    expect(mock).toHaveBeenCalledTimes(1);
    config.ALPHAVANTAGE_KEY = '';
  });
  it('maps Finnhub profile and quote responses and retains stale quotes on 429', async () => {
    config.FINNHUB_KEY = 'test-key';
    await db.apiCache.deleteMany({ where: { key: { in: ['quote:TESTFH', 'profile:TESTFH'] } } });
    mock.mockResolvedValueOnce(new Response(JSON.stringify({ c: 125, d: 5, dp: 4.1667, pc: 120 })));
    mock.mockResolvedValueOnce(
      new Response(JSON.stringify({ name: 'Test Company', exchange: 'NASDAQ', currency: 'USD' })),
    );
    vi.stubGlobal('fetch', mock);
    const result = await getMarkets(['TESTFH']);
    expect(result.quotes[0]).toEqual({
      symbol: 'TESTFH',
      name: 'Test Company',
      exchange: 'NASDAQ',
      price: 125,
      currency: 'USD',
      change: 5,
      changePct: 4.1667,
      sparkline: [125],
    });
    expect(new Headers(mock.mock.calls[0]![1]!.headers).get('X-Finnhub-Token')).toBe('test-key');
    await getMarkets(['TESTFH']);
    expect(mock).toHaveBeenCalledTimes(2);
    await db.apiCache.update({ where: { key: 'quote:TESTFH' }, data: { expiresAt: new Date(0) } });
    mock.mockResolvedValueOnce(new Response('rate limited', { status: 429 }));
    const fallback = await getMarkets(['TESTFH']);
    expect(fallback.stale).toBe(true);
    expect(fallback.updatedAt).toBe(result.updatedAt);
    expect(fallback.quotes).toEqual(result.quotes);
  });
});
