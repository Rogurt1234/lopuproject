import type { BrowserContext, Page } from '@playwright/test';

export const PASSWORD = 'Smoke-parool-2026';

const octet = () => 1 + Math.floor(Math.random() * 254);
/**
 * Each person or screen a helper creates comes from its own address (the test stack trusts one proxy hop), so the
 * backend's per-address sign-up limits count them separately, as they would for real people.
 */
export const ownClient = () => ({ 'X-Forwarded-For': `10.${octet()}.${octet()}.${octet()}` });

/** A fresh account for one test, signed in on this context (the session cookie lands in the context). */
export async function registerAccount(context: BrowserContext, baseURL: string, name = 'Kati') {
  const email = `smoke-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.test`;
  const response = await context.request.post('/api/v1/auth/register', {
    headers: { Origin: baseURL, ...ownClient() },
    data: { email, password: PASSWORD, displayName: name },
  });
  if (response.status() !== 201) throw new Error(`register ${response.status()} ${await response.text()}`);
  await context.addInitScript(() => window.localStorage.setItem('hommik.session', 'true'));
  return email;
}

export type Problems = string[];

/**
 * Everything that would make a page look broken: console errors, uncaught exceptions and failed API calls.
 * `allow` lists API paths whose failure is the point of the test (e.g. a 401 before sign-in).
 */
export function watchProblems(page: Page, allow: RegExp[] = []): Problems {
  const problems: Problems = [];
  page.on('console', (message) => {
    if (message.type() !== 'error') return;
    const text = message.text();
    // The browser also logs every failed request; those are reported once below, with their status.
    if (/Failed to load resource/.test(text)) return;
    problems.push(`console: ${text.slice(0, 200)}`);
  });
  page.on('pageerror', (error) => problems.push(`pageerror: ${error.message.slice(0, 200)}`));
  page.on('response', (response) => {
    const url = new URL(response.url());
    if (!url.pathname.startsWith('/api/') || response.status() < 400) return;
    if (allow.some((pattern) => pattern.test(url.pathname))) return;
    problems.push(`${response.status()} ${response.request().method()} ${url.pathname}`);
  });
  return problems;
}

/**
 * Resolves once no API request (other than the long-lived streams) has been in flight for `quietMs`, or after
 * `timeoutMs`. Playwright's `networkidle` never settles while an EventSource is open.
 */
export function trackApi(page: Page) {
  const pending = new Set<unknown>();
  let lastChange = Date.now();
  const isApi = (url: string) => {
    const { pathname } = new URL(url);
    return pathname.startsWith('/api/') && !pathname.endsWith('/stream') && !pathname.endsWith('/events');
  };
  page.on('request', (request) => {
    if (!isApi(request.url())) return;
    pending.add(request);
    lastChange = Date.now();
  });
  const done = (request: unknown) => {
    if (pending.delete(request)) lastChange = Date.now();
  };
  page.on('requestfinished', done);
  page.on('requestfailed', done);
  return async function settle(quietMs = 600, timeoutMs = 15_000) {
    const until = Date.now() + timeoutMs;
    while (Date.now() < until) {
      if (pending.size === 0 && Date.now() - lastChange >= quietMs) return true;
      await page.waitForTimeout(100);
    }
    return false;
  };
}
