import { expect, test, type CDPSession, type Page } from '@playwright/test';
import { actAsScreen, pairedScreen } from './device-api';

/** How long the wall runs unattended (minutes); `SOAK_MINUTES` shortens it for a trial. */
const MINUTES = Number(process.env.SOAK_MINUTES ?? 120);
const SAMPLE_MS = Math.min(10, MINUTES / 4) * 60_000;
const SIZES = [
  { width: 720, height: 1280 },
  { width: 1080, height: 1920 },
  { width: 1280, height: 800 },
  { width: 1920, height: 1080 },
] as const;

type Sample = { minute: number; heapMb: number; nodes: number; switches: number };

/** Heap after a full garbage collection, the document's node count, and how many scenes have been revealed. */
async function sample(page: Page, cdp: CDPSession, minute: number): Promise<Sample> {
  await cdp.send('HeapProfiler.collectGarbage');
  const heap = (await cdp.send('Runtime.getHeapUsage')) as { usedSize: number };
  const metrics = (await cdp.send('Performance.getMetrics')) as { metrics: { name: string; value: number }[] };
  const switches = await page.evaluate(() => (window as unknown as { __switches: number }).__switches);
  return {
    minute,
    heapMb: Math.round((heap.usedSize / 1_048_576) * 10) / 10,
    nodes: metrics.metrics.find((metric) => metric.name === 'Nodes')?.value ?? 0,
    switches,
  };
}

test('the wall runs unattended at four sizes: switching, no errors, memory flat', async ({ browser, baseURL }) => {
  const owner = await browser.newContext();
  const screen = await pairedScreen(owner, baseURL ?? '');
  await owner.close();

  const walls: { size: string; page: Page; cdp: CDPSession; errors: string[]; samples: Sample[] }[] = [];
  for (const size of SIZES) {
    const context = await browser.newContext({ viewport: size, serviceWorkers: 'block' });
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('console', (message) => {
      if (message.type() === 'error' && !/Failed to load resource/.test(message.text())) errors.push(message.text().slice(0, 200));
    });
    page.on('pageerror', (error) => errors.push(error.message.slice(0, 200)));
    await actAsScreen(page, screen);
    // Counts scene reveals: a stage layer turning visible.
    await page.addInitScript(() => {
      (window as unknown as { __switches: number }).__switches = 0;
      new MutationObserver((records) => {
        for (const record of records) {
          const layer = record.target as HTMLElement;
          if (record.attributeName === 'style' && layer.style.visibility === 'visible' && layer.querySelector('[data-ch-root]')) {
            (window as unknown as { __switches: number }).__switches += 1;
          }
        }
      }).observe(document, { subtree: true, attributes: true, attributeFilter: ['style'] });
    });
    await page.goto('/ekraan');
    const cdp = await context.newCDPSession(page);
    await cdp.send('Performance.enable');
    walls.push({ size: `${size.width}x${size.height}`, page, cdp, errors, samples: [] });
  }

  const started = Date.now();
  for (let elapsed = 0; elapsed <= MINUTES * 60_000; elapsed += SAMPLE_MS) {
    if (elapsed > 0) await walls[0]?.page.waitForTimeout(Math.max(0, started + elapsed - Date.now()));
    for (const wall of walls) wall.samples.push(await sample(wall.page, wall.cdp, Math.round(elapsed / 60_000)));
  }

  const report = walls
    .map((wall) => `${wall.size}: ${wall.samples.map((s) => `${s.minute}m ${s.heapMb} MB ${s.nodes} nodes ${s.switches} switches`).join(' | ')}; errors ${wall.errors.length}`)
    .join('\n');
  test.info().annotations.push({ type: 'soak', description: report });
  process.stdout.write(`${report}\n`);

  for (const wall of walls) {
    expect(wall.errors, wall.size).toEqual([]);
    // Scenes keep switching in every window.
    for (let index = 1; index < wall.samples.length; index++) {
      expect(wall.samples[index]!.switches, `${wall.size} at ${wall.samples[index]!.minute} min`).toBeGreaterThan(wall.samples[index - 1]!.switches);
    }
    // Memory flat. What is in memory depends on which two scenes the layers hold (a chart has thousands of nodes),
    // so the peaks are compared: the second half of the run may not reach above the first half's (after warm-up).
    const warm = wall.samples.slice(1);
    const half = Math.ceil(warm.length / 2);
    const peak = (samples: Sample[], key: 'heapMb' | 'nodes') => Math.max(...samples.map((s) => s[key]));
    const [early, late] = [warm.slice(0, half), warm.slice(half)];
    if (late.length > 0) {
      expect(peak(late, 'heapMb'), `${wall.size} heap`).toBeLessThan(peak(early, 'heapMb') * 1.25 + 5);
      expect(peak(late, 'nodes'), `${wall.size} nodes`).toBeLessThan(peak(early, 'nodes') * 1.25 + 200);
    }
  }
});
