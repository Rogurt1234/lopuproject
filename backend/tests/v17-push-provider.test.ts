import { afterEach, it, expect, vi } from 'vitest';
import * as webPush from 'web-push';
import { config } from '../src/config.js';
import { pushProvider } from '../src/services/push/provider.js';
import { publicDestination } from '../src/lib/public-url.js';
import { testVapidConfig, testSubscriptionKeys } from './support/push.js';
import { db } from '../src/db/client.js';
import { clearCircuitState, circuitStatus } from '../src/lib/circuit.js';
vi.mock('web-push', () => ({ sendNotification: vi.fn() }));
vi.mock('../src/lib/public-url.js', () => ({
  publicDestination: vi.fn(async () => ({ address: { address: '8.8.8.8', family: 4 } })),
}));
const original = {
  VAPID_PUBLIC_KEY: config.VAPID_PUBLIC_KEY,
  VAPID_PRIVATE_KEY: config.VAPID_PRIVATE_KEY,
  VAPID_SUBJECT: config.VAPID_SUBJECT,
  MOCK_MODE: config.MOCK_MODE,
};
afterEach(async () => {
  Object.assign(config, original);
  vi.clearAllMocks();
  vi.useRealTimers();
  clearCircuitState();
  await db.apiCache.deleteMany({ where: { key: { startsWith: 'push:cooldown:' } } });
});
const subscription = () => ({
  endpoint: 'https://fcm.googleapis.com/fcm/send/isolated-test',
  ...testSubscriptionKeys(),
});
it('encrypts using per-request VAPID and a pinned agent with bounded TTL', async () => {
  Object.assign(config, testVapidConfig());
  vi.mocked(webPush.sendNotification).mockResolvedValueOnce({
    statusCode: 201,
    body: '',
    headers: {},
  });
  expect(await pushProvider.send(subscription(), 'source text', 7200)).toEqual({
    kind: 'accepted',
  });
  const options = vi.mocked(webPush.sendNotification).mock.calls[0]![2]!;
  expect(options).toMatchObject({
    TTL: 3600,
    timeout: 8000,
    vapidDetails: { publicKey: config.VAPID_PUBLIC_KEY },
  });
  expect(options.agent).toBeDefined();
  expect(publicDestination).toHaveBeenCalledOnce();
});
for (const statusCode of [404, 410])
  it('treats provider ' + statusCode + ' as an expired subscription', async () => {
    Object.assign(config, testVapidConfig());
    vi.mocked(webPush.sendNotification).mockRejectedValueOnce({ statusCode });
    expect(await pushProvider.send(subscription(), 'source text', 300)).toEqual({
      kind: 'expired',
    });
  });
it('keeps rate limits distinct and bounds their retry timing', async () => {
  Object.assign(config, testVapidConfig());
  vi.mocked(webPush.sendNotification).mockRejectedValueOnce({
    statusCode: 429,
    headers: { 'retry-after': '300' },
  });
  expect(await pushProvider.send(subscription(), 'source text', 300)).toEqual({
    kind: 'rate-limited',
    retryAfterMs: 300000,
    attempted: true,
  });
});
it('does not expose raw provider errors and never sends after destination validation fails', async () => {
  Object.assign(config, testVapidConfig());
  vi.mocked(webPush.sendNotification).mockRejectedValueOnce(
    new Error('Private endpoint and credential'),
  );
  expect(await pushProvider.send(subscription(), 'source text', 300)).toEqual({ kind: 'failed' });
  vi.mocked(webPush.sendNotification).mockClear();
  vi.mocked(publicDestination).mockRejectedValueOnce(new Error('Private destination rejected'));
  expect(await pushProvider.send(subscription(), 'source text', 300)).toEqual({ kind: 'failed' });
  expect(webPush.sendNotification).not.toHaveBeenCalled();
});
it('shares a hostname cooldown across subscriptions without another network attempt', async () => {
  Object.assign(config, testVapidConfig());
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-03T08:00:00Z'));
  vi.mocked(webPush.sendNotification).mockRejectedValueOnce({
    statusCode: 429,
    headers: { 'retry-after': '300' },
  });
  await pushProvider.send(subscription(), 'source text', 600);
  vi.mocked(webPush.sendNotification).mockClear();
  const next = subscription();
  next.endpoint += '-another';
  expect(await pushProvider.send(next, 'source text', 600)).toEqual({
    kind: 'rate-limited',
    retryAfterMs: 300000,
    attempted: false,
  });
  expect(webPush.sendNotification).not.toHaveBeenCalled();
  expect(circuitStatus().find((row) => row.provider === 'fcm.googleapis.com')!.state).toBe(
    'closed',
  );
});
it('does not open a provider outage for ordinary expired recipients or send in mock mode', async () => {
  Object.assign(config, testVapidConfig());
  vi.mocked(webPush.sendNotification).mockRejectedValue({ statusCode: 410 });
  for (let i = 0; i < 6; i++)
    expect(await pushProvider.send(subscription(), 'source text', 300)).toEqual({
      kind: 'expired',
    });
  expect(circuitStatus().find((row) => row.provider === 'fcm.googleapis.com')!.state).toBe(
    'closed',
  );
  vi.mocked(webPush.sendNotification).mockClear();
  config.MOCK_MODE = true;
  expect(await pushProvider.send(subscription(), 'source text', 300)).toEqual({ kind: 'failed' });
  expect(webPush.sendNotification).not.toHaveBeenCalled();
});
