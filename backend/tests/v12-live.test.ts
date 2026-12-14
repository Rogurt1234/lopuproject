import { beforeAll, afterAll, expect, it, vi } from 'vitest';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import WebSocket, { WebSocketServer } from 'ws';
import { db } from '../src/db/client.js';
import { config } from '../src/config.js';
import { LiveMarketService } from '../src/services/market-live.js';
import { AisService } from '../src/services/maps/ais-stream.js';
import { invalidateFeatureRules } from '../src/services/flags/index.js';

const initial = {
  MOCK_MODE: config.MOCK_MODE,
  HOMMIK_ENVIRONMENT: config.HOMMIK_ENVIRONMENT,
  FINNHUB_KEY: config.FINNHUB_KEY,
  FINNHUB_WS_ENABLED: config.FINNHUB_WS_ENABLED,
  MARKET_DATA_COMMERCIAL: config.MARKET_DATA_COMMERCIAL,
  AISSTREAM_KEY: config.AISSTREAM_KEY,
};
let server: WebSocketServer,
  market: LiveMarketService,
  ais: AisService,
  connections = 0;
beforeAll(async () => {
  Object.assign(config, {
    MOCK_MODE: false,
    HOMMIK_ENVIRONMENT: 'live-flags-test',
    FINNHUB_KEY: 'isolated-local-test-key',
    FINNHUB_WS_ENABLED: true,
    MARKET_DATA_COMMERCIAL: false,
    AISSTREAM_KEY: 'isolated-local-test-key',
  });
  await db.featureFlag.createMany({
    data: ['integration.finnhub', 'integration.ais'].map((key) => ({
      key,
      environment: 'live-flags-test',
      scopeType: 'global',
      scopeId: '',
      enabled: false,
    })),
  });
  invalidateFeatureRules();
  server = new WebSocketServer({ host: '127.0.0.1', port: 0 });
  await once(server, 'listening');
  const url = 'ws://127.0.0.1:' + (server.address() as AddressInfo).port;
  server.on('connection', () => {
    connections++;
  });
  market = new LiveMarketService(() => new WebSocket(url));
  ais = new AisService(() => new WebSocket(url));
});
afterAll(async () => {
  market.stop();
  ais.stop();
  for (const client of server.clients) client.terminate();
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await db.featureFlag.deleteMany({ where: { environment: 'live-flags-test' } });
  Object.assign(config, initial);
  invalidateFeatureRules();
  await db.$disconnect();
});
it('keeps global providers disconnected while disabled, reconnects when enabled and closes them after a kill switch', async () => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
  try {
    await market.start({ poll: false });
    await ais.start();
    expect(connections).toBe(0);
    await db.featureFlag.updateMany({
      where: { environment: 'live-flags-test' },
      data: { enabled: true },
    });
    invalidateFeatureRules();
    await vi.advanceTimersByTimeAsync(5000);
    await vi.waitFor(() => expect(connections).toBe(2), { timeout: 6500, interval: 25 });
    expect(server.clients.size).toBe(2);
    await db.featureFlag.updateMany({
      where: { environment: 'live-flags-test' },
      data: { enabled: false },
    });
    invalidateFeatureRules();
    await vi.advanceTimersByTimeAsync(5000);
    await vi.waitFor(() => expect(server.clients.size).toBe(0), { timeout: 6500, interval: 25 });
  } finally {
    vi.useRealTimers();
  }
});
