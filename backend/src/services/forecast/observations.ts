import { createHash } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { db } from '../../db/client.js';
import { databaseWrite } from '../../db/write.js';
export type ObservationInput = {
  provider: string;
  kind: string;
  area: string;
  pointId?: string;
  validAt: Date;
  to: Date;
  issuedAt?: Date | null;
  availableAt: Date;
  provenance: 'historical-final' | 'observed' | 'reanalysis' | 'as-issued' | 'calendar';
  values: Record<string, number | string | boolean | null>;
};
export function observationId(row: ObservationInput) {
  return createHash('sha256')
    .update(
      [
        row.provider,
        row.kind,
        row.area,
        row.pointId ?? '',
        row.validAt.toISOString(),
        row.issuedAt?.toISOString() ?? '',
      ].join('|'),
    )
    .digest('hex');
}
export async function storeObservations(input: ObservationInput[]) {
  const rows = [...new Map(input.map((row) => [observationId(row), row])).entries()].map(
    ([id, row]) => ({
      ...row,
      id,
      pointId: row.pointId ?? '',
      issuedAt: row.issuedAt ?? null,
      values: row.values as Prisma.InputJsonValue,
      origin: 'real',
    }),
  );
  for (let offset = 0; offset < rows.length; offset += 500) {
    const batch = rows.slice(offset, offset + 500);
    await databaseWrite(() =>
      db.$transaction([
        db.forecastObservation.deleteMany({ where: { id: { in: batch.map((r) => r.id) } } }),
        db.forecastObservation.createMany({ data: batch }),
      ]),
    );
  }
  return rows.length;
}
export async function forecastDatasets() {
  return (
    await db.forecastObservation.groupBy({
      by: ['kind', 'area'],
      where: { origin: 'real' },
      _count: { _all: true },
      _min: { validAt: true },
      _max: { to: true },
      orderBy: [{ kind: 'asc' }, { area: 'asc' }],
    })
  ).map((row) => ({
    kind: row.kind,
    area: row.area,
    rows: row._count._all,
    from: row._min.validAt?.toISOString() ?? null,
    to: row._max.to?.toISOString() ?? null,
  }));
}
