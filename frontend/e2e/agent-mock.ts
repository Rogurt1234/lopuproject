import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Page } from '@playwright/test';

/** The Pi agent's setup states used in browser tests. */
export type SetupFixture = Record<string, unknown> & { state: string; paired: boolean; network: string };
export const setupFixtures = JSON.parse(
  readFileSync(fileURLToPath(new URL('../../device/tests/setup.json', import.meta.url)), 'utf8'),
) as Record<string, SetupFixture>;

export function fixture(name: string, patch: Record<string, unknown> = {}): SetupFixture {
  const base = setupFixtures[name];
  if (!base) throw new Error(`no setup fixture ${name}`);
  return { ...structuredClone(base), ...patch };
}

/** A claim link that expires `minutes` from now (the fixture's own one is in the past). */
export function claimLink(shortCode = 'K7Q-4MP', token = 'FEU-HuzmiTHI6pqJYoqArw', minutes = 30) {
  return { setupUrl: `https://hommik.example/seo/${token}`, shortCode, expiresAt: new Date(Date.now() + minutes * 60_000).toISOString() };
}

/**
 * Serves the agent's local routes the way device/agent/server.mjs does: `/local/status`, the setup snapshot and its
 * `setup.state` event stream (reconnecting every 300 ms, so `set()` reaches the page quickly), the renderer heartbeat,
 * and the device stream with optional frames.
 */
export async function mockAgent(page: Page, initial: SetupFixture, options: { timeSynced?: boolean; frames?: string; deviceId?: string } = {}) {
  let current = initial;
  let frames = options.frames ?? ': idle\n\n';
  await page.route('**/local/status', (route) =>
    route.fulfill({
      json: {
        deviceId: options.deviceId ?? 'sim-display',
        online: current.network !== 'none',
        offline: current.network === 'none',
        paired: current.paired,
        statusText_et: current.network === 'none' ? 'Ühendus puudub' : 'Ühendatud',
        statusText_en: current.network === 'none' ? 'Offline' : 'Connected',
        lastDataAt: null,
        timeSynced: options.timeSynced ?? true,
        clockOffsetMs: 0,
      },
    }),
  );
  await page.route('**/local/setup/state', (route) => route.fulfill({ json: current }));
  await page.route('**/local/setup/events', (route) =>
    route.fulfill({
      status: 200,
      headers: { 'content-type': 'text/event-stream', 'cache-control': 'no-store' },
      body: `retry: 300\nevent: setup.state\ndata: ${JSON.stringify(current)}\n\n`,
    }),
  );
  await page.route('**/local/heartbeat', (route) => route.fulfill({ json: { accepted: true } }));
  await page.route('**/api/v1/stream**', (route) =>
    route.fulfill({ status: 200, headers: { 'content-type': 'text/event-stream', 'cache-control': 'no-store' }, body: frames }),
  );
  return {
    set(next: SetupFixture) {
      current = next;
    },
    frames(next: string) {
      frames = next;
    },
  };
}

/** One SSE frame as the device stream sends it (cursor ids are 1–10 digits). */
export const frame = (event: string, data: unknown, id = '1') => `id: ${id}\nevent: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
