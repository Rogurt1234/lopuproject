import { afterEach, expect, it, vi } from 'vitest';
import { withOutboundDeadline } from '../src/lib/deadline.js';
afterEach(() => vi.useRealTimers());

it('caps an attempted longer outbound timeout at eight seconds', async () => {
  vi.useFakeTimers();
  let observed: AbortSignal | undefined;
  const task = withOutboundDeadline(async (signal) => {
    observed = signal;
    return new Promise<never>(() => {});
  }, 60000);
  const failure = expect(task).rejects.toMatchObject({ name: 'TimeoutError' });
  await vi.advanceTimersByTimeAsync(8000);
  await failure;
  expect(observed?.aborted).toBe(true);
});

it('keeps the timeout result when a provider resolves in its abort handler', async () => {
  vi.useFakeTimers();
  const task = withOutboundDeadline(
    (signal) =>
      new Promise<number>((resolve) => {
        signal.addEventListener('abort', () => resolve(42), { once: true });
      }),
    20,
  );
  const failure = expect(task).rejects.toMatchObject({ name: 'TimeoutError' });
  await vi.advanceTimersByTimeAsync(20);
  await failure;
});

it('clears the deadline after success and preserves immediate provider failures', async () => {
  vi.useFakeTimers();
  let observed: AbortSignal | undefined;
  expect(
    await withOutboundDeadline(async (signal) => {
      observed = signal;
      return 42;
    }, 20),
  ).toBe(42);
  await vi.advanceTimersByTimeAsync(100);
  expect(observed?.aborted).toBe(false);
  await expect(
    withOutboundDeadline(async () => {
      throw new Error('provider failed');
    }),
  ).rejects.toThrow('provider failed');
});
