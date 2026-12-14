import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { readFile, readdir } from 'node:fs/promises';
const execute = promisify(execFile);

/** Processes may exit between Chromium's enumeration and the OS resource query. */
export async function processStats(ids) {
  if (!ids.length || ids.some((id) => !Number.isSafeInteger(id) || id <= 0))
    throw new TypeError('Expected positive process IDs');
  const wanted = [...new Set(ids)];
  if (process.platform === 'win32') {
    const script = `$hommikSoakProcesses = @(Get-Process -Id ${wanted.join(',')} -ErrorAction SilentlyContinue)
ConvertTo-Json -InputObject @($hommikSoakProcesses | Select-Object Id,WorkingSet64,HandleCount) -Compress
exit 0`;
    const result = await execute('powershell.exe', ['-NoProfile', '-Command', script], {
      windowsHide: true,
      timeout: 10000,
    });
    const rows = JSON.parse(result.stdout.trim() || '[]');
    if (
      !Array.isArray(rows) ||
      rows.some(
        (row) =>
          !Number.isSafeInteger(row.Id) ||
          !Number.isFinite(row.WorkingSet64) ||
          !Number.isFinite(row.HandleCount),
      )
    )
      throw new Error('Invalid process resource sample');
    return {
      fileDescriptors: null,
      windowsHandles: rows.reduce((sum, row) => sum + row.HandleCount, 0),
      rss: rows.reduce((sum, row) => sum + row.WorkingSet64, 0),
      observedPids: rows.map((row) => row.Id),
      missingPids: wanted.filter((id) => !rows.some((row) => row.Id === id)),
    };
  }
  let fileDescriptors = 0,
    rss = 0;
  const observedPids = [],
    missingPids = [];
  for (const id of wanted) {
    try {
      const descriptors = await readdir('/proc/' + id + '/fd'),
        status = await readFile('/proc/' + id + '/status', 'utf8');
      const memory = /VmRSS:\s+(\d+)/.exec(status);
      if (!memory) throw new Error('Process no longer has a resident set');
      fileDescriptors += descriptors.length;
      rss += Number(memory[1]) * 1024;
      observedPids.push(id);
    } catch (error) {
      if (
        error &&
        typeof error === 'object' &&
        'code' in error &&
        !['ENOENT', 'ESRCH'].includes(error.code)
      )
        throw error;
      missingPids.push(id);
    }
  }
  return { fileDescriptors, windowsHandles: null, rss, observedPids, missingPids };
}

/** A suspended host cannot provide evidence of uninterrupted operation. */
export function samplingInterruption(previousMs, currentMs, maximumGapMs = 180000) {
  if (previousMs === null) return null;
  const gap = currentMs - previousMs;
  if (gap >= 0 && gap <= maximumGapMs) return null;
  return {
    reason: gap < 0 ? 'clock-regression' : 'sampling-gap',
    gapSeconds: gap / 1000,
    lastSampleAt: new Date(previousMs).toISOString(),
    resumedAt: new Date(currentMs).toISOString(),
  };
}

/** Observed CPU remains cumulative when Chromium replaces a process. */
export function createCpuCounter() {
  let total = 0;
  const previous = new Map();
  return (processes) => {
    const alive = new Set();
    for (const process of processes) {
      const id = Number(process.id),
        time = process.cpuTime;
      if (!Number.isSafeInteger(id) || id <= 0 || !Number.isFinite(time) || time < 0)
        throw new TypeError('Invalid browser CPU sample');
      const before = previous.get(id);
      total += before === undefined || time < before ? time : time - before;
      previous.set(id, time);
      alive.add(id);
    }
    for (const id of previous.keys()) if (!alive.has(id)) previous.delete(id);
    return total;
  };
}
