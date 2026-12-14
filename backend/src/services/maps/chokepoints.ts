import { db } from '../../db/client.js';
import { databaseWrite } from '../../db/write.js';
import { geometrySchema } from '../../api/v4-types.js';
import { trafficPositions } from './traffic.js';
import { pointInGeometry } from './geo.js';
export async function chokepoints() {
  const rows = await db.chokepoint.findMany({ orderBy: { id: 'asc' } }),
    state = await db.dataSourceState.findUnique({ where: { id: 'aisstream' } }),
    positions = [...trafficPositions('ships').values()],
    history = await db.chokepointObservation.findMany({
      where: { hour: { gt: new Date(Date.now() - 7 * 86400000), lte: new Date() } },
    });
  return {
    chokepoints: rows.map((r) => {
      const geometry = geometrySchema.parse(r.geometry),
        observations = history.filter((h) => h.chokepointId === r.id);
      return {
        id: r.id,
        name_et: r.nameEt,
        name_en: r.nameEn,
        geometry,
        currentVesselCount: positions.filter(
          (p) => p.geometry.type === 'Point' && pointInGeometry(p.geometry.coordinates, geometry),
        ).length,
        average7d: observations.length
          ? observations.reduce((s, o) => s + o.vesselCount, 0) / observations.length
          : null,
        observedHours: observations.length,
        complete7d: observations.length >= 168,
        updatedAt: state?.lastSuccessAt?.toISOString() ?? new Date().toISOString(),
      };
    }),
    available: Boolean(state?.available),
    updatedAt: state?.lastSuccessAt?.toISOString() ?? new Date().toISOString(),
    stale: !state?.available && positions.length > 0,
  };
}
export async function observeChokepoints(now = new Date()) {
  const data = await chokepoints();
  if (!data.available) return;
  const hour = new Date(Math.floor(+now / 3600000) * 3600000);
  await databaseWrite(() =>
    db.$transaction(async (tx) => {
      for (const p of data.chokepoints)
        await tx.chokepointObservation.upsert({
          where: { chokepointId_hour: { chokepointId: p.id, hour } },
          create: { chokepointId: p.id, hour, vesselCount: p.currentVesselCount, observedAt: now },
          update: { vesselCount: p.currentVesselCount, observedAt: now },
        });
      await tx.chokepointObservation.deleteMany({
        where: { hour: { lt: new Date(+now - 7 * 86400000) } },
      });
    }),
  );
}
