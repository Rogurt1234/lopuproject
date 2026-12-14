import { expect, test, type Page } from '@playwright/test';
import { actAsScreen, pairedScreen, type TestScreen } from './device-api';
import { registerAccount, watchProblems } from './support';

/** The contract's shortest scene time: switches come every 10 s. */
const DWELL_MS = 10_000;

type Reveal = { words: number; images: boolean[]; fitted: number };

/** Gives every feed scene the shortest time on screen (the feed is read with the screen's own credential). */
async function shortScenes(page: Page, screen: TestScreen) {
  await page.route('**/api/v1/devices/*/feed**', async (route) => {
    const response = await route.fetch({ headers: { ...route.request().headers(), authorization: `Bearer ${screen.token}` } }).catch(() => null);
    // A refresh still on its way when the test ends is dropped.
    if (!response) return;
    const feed = (await response.json()) as { scenes: Record<string, unknown>[] };
    feed.scenes = feed.scenes.map((scene) => ({ ...scene, dwellMs: DWELL_MS, durationSec: DWELL_MS / 1000 }));
    await route.fulfill({ response, json: feed });
  });
}

/**
 * Records, at the moment a layer becomes visible, whether anything in it was still being prepared: words of a text
 * still being measured, images not yet decoded.
 */
async function watchReveals(page: Page) {
  await page.addInitScript(() => {
    const reveals: Reveal[] = [];
    (window as unknown as { __reveals: Reveal[] }).__reveals = reveals;
    new MutationObserver((records) => {
      for (const record of records) {
        const layer = record.target as HTMLElement;
        if (record.attributeName !== 'style' || layer.style.visibility !== 'visible' || !layer.querySelector('[data-ch-root]')) continue;
        if (layer.dataset.seen === layer.innerHTML.length.toString()) continue;
        layer.dataset.seen = layer.innerHTML.length.toString();
        reveals.push({
          words: layer.querySelectorAll('[data-word]').length,
          images: [...layer.querySelectorAll('img')].map((image) => image.complete && image.naturalWidth > 0),
          fitted: layer.querySelectorAll('[data-ch-line]').length,
        });
      }
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ['style'] });
  });
}

const counter = (page: Page) => page.getByText(/^\d+\/\d+$/);
const position = async (page: Page) => Number(((await counter(page).textContent()) ?? '0/0').split('/')[0]);

