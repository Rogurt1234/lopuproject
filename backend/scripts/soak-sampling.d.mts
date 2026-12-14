export type ProcessResources = {
  fileDescriptors: number | null;
  windowsHandles: number | null;
  rss: number;
  observedPids: number[];
  missingPids: number[];
};
export function processStats(ids: readonly number[]): Promise<ProcessResources>;
export function createCpuCounter(): (
  processes: readonly { id: number | string; cpuTime: number }[],
) => number;
export function samplingInterruption(
  previousMs: number | null,
  currentMs: number,
  maximumGapMs?: number,
): null | {
  reason: 'clock-regression' | 'sampling-gap';
  gapSeconds: number;
  lastSampleAt: string;
  resumedAt: string;
};
