import { performance } from 'node:perf_hooks';
const buckets = [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10, 30, 120];
type Histogram = { count: number; sum: number; buckets: number[] };
const counters = new Map<string, number>(),
  histograms = new Map<string, Histogram>();
const label = (v: string) =>
  v.replaceAll('\\', '\\\\').replaceAll('"', '\\"').replaceAll('\n', '\\n');
export function increment(name: string, labels: Record<string, string> = {}) {
  const key = name + formatLabels(labels);
  if (!counters.has(key) && counters.size >= 5000) counters.delete(counters.keys().next().value!);
  counters.set(key, (counters.get(key) ?? 0) + 1);
}
function formatLabels(labels: Record<string, string>) {
  return Object.keys(labels).length
    ? '{' +
        Object.entries(labels)
          .map(([k, v]) => `${k}="${label(v)}"`)
          .join(',') +
        '}'
    : '';
}
export function observe(name: string, labels: Record<string, string>, seconds: number) {
  const key = name + formatLabels(labels),
    h = histograms.get(key) ?? { count: 0, sum: 0, buckets: buckets.map(() => 0) };
  if (!histograms.has(key) && histograms.size >= 2000)
    histograms.delete(histograms.keys().next().value!);
  h.count++;
  h.sum += seconds;
  for (let i = 0; i < buckets.length; i++) if (seconds <= buckets[i]!) h.buckets[i]!++;
  histograms.set(key, h);
}
export function startTimer(name: string, labels: Record<string, string>) {
  const started = performance.now();
  return () => observe(name, labels, (performance.now() - started) / 1000);
}
export function endpointLatencyStatistics() {
  const grouped = new Map<
    string,
    { endpoint: string; method: string; requests: number; errors: number; counts: number[] }
  >();
  for (const [key, histogram] of histograms) {
    if (!key.startsWith('hommik_http_request_duration_seconds{')) continue;
    const endpoint = /route="([^"]*)"/.exec(key)?.[1] ?? 'unmatched';
    const method = /method="([^"]*)"/.exec(key)?.[1] ?? 'GET';
    const status = Number(/status="(\d+)"/.exec(key)?.[1]);
    const name = method + ':' + endpoint;
    const row = grouped.get(name) ?? {
      endpoint,
      method,
      requests: 0,
      errors: 0,
      counts: buckets.map(() => 0),
    };
    row.requests += histogram.count;
    if (status >= 400) row.errors += histogram.count;
    histogram.buckets.forEach((n, i) => {
      row.counts[i]! += n;
    });
    grouped.set(name, row);
  }
  return [...grouped.values()]
    .map(({ counts, ...row }) => {
      const quantile = (fraction: number) => {
        const target = row.requests * fraction;
        const i = counts.findIndex((value) => value >= target);
        if (i < 0) return buckets.at(-1)! * 1000;
        const previous = i ? counts[i - 1]! : 0,
          low = i ? buckets[i - 1]! : 0;
        return (
          1000 *
          (low + ((buckets[i]! - low) * (target - previous)) / Math.max(1, counts[i]! - previous))
        );
      };
      return {
        ...row,
        errorRate: row.requests ? row.errors / row.requests : 0,
        p50Ms: quantile(0.5),
        p95Ms: quantile(0.95),
      };
    })
    .sort((a, b) => b.p95Ms - a.p95Ms);
}
export function renderMetrics(gauges: { sseClients: number; connectedDevices: number }) {
  const lines = [
    '# HELP hommik_http_requests_total Completed HTTP requests',
    '# TYPE hommik_http_requests_total counter',
    '# TYPE hommik_upstream_failures_total counter',
    '# TYPE hommik_http_request_duration_seconds histogram',
    '# TYPE hommik_job_duration_seconds histogram',
  ];
  for (const [key, value] of counters) lines.push(`${key} ${value}`);
  for (const [key, h] of histograms) {
    const brace = key.indexOf('{'),
      name = brace < 0 ? key : key.slice(0, brace),
      suffix = brace < 0 ? '' : key.slice(brace + 1, -1);
    for (let i = 0; i < buckets.length; i++)
      lines.push(`${name}_bucket{${suffix ? suffix + ',' : ''}le="${buckets[i]}"} ${h.buckets[i]}`);
    lines.push(
      `${name}_bucket{${suffix ? suffix + ',' : ''}le="+Inf"} ${h.count}`,
      `${name}_count${suffix ? '{' + suffix + '}' : ''} ${h.count}`,
      `${name}_sum${suffix ? '{' + suffix + '}' : ''} ${h.sum}`,
    );
  }
  lines.push(
    '# TYPE hommik_sse_clients gauge',
    `hommik_sse_clients ${gauges.sseClients}`,
    '# TYPE hommik_connected_devices gauge',
    `hommik_connected_devices ${gauges.connectedDevices}`,
  );
  return lines.join('\n') + '\n';
}
