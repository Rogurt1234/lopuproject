import { z } from 'zod';
import { db } from '../../db/client.js';
import { config } from '../../config.js';
export { ais, AisService, parseAis, purgeAis } from './ais-stream.js';
function vesselType(code: number | null) {
  if (code === null || code === 0) return ['Teadmata', 'Unknown'];
  if (code >= 80 && code < 90) return ['Tanker', 'Tanker'];
  if (code >= 70 && code < 80) return ['Kaubalaev', 'Cargo'];
  if (code >= 60 && code < 70) return ['Reisilaev', 'Passenger'];
  if (code === 30) return ['Kalalaev', 'Fishing'];
  if (code === 36 || code === 37) return ['Väikelaev', 'Sailing/pleasure'];
  if (code === 31 || code === 32) return ['Puksiir', 'Tug'];
  return ['Muu', 'Other'];
}
export async function shipStats() {
  const to = new Date(),
    from = new Date(+to - 86400_000),
    rows = await db.shipPresence.findMany({
      where: {
        lastSeenAt: { gte: from },
        ...(config.NODE_ENV !== 'test' ? { origin: 'real' } : {}),
      },
      orderBy: { lastSeenAt: 'asc' },
    }),
    vessels = new Map(rows.map((row) => [row.mmsi, row.shipType])),
    counts = new Map<number | null, number>();
  for (const type of vessels.values()) counts.set(type, (counts.get(type) ?? 0) + 1);
  const state = await db.dataSourceState.findUnique({ where: { id: 'aisstream' } }),
    stats = z
      .object({
        connected: z.boolean().optional(),
        coverageSince: z.string().nullable().optional(),
      })
      .safeParse(state?.stats),
    coverage = stats.success ? (stats.data.coverageSince ?? null) : null,
    connected = stats.success && Boolean(stats.data.connected);
  return {
    area: 'gulf-of-finland' as const,
    from: from.toISOString(),
    to: to.toISOString(),
    totalVessels: vessels.size,
    byType: [...counts]
      .map(([code, count]) => ({
        code,
        name_et: vesselType(code)[0]!,
        name_en: vesselType(code)[1]!,
        count,
      }))
      .sort((a, b) => b.count - a.count),
    coverageStartedAt: coverage,
    complete24h: Boolean(
      state?.available && connected && coverage && Date.parse(coverage) <= +from,
    ),
    available: Boolean(state?.available && connected),
    updatedAt: state?.lastSuccessAt?.toISOString() ?? to.toISOString(),
    stale: Boolean(state?.lastError && state.lastSuccessAt),
  };
}
