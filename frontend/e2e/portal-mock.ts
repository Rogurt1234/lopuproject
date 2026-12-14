import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Page, Route } from '@playwright/test';

/**
 * The captive portal as the agent serves it: the built page with the CSP from csp.txt (so the inline hashes are
 * checked by the browser), and `/portal/networks` + `/portal/connect` answering like device/agent/portal.mjs.
 */
const dist = process.env.E2E_DIST ?? '';
const page = () => readFileSync(join(dist, 'portal', 'index.html'), 'utf8');
const csp = () => readFileSync(join(dist, 'portal', 'csp.txt'), 'utf8').trim();
export const PORTAL = 'http://192.168.88.1/';

export const NETWORKS = [
  { ssid: 'Naabri võrk', signal: 40, security: 'wpa2-personal' },
  { ssid: 'Kodu', signal: 91, security: 'wpa2-personal' },
  { ssid: 'Kodu', signal: 60, security: 'wpa2-personal' },
  { ssid: 'Kohvik', signal: 70, security: 'open' },
  { ssid: 'Kontor', signal: 80, security: 'unsupported' },
  { ssid: '', signal: 99, security: 'open' },
];

export type Networks = { networks: typeof NETWORKS; scannedAt: string | null; refreshing: boolean; error: string | null };

export async function servePortal(browserPage: Page, options: { screen?: string } = {}) {
  let networks: Networks | 'gone' = { networks: NETWORKS, scannedAt: '2026-12-08T17:00:00.000Z', refreshing: false, error: null };
  let connect: (route: Route) => Promise<void> = (route) => route.fulfill({ status: 202, json: { state: 'connecting' } });
  const bodies: unknown[] = [];
  const foreign: string[] = [];
  browserPage.on('request', (request) => {
    if (!request.url().startsWith(PORTAL)) foreign.push(request.url());
  });
  await browserPage.route(`${PORTAL}**`, async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === '/') {
      const html = options.screen ? page().replace('%HOMMIK_SCREEN%', options.screen) : page();
      return route.fulfill({ status: 200, headers: { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': csp() }, body: html });
    }
    if (url.pathname === '/portal/networks') {
      if (networks === 'gone') return route.abort('connectionrefused');
      return route.fulfill({ json: networks });
    }
    if (url.pathname === '/portal/connect') {
      bodies.push(route.request().postDataJSON());
      return connect(route);
    }
    return route.fulfill({ status: 404, json: { error: { code: 'NOT_FOUND', message: 'Route not found.' } } });
  });
  return {
    bodies,
    foreign,
    networks(next: Networks | 'gone') {
      networks = next;
    },
    connect(next: (route: Route) => Promise<void>) {
      connect = next;
    },
  };
}