test.describe('wall stage', () => {
  test.use({ viewport: { width: 720, height: 1280 } });

  test('each scene is ready before it is seen; a tap holds it, a swipe or the arrows move on; each one is reported', async ({ browser, page, baseURL }) => {
    const owner = await browser.newContext();
    const screen = await pairedScreen(owner, baseURL ?? '');
    await owner.close();
    await actAsScreen(page, screen);
    await shortScenes(page, screen);
    const shown: string[] = [];
    await page.route('**/api/v1/devices/*/now-showing', async (route) => {
      shown.push((route.request().postDataJSON() as { sceneId: string }).sceneId);
      await route.fallback();
    });
    await watchReveals(page);
    await page.goto('/ekraan');

    const stage = page.getByRole('region', { name: 'Seinaekraani stseenid. Puuduta peatamiseks, libista vahetamiseks.' });
    await expect(stage).toBeVisible();
    await expect(counter(page)).toHaveText(/^1\/\d+$/);
    const total = Number(((await counter(page).textContent()) ?? '1/1').split('/')[1]);
    expect(total).toBeGreaterThan(2);

    // The scene time runs out: the next one comes by itself.
    await expect(counter(page)).toHaveText(/^2\/\d+$/, { timeout: DWELL_MS + 8000 });

    // A tap holds the scene (a line says when it goes on); a second tap goes on.
    const box = await stage.boundingBox();
    if (!box) throw new Error('no stage');
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await expect(page.getByRole('status').filter({ hasText: /^Peatatud · jätkub \d+ s pärast$/ })).toBeVisible();
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await expect(page.getByRole('status').filter({ hasText: /^Peatatud/ })).toHaveCount(0);

    // A swipe to the left goes on at once; the left arrow comes back.
    const before = await position(page);
    await page.mouse.move(box.x + box.width * 0.8, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.2, box.y + box.height / 2, { steps: 6 });
    await page.mouse.up();
    await expect.poll(() => position(page), { timeout: 8000 }).toBe((before % total) + 1);
    await stage.focus();
    await page.keyboard.press('ArrowLeft');
    await expect.poll(() => position(page), { timeout: 8000 }).toBe(before);

    // Nothing was ever revealed half-prepared.
    const reveals = await page.evaluate(() => (window as unknown as { __reveals: Reveal[] }).__reveals);
    expect(reveals.length).toBeGreaterThanOrEqual(3);
    for (const reveal of reveals) {
      expect(reveal.words).toBe(0);
      expect(reveal.images.every(Boolean)).toBe(true);
    }
    // Every scene shown from the plan was reported for "Praegu ekraanil".
    await expect.poll(() => shown.length).toBeGreaterThanOrEqual(2);
  });

  test('switches stay smooth with the CPU four times slower', async ({ browser, page, baseURL }) => {
    test.setTimeout(150_000);
    const owner = await browser.newContext();
    const screen = await pairedScreen(owner, baseURL ?? '');
    await owner.close();
    await actAsScreen(page, screen);
    await shortScenes(page, screen);
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    // Measured independently of the stage's own meter: frame times while a switch animates, the time windows of the
    // switches, and every frame whose main-thread work took over 50 ms (Long Animation Frames).
    await page.addInitScript(() => {
      type Probe = { frames: number[]; windows: [number, number][]; long: { start: number; duration: number; detail: string }[] };
      const probe: Probe = { frames: [], windows: [], long: [] };
      (window as unknown as { __probe: Probe }).__probe = probe;
      let last: number | null = null;
      const tick = (now: number) => {
        // Scene switches only: the stage's layers and the parts it moves (not flips inside a scene, the ticker or the line).
        const moving = document.getAnimations().some((animation) => {
          const target = (animation.effect as KeyframeEffect | null)?.target;
          if (animation.playState !== 'running' || !(target instanceof Element)) return false;
          return target.matches('[data-ch], [data-ch-line], [data-ch-root]') || target.parentElement?.getAttribute('aria-roledescription') !== null;
        });
        if (moving) {
          if (last === null) probe.windows.push([now, now]);
          else probe.frames.push(now - last);
          const window = probe.windows[probe.windows.length - 1];
          if (window) window[1] = now;
        }
        last = moving ? now : null;
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
      try {
        type Frame = PerformanceEntry & { renderStart: number; styleAndLayoutStart: number; scripts: { invoker: string; sourceFunctionName: string; duration: number }[] };
        new PerformanceObserver((list) =>
          list.getEntries().forEach((entry) => {
            const frame = entry as Frame;
            const scripts = frame.scripts.map((script) => `${script.invoker} ${script.sourceFunctionName} ${Math.round(script.duration)}ms`).join('; ');
            const end = frame.startTime + frame.duration;
            const detail = `render ${Math.round(end - frame.renderStart)}ms, style+layout ${Math.round(end - frame.styleAndLayoutStart)}ms; ${scripts}`;
            probe.long.push({ start: entry.startTime, duration: entry.duration, detail });
          }),
        ).observe({
          type: 'long-animation-frame',
          buffered: true,
        });
      } catch {
        // No Long Animation Frames in this browser: the frame times still count.
      }
    });
    await watchReveals(page);
    await page.goto('/ekraan');
    await expect(counter(page)).toHaveText(/^1\/\d+$/, { timeout: 20_000 });
    // The first scene and four switches.
    await expect
      .poll(() => page.evaluate(() => (window as unknown as { __reveals: Reveal[] }).__reveals.length), { timeout: 4 * (DWELL_MS + 10_000), intervals: [1000] })
      .toBeGreaterThanOrEqual(5);
    const probe = await page.evaluate(
      () => (window as unknown as { __probe: { frames: number[]; windows: [number, number][]; long: { start: number; duration: number; detail: string }[] } }).__probe,
    );
    const sorted = [...probe.frames].sort((a, b) => a - b);
    const p95 = sorted[Math.ceil(sorted.length * 0.95) - 1] ?? 0;
    // Long frames that overlap a switch: the main thread kept a switch waiting.
    const duringSwitch = probe.long.filter((frame) => probe.windows.some(([from, to]) => frame.start < to && frame.start + frame.duration > from));
    const worst = Math.max(0, ...duringSwitch.map((frame) => frame.duration));
    const summary = `4x CPU: ${probe.windows.length} switch windows, ${probe.frames.length} frames, p95 ${p95.toFixed(1)} ms; long frames ${probe.long.length} in all, ${duringSwitch.length} during switches (worst ${worst.toFixed(0)} ms)`;
    test.info().annotations.push({ type: 'frames', description: summary });
    process.stdout.write(`${summary}\n${duringSwitch.map((frame) => `  ${Math.round(frame.duration)}ms: ${frame.detail}`).join('\n')}\n`);
    expect(probe.frames.length).toBeGreaterThan(30);
    // Under this throttling a switch may lose a frame, but nothing stalls it.
    expect(p95).toBeLessThan(100);
    expect(worst).toBeLessThan(200);
  });
});

test.describe('overview rotation', () => {
  test('the news module rotates with previous, pause and next', async ({ context, page, baseURL }) => {
    await registerAccount(context, baseURL ?? '');
    const problems = watchProblems(page);
    await page.goto('/');
    const news = page.locator('section[aria-labelledby="module-news"]');
    await expect(news).toBeVisible();
    const now = news.getByRole('region', { name: 'Vahelduv esilugu' });
    const controls = now.locator('..');
    const headline = () => now.locator('[data-ch="headline"]').filter({ visible: true }).first().textContent();
    await expect.poll(headline).not.toBe('');
    const first = await headline();
    await controls.getByRole('button', { name: 'Järgmine' }).click();
    await expect.poll(headline, { timeout: 8000 }).not.toBe(first);
    await controls.getByRole('button', { name: 'Eelmine' }).click();
    await expect.poll(headline, { timeout: 8000 }).toBe(first);
    await controls.getByRole('button', { name: 'Peata vahetumine' }).click();
    await expect(controls.getByRole('button', { name: 'Jätka vahetumist' })).toBeVisible();
    expect(problems).toEqual([]);
  });
});

test.describe('wall image cache', () => {
  test('keeps images on the device and evicts the oldest above the feed budget', async ({ page }) => {
    await page.goto('/ekraan');
    await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null), { timeout: 15_000 }).toBe(true);
    const load = (src: string) =>
      page.evaluate(
        (url) =>
          new Promise<void>((resolve, reject) => {
            const image = new Image();
            image.onload = () => resolve();
            image.onerror = () => reject(new Error(url));
            image.src = url;
          }),
        src,
      );
    const kept = () => page.evaluate(async () => (await (await caches.open('hommik-wall-images-v1')).keys()).map((request) => new URL(request.url).pathname));
    await load('/icons/hommik-192.png');
    await expect.poll(kept).toContain('/icons/hommik-192.png');
    await load('/icons/hommik-512.png');
    await expect.poll(kept).toContain('/icons/hommik-512.png');
    // A budget smaller than both images: the least recently used goes first, then the other.
    await page.evaluate(() => navigator.serviceWorker.controller?.postMessage({ type: 'budget', mb: 0.000001 }));
    await expect.poll(kept).not.toContain('/icons/hommik-192.png');
  });
});
