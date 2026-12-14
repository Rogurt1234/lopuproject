type PostTask = (task: () => void, options: { priority: 'background'; signal: AbortSignal; delay?: number }) => Promise<void>;

/**
 * Runs `job` in an idle window of the main thread: `scheduler.postTask` at background priority where the browser has
 * it, `requestIdleCallback` otherwise (at most `timeoutMs` late), a short timeout as the last resort. Returns a
 * function that cancels it.
 */
export function whenIdle(job: () => void, { delayMs = 0, timeoutMs = 2000 }: { delayMs?: number; timeoutMs?: number } = {}): () => void {
  const host = globalThis as { scheduler?: { postTask?: PostTask } };
  const postTask = host.scheduler?.postTask;
  if (typeof postTask === 'function') {
    const controller = new AbortController();
    postTask.call(host.scheduler, job, { priority: 'background', signal: controller.signal, delay: delayMs }).catch(() => undefined);
    return () => controller.abort();
  }
  let handle: number | undefined;
  const timer = setTimeout(() => {
    if (typeof requestIdleCallback === 'function') handle = requestIdleCallback(() => job(), { timeout: timeoutMs });
    else job();
  }, delayMs);
  return () => {
    clearTimeout(timer);
    if (handle !== undefined) cancelIdleCallback(handle);
  };
}

/** The next animation frame, as a promise (a switch starts on a frame boundary). */
export function nextFrame(): Promise<number> {
  return new Promise((resolve) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(resolve) : setTimeout(() => resolve(performance.now()), 16)));
}
