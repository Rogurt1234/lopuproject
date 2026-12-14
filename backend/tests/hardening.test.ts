import { authenticatedRequests } from './helpers/authenticated-requests.js';
import { beforeAll, afterAll, afterEach, it, expect, vi } from 'vitest';
import request from 'supertest';
import { lookup } from 'node:dns/promises';
import { createApp } from '../src/app.js';
import { db } from '../src/db/client.js';
import { seed } from '../src/db/seed.js';
import { config } from '../src/config.js';
import { publicFetch, publicDestination, readLimited } from '../src/lib/public-url.js';
import { withCircuit, CircuitOpen, clearCircuitState } from '../src/lib/circuit.js';
import { acquireJobLease, releaseJobLease, renewJobLease } from '../src/services/job-leases.js';
import { monitoredJob } from '../src/services/monitoring.js';
import { startStreamBroker, closeStreams } from '../src/services/stream.js';
import { trackError } from '../src/services/error-tracking.js';
import { safeError } from '../src/logger.js';
import { cached, writeCache } from '../src/services/cache.js';
import { z } from 'zod';
import type { AddressInfo } from 'node:net';
const viewerRequest = authenticatedRequests();

const app = createApp(),
  admin = request.agent(app).set('Origin', 'http://localhost:5173');
const previousAdmins = config.ADMIN_EMAILS;
let cookie = '';
beforeAll(async () => {
  await seed();
  config.ADMIN_EMAILS = ['hardening@hommik.test'];
  const response = await admin
    .post('/api/v1/auth/register')
    .send({
      email: 'hardening@hommik.test',
      displayName: 'Security',
      password: 'isolated-test-password-752',
    })
    .expect(201);
  cookie = String(response.headers['set-cookie']).split(';')[0]!;
  const registered = await db.user.findUniqueOrThrow({ where: { email: 'hardening@hommik.test' } });
  expect(registered.role).toBe('user');
  await admin.get('/api/v1/admin/status').expect(403);
  await db.user.update({
    where: { id: registered.id },
    data: { role: 'admin', emailVerified: true },
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  clearCircuitState();
});
afterAll(async () => {
  config.ADMIN_EMAILS = previousAdmins;
  await db.$disconnect();
});
it('removes multiline SQL/error messages and invalid error codes from safe logs', () => {
  const error = Object.assign(new Error('secret first line\npassword second line'), {
    code: 'private token',
  });
  const text = JSON.stringify(safeError(error));
  expect(text).not.toMatch(/secret|password|private token/);
  expect(text).toContain('hardening.test');
});
it('recovers an expired real cache after the cooldown despite frequent readers', async () => {
  const key = 'cooldown-regression';
  await writeCache(key, { value: 1 }, -1);
  const load = vi
      .fn()
      .mockRejectedValueOnce(new Error('provider offline'))
      .mockResolvedValue({ value: 2 }),
    parse = z.object({ value: z.number() }).parse,
    now = Date.now();
  expect((await cached(key, 60000, parse, load)).stale).toBe(true);
  const clock = vi.spyOn(Date, 'now');
  for (let i = 1; i <= 20; i++) {
    clock.mockReturnValue(now + i * 1000);
    expect((await cached(key, 60000, parse, load)).stale).toBe(true);
  }
  expect(load).toHaveBeenCalledTimes(1);
  clock.mockReturnValue(now + 31000);
  const recovered = await cached(key, 60000, parse, load);
  expect(recovered).toMatchObject({ stale: false, data: { value: 2 } });
  expect(load).toHaveBeenCalledTimes(2);
});
it('assigns a fresh request id and enforces cookie-write origins and metrics permissions', async () => {
  const first = await viewerRequest(app)
    .get('/live')
    .set('X-Request-ID', 'attacker-controlled')
    .expect(200);
  expect(first.headers['x-request-id']).toMatch(/^[a-f0-9-]{36}$/);
  await viewerRequest(app).get('/ready').expect(200);
  await viewerRequest(app).get('/metrics').expect(403);
  const metrics = await admin.get('/metrics').set('Cookie', cookie).expect(200);
  expect(metrics.text).toContain('# TYPE hommik_http_request_duration_seconds histogram');
  await request(app).post('/api/v1/auth/logout').set('Cookie', cookie).expect(403);
  await request(app)
    .post('/api/v1/auth/logout')
    .set('Cookie', cookie)
    .set('Origin', 'https://malicious.example')
    .expect(403);
  await admin.get('/api/v1/admin/status').expect(200);
  await admin.get('/api/v1/admin/dead-letters?limit=1').expect(200);
});
it.each([
  'http://127.0.0.1',
  'http://169.254.169.254/latest',
  'http://[::1]',
  'https://localhost',
  'https://metadata.internal',
  'https://user:pass@example.com',
  'http://example.com:8080',
])('rejects private or credentialed URL %s', async (url) => {
  await expect(publicDestination(url, AbortSignal.timeout(1000))).rejects.toThrow();
});
it('rejects mixed DNS answers and private redirects, and never forwards credentials across origins', async () => {
  const dns = vi.mocked(lookup);
  dns.mockResolvedValueOnce([
    { address: '8.8.8.8', family: 4 },
    { address: '10.0.0.1', family: 4 },
  ] as never);
  await expect(
    publicDestination('https://publisher.example', AbortSignal.timeout(1000)),
  ).rejects.toThrow('Private');
  const fetcher = vi
    .fn()
    .mockResolvedValue(
      new Response(null, { status: 302, headers: { location: 'http://169.254.169.254/latest' } }),
    );
  vi.stubGlobal('fetch', fetcher);
  await expect(publicFetch('https://publisher.example')).rejects.toThrow();
  expect(fetcher).toHaveBeenCalledTimes(1);
  fetcher.mockResolvedValue(
    new Response(null, { status: 302, headers: { location: 'https://other.example/path' } }),
  );
  for (const name of ['Authorization', 'X-Finnhub-Token'])
    await expect(
      publicFetch('https://publisher.example', { headers: { [name]: 'secret' } }),
    ).rejects.toThrow('Credentialed');
});
it('caps chunked responses while streaming rather than after buffering', async () => {
  let cancelled = false;
  const response = new Response(
    new ReadableStream({
      start(controller) {
        controller.enqueue(new Uint8Array(100));
        controller.enqueue(new Uint8Array(100));
      },
      cancel() {
        cancelled = true;
      },
    }),
  );
  await expect(readLimited(response, 150)).rejects.toThrow('RESPONSE_TOO_LARGE');
  expect(cancelled).toBe(true);
});
it('records permanent HTTP failures without treating them as retryable outages', async () => {
  const fetcher = vi
    .fn()
    .mockImplementation(() => Promise.resolve(new Response('access denied', { status: 403 })));
  vi.stubGlobal('fetch', fetcher);
  for (let i = 0; i < 6; i++)
    expect((await publicFetch('https://denied.example/resource')).status).toBe(403);
  expect(fetcher).toHaveBeenCalledTimes(6);
  expect(await db.fetchFailure.findFirst({ where: { provider: 'denied.example' } })).toMatchObject({
    code: 'HTTP_403',
    attempts: 6,
  });
});
it('opens a failed-provider circuit and records only hashed paths without credentials', async () => {
  const limit = config.CIRCUIT_FAILURE_THRESHOLD;
  const failure = () => Promise.reject(new Error('private upstream text'));
  for (let i = 0; i < limit; i++)
    await expect(
      withCircuit('https://provider.example/user-secret?token=private', failure),
    ).rejects.toThrow();
  await expect(
    withCircuit('https://provider.example/another', async () => 1),
  ).rejects.toBeInstanceOf(CircuitOpen);
  const rows = await db.fetchFailure.findMany({ where: { provider: 'provider.example' } });
  expect(rows[0]?.attempts).toBe(limit);
  expect(JSON.stringify(rows)).not.toMatch(/user-secret|private/);
});
it('atomically excludes competing runners, allows expired takeover and rejects old-owner renewal', async () => {
  const name = 'test-lock-' + Date.now();
  const [a, b] = await Promise.all([acquireJobLease(name), acquireJobLease(name)]);
  expect([a, b].filter(Boolean)).toHaveLength(1);
  const first = (a ?? b)!;
  await db.jobLease.update({ where: { name }, data: { expiresAt: new Date(0) } });
  const next = await acquireJobLease(name);
  expect(next).not.toBeNull();
  expect(await renewJobLease(first)).toBe(false);
  await releaseJobLease(first);
  expect(await renewJobLease(next!)).toBe(true);
  await releaseJobLease(next!);
});
it('records a skipped duplicate job without executing its effects', async () => {
  const lease = await acquireJobLease('duplicate-test');
  const action = vi.fn();
  expect(await monitoredJob('duplicate-test', action)).toBeUndefined();
  expect(action).not.toHaveBeenCalled();
  expect(
    await db.jobRun.findFirst({
      where: { name: 'duplicate-test' },
      orderBy: { startedAt: 'desc' },
    }),
  ).toMatchObject({ status: 'skipped', error: 'LEASE_HELD' });
  await releaseJobLease(lease!);
});
it('allows one recovery probe and closes the circuit after provider recovery', async () => {
  const realNow = Date.now();
  for (let i = 0; i < config.CIRCUIT_FAILURE_THRESHOLD; i++)
    await withCircuit('https://recover.example', async () => {
      throw new Error('offline');
    }).catch(() => undefined);
  vi.spyOn(Date, 'now').mockReturnValue(realNow + config.CIRCUIT_RESET_MS + 1000);
  let finish: () => void = () => {};
  const probe = withCircuit(
    'https://recover.example',
    () =>
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
  );
  await expect(withCircuit('https://recover.example', async () => 1)).rejects.toBeInstanceOf(
    CircuitOpen,
  );
  finish();
  await probe;
  expect(await withCircuit('https://recover.example', async () => 42)).toBe(42);
});
it('sends a minimized Sentry envelope without the DSN credential in the URL or exception text', async () => {
  const original = config.SENTRY_DSN;
  config.SENTRY_DSN = 'https://publickey@sentry.example/42';
  const fetcher = vi.fn().mockResolvedValue(new Response('{}'));
  vi.stubGlobal('fetch', fetcher);
  try {
    await trackError(new Error('secret-password SQL /personal/path'), 'request-example');
    expect(fetcher).toHaveBeenCalledTimes(1);
    const [url, options] = fetcher.mock.calls[0]!;
    expect(String(url)).toBe('https://sentry.example/api/42/envelope/');
    expect(options.body).toContain('request-example');
    expect(options.body).not.toMatch(/secret-password|SQL|personal/);
    expect(new Headers(options.headers).get('X-Sentry-Auth')).toContain('sentry_key=publickey');
  } finally {
    config.SENTRY_DSN = original;
  }
});
it('fans out rows written by another replica and closes a remotely revoked cookie stream', async () => {
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const base = 'http://127.0.0.1:' + (server.address() as AddressInfo).port,
    stop = await startStreamBroker(),
    controller = new AbortController();
  try {
    const response = await fetch(base + '/api/v1/stream', {
      headers: { Cookie: cookie },
      signal: controller.signal,
    });
    expect(response.status).toBe(200);
    const reader = response.body!.getReader();
    let initial = '';
    while (!initial.includes('event: notification.unread\n')) {
      const chunk = await reader.read();
      if (chunk.done) throw new Error('Stream closed before unread snapshot');
      initial += new TextDecoder().decode(chunk.value);
    }
    const row = await db.streamMessage.create({
      data: {
        type: 'electricity.published',
        payload: {
          area: 'ee',
          date: new Date().toISOString().slice(0, 10),
          resolutionMinutes: 15,
          slotCount: 96,
          updatedAt: new Date().toISOString(),
          stale: false,
        },
        origin: 'real',
      },
    });
    let frame = '';
    while (!frame.includes('id: ' + row.id + '\n')) {
      const chunk = await reader.read();
      if (chunk.done) throw new Error('Stream closed before replica frame');
      frame += new TextDecoder().decode(chunk.value);
    }
    const user = await db.user.findUniqueOrThrow({ where: { email: 'hardening@hommik.test' } });
    await db.session.deleteMany({ where: { userId: user.id } });
    const end = await reader.read();
    expect(end.done).toBe(true);
  } finally {
    controller.abort();
    await stop();
    closeStreams();
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
