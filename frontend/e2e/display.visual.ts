import { expect, test } from '@playwright/test';
import { claimLink, fixture, frame, mockAgent, type SetupFixture } from './agent-mock';

/** The four supported wall screens (Pi Touch Display 2 portrait, a 1080p portrait panel, 1280×800 and 1080p landscape). */
const SIZES = [
  { width: 720, height: 1280 },
  { width: 1080, height: 1920 },
  { width: 1280, height: 800 },
  { width: 1920, height: 1080 },
];

const opened = frame('setup.opened', { deviceId: 'sim-display', generation: 0, updatedAt: '2026-12-08T17:00:00.000Z' });
const STATES: { name: string; state: () => SetupFixture; frames?: string }[] = [
  { name: 'first-boot', state: () => fixture('first_boot') },
  { name: 'wifi', state: () => fixture('wifi_setup') },
  { name: 'wifi-error', state: () => fixture('error_wrong_password') },
  { name: 'connecting', state: () => fixture('connecting') },
  { name: 'pair', state: () => fixture('online_unclaimed', { claimLink: claimLink() }) },
  { name: 'phone', state: () => fixture('online_unclaimed', { claimLink: claimLink() }), frames: opened },
  { name: 'preview', state: () => fixture('draft_preview', { claimLink: claimLink() }) },
  { name: 'wifi-lost', state: () => fixture('wifi_lost') },
];

for (const size of SIZES) {
  test.describe(`setup screens ${size.width}x${size.height}`, () => {
    test.use({ viewport: size });
    for (const entry of STATES) {
      test(entry.name, async ({ page }) => {
        await mockAgent(page, entry.state(), { frames: entry.frames });
        // A fixed clock keeps the preview's time and date stable between runs.
        await page.clock.setFixedTime(new Date('2026-12-08T07:30:00+02:00'));
        await page.goto('/ekraan');
        await page.evaluate(() => document.fonts.ready);
        await expect(page.locator('h2, section[aria-label]').first()).toBeVisible();
        await page.waitForTimeout(800);
        await expect(page).toHaveScreenshot(`setup-${entry.name}-${size.width}x${size.height}.png`, { maxDiffPixelRatio: 0.002 });
      });
    }
  });
}
