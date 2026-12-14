import { it, expect } from 'vitest';
import known from './fixtures/electricity-2026-11-27.json' with { type: 'json' };
it.runIf(process.env.LIVE_UPSTREAM_TESTS === 'true')(
  'fetches the historic Elering day and matches the dashboard CSV comparison',
  async () => {
    const url = `https://dashboard.elering.ee/api/nps/price?${new URLSearchParams({ start: known.start, end: known.end })}`;
    const response = await fetch(url, { signal: AbortSignal.timeout(15000) });
    expect(response.ok).toBe(true);
    const result = (await response.json()) as {
      data: { ee: { timestamp: number; price: number }[] };
    };
    const slots = result.data.ee.filter(
      (slot) =>
        slot.timestamp >= Date.parse(known.start) / 1000 &&
        slot.timestamp < Date.parse(known.end) / 1000,
    );
    expect(slots).toEqual(known.slots);
  },
);
