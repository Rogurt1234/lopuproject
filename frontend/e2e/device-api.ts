import { randomUUID } from 'node:crypto';
import type { APIRequestContext, BrowserContext, Page } from '@playwright/test';
import { fixture, mockAgent } from './agent-mock';
import { ownClient, registerAccount } from './support';

/**
 * A wall screen as the backend sees it, driven over the device API the way the Pi agent does: register, open a
 * setup session (the claim link the screen shows), swap the credential after a claim, acknowledge rotation trials.
 */
export type TestScreen = { deviceId: string; token: string; setupUrl: string; shortCode: string };

const SCREEN = { widthPx: 720, heightPx: 1280, diagonalInch: 7 };

async function json<T>(response: { ok(): boolean; status(): number; text(): Promise<string>; json(): Promise<unknown> }, what: string): Promise<T> {
  if (!response.ok()) throw new Error(`${what}: ${response.status()} ${await response.text()}`);
  return (await response.json()) as T;
}

export async function newScreen(request: APIRequestContext): Promise<TestScreen> {
  const registered = await json<{ deviceId: string; deviceToken: string }>(
    await request.post('/api/v1/devices/register', { headers: ownClient(), data: { hardwareSerial: `E2E-${randomUUID().slice(0, 8).toUpperCase()}`, screenSize: SCREEN } }),
    'register device',
  );
  const session = await json<{ setupUrl: string; shortCode: string }>(
    await request.post(`/api/v1/devices/${registered.deviceId}/setup-session`, {
      headers: { Authorization: `Bearer ${registered.deviceToken}` },
      data: { bootId: randomUUID(), model: 'Raspberry Pi 5', screenSize: SCREEN, orientation: 'portrait' },
    }),
    'setup session',
  );
  return { deviceId: registered.deviceId, token: registered.deviceToken, setupUrl: session.setupUrl, shortCode: session.shortCode };
}

/** After a claim the old bearer only fetches its replacement, as the agent does. */
export async function refreshCredential(request: APIRequestContext, screen: TestScreen): Promise<TestScreen> {
  const next = await json<{ deviceToken: string }>(
    await request.post(`/api/v1/devices/${screen.deviceId}/setup-credential`, { headers: { Authorization: `Bearer ${screen.token}` }, data: {} }),
    'setup credential',
  );
  return { ...screen, token: next.deviceToken };
}

export async function ackRotation(request: APIRequestContext, screen: TestScreen, trialId: string): Promise<void> {
  await json(
    await request.post(`/api/v1/devices/${screen.deviceId}/rotation/${trialId}/ack`, { headers: { Authorization: `Bearer ${screen.token}` }, data: { applied: true } }),
    'rotation ack',
  );
}

/** A screen claimed by a fresh account (signed in on `owner`), with the screen's replacement credential. */
export async function pairedScreen(owner: BrowserContext, baseURL: string): Promise<TestScreen & { email: string }> {
  const screen = await newScreen(owner.request);
  const email = await registerAccount(owner, baseURL, 'Mari');
  const token = new URL(screen.setupUrl).pathname.split('/').pop() ?? '';
  // One phone: the same client address opens the link and claims.
  const phone = ownClient();
  await json(await owner.request.get(`/api/v1/setup/${token}`, { headers: phone }), 'open setup');
  await json(await owner.request.post('/api/v1/setup/claim', { headers: { Origin: baseURL, ...phone }, data: {} }), 'claim');
  return { ...(await refreshCredential(owner.request, screen)), email };
}

/**
 * This page is the Pi: the agent's local routes answer as a claimed screen, and every `/api/v1` call goes to the
 * backend with the screen's bearer token, as the agent's proxy adds it.
 */
export async function actAsScreen(page: Page, screen: TestScreen, options: { timeSynced?: boolean; serverClock?: boolean } = {}): Promise<void> {
  await mockAgent(page, fixture('claimed'), { deviceId: screen.deviceId, timeSynced: options.timeSynced });
  await page.route('**/api/v1/**', async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith('/stream')) return route.fallback();
    const headers = { ...route.request().headers(), authorization: `Bearer ${screen.token}` };
    if (options.serverClock !== false) return route.continue({ headers });
    // Without the server's clock the page keeps its own (fake) time: no time samples, no /time.
    if (url.pathname.endsWith('/time')) return route.fulfill({ status: 503, json: { error: { code: 'UPSTREAM_UNAVAILABLE', message: 'test' } } });
    // A request still on its way when the test ends (a scene report, say) is simply dropped.
    const response = await route.fetch({ headers }).catch(() => null);
    if (!response) return undefined;
    const replyHeaders = { ...response.headers() };
    delete replyHeaders['x-server-time-ms'];
    return route.fulfill({ response, headers: replyHeaders });
  });
}

/** The remote link the screen's corner shows right now (`/r/<token>`). */
export async function remotePath(request: APIRequestContext, screen: TestScreen): Promise<string> {
  const code = await json<{ url: string }>(
    await request.get(`/api/v1/devices/${screen.deviceId}/remote-qr`, { headers: { Authorization: `Bearer ${screen.token}` } }),
    'remote qr',
  );
  return new URL(code.url).pathname;
}

/** The screen picks up its pending commands and acknowledges them, as the agent does; returns their types. */
export async function ackActions(request: APIRequestContext, screen: TestScreen, status: 'completed' | 'failed' = 'completed'): Promise<string[]> {
  const headers = { Authorization: `Bearer ${screen.token}` };
  const list = await json<{ actions: { id: string; type: string }[] }>(await request.get(`/api/v1/devices/${screen.deviceId}/actions`, { headers }), 'actions');
  for (const action of list.actions) {
    await json(await request.post(`/api/v1/devices/${screen.deviceId}/actions/${action.id}/ack`, { headers, data: { status } }), 'ack action');
  }
  return list.actions.map((action) => action.type);
}
