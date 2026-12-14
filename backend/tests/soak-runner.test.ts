import { it, expect } from 'vitest';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { processStats, samplingInterruption, createCpuCounter } from '../scripts/soak-sampling.mjs';
async function exitedChild() {
  const child = spawn(process.execPath, ['-e', ''], { windowsHide: true, stdio: 'ignore' });
  await once(child, 'exit');
  if (!child.pid) throw new Error('No child PID');
  return child.pid;
}
it('samples live resources while a previously enumerated browser process has exited', async () => {
  const closed = await exitedChild(),
    sample = await processStats([process.pid, closed]);
  expect(sample.rss).toBeGreaterThan(0);
  expect(sample.observedPids).toContain(process.pid);
  expect(sample.missingPids).toContain(closed);
  if (process.platform === 'win32') expect(sample.windowsHandles).toBeGreaterThan(0);
  else expect(sample.fileDescriptors).toBeGreaterThan(0);
});
it('returns an explicitly empty resource sample when all enumerated children have exited', async () => {
  const closed = await exitedChild(),
    sample = await processStats([closed]);
  expect(sample.rss).toBe(0);
  expect(sample.observedPids).toEqual([]);
  expect(sample.missingPids).toEqual([closed]);
});
it('rejects invalid process IDs before constructing an OS command', async () => {
  for (const ids of [[], [0], [-1], [NaN], [Infinity], [1.5]])
    await expect(processStats(ids)).rejects.toThrow('positive process IDs');
});
it('accepts regular samples and rejects a suspended-host gap even when a day of wall time passed', () => {
  const start = Date.parse('2026-12-01T21:15:00Z');
  expect(samplingInterruption(null, start)).toBeNull();
  expect(samplingInterruption(start, start + 60000)).toBeNull();
  expect(samplingInterruption(start, start + 180000)).toBeNull();
  expect(samplingInterruption(start, start + 86400000)).toMatchObject({
    reason: 'sampling-gap',
    gapSeconds: 86400,
  });
  expect(samplingInterruption(start, start - 1000)).toMatchObject({ reason: 'clock-regression' });
});
it('retains observed CPU after a renderer exits or its PID is reused', () => {
  const cpu = createCpuCounter();
  expect(
    cpu([
      { id: 1, cpuTime: 10 },
      { id: 2, cpuTime: 1 },
    ]),
  ).toBe(11);
  expect(cpu([{ id: 1, cpuTime: 12 }])).toBe(13);
  expect(
    cpu([
      { id: 1, cpuTime: 13 },
      { id: 3, cpuTime: 0.1 },
    ]),
  ).toBeCloseTo(14.1);
  expect(
    cpu([
      { id: 1, cpuTime: 14 },
      { id: 3, cpuTime: 0.2 },
    ]),
  ).toBeCloseTo(15.2);
  expect(cpu([{ id: 1, cpuTime: 0.2 }])).toBeCloseTo(15.4);
  expect(() => cpu([{ id: 1, cpuTime: NaN }])).toThrow('Invalid browser CPU sample');
});
