import { defineConfig } from '@playwright/test';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** The runner starts the preview and API against an isolated PostgreSQL database. */
export default defineConfig({
  testDir: '.',
  outputDir: join(tmpdir(), 'hommik-frontend-browser-tests'),
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['dot']],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:4176',
    // Locally the installed Chrome; CI installs Playwright's Chromium.
    channel: process.env.CI ? undefined : 'chrome',
    viewport: { width: 1280, height: 900 },
    locale: 'et-EE',
    timezoneId: 'Europe/Tallinn',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'smoke', testMatch: /.*\.smoke\.ts$/ },
    { name: 'visual', testMatch: /.*\.visual\.ts$/ },
    { name: 'soak', testMatch: /.*\.soak\.ts$/, timeout: 3 * 60 * 60_000 },
  ],
});
