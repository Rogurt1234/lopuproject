import { createHash, randomUUID } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { mkdir, rename, writeFile } from 'node:fs/promises';
import { once } from 'node:events';
import { finished } from 'node:stream/promises';
import path from 'node:path';
import { db } from '../../db/client.js';
import { config } from '../../config.js';
export async function exportForecastDataset() {
  const dir = path.resolve(config.FORECAST_DATA_DIR, 'datasets');
  await mkdir(dir, { recursive: true });
  const temporary = path.join(dir, `export-${randomUUID()}.jsonl`),
    output = createWriteStream(temporary, { encoding: 'utf8' }),
    hash = createHash('sha256');
  let cursor: string | undefined,
    count = 0;
  try {
    for (;;) {
      const rows = await db.forecastObservation.findMany({
        // A primary-key range avoids sorting every matching payload per page.
        // Filter provenance after the bounded read, before any bytes enter the dataset.
        where: { id: { gt: cursor ?? '' } },
        orderBy: { id: 'asc' },
        take: 3000,
      });
      if (!rows.length) break;
      for (const row of rows) {
        if (row.origin !== 'real' || !['price', 'weather-forecast'].includes(row.kind)) continue;
        const line =
          JSON.stringify({
            kind: row.kind,
            area: row.area,
            pointId: row.pointId,
            from: row.validAt.toISOString(),
            to: row.to.toISOString(),
            availableAt: row.availableAt.toISOString(),
            issuedAt: row.issuedAt?.toISOString() ?? null,
            provenance: row.provenance,
            values: row.values,
          }) + '\n';
        hash.update(line);
        if (!output.write(line)) await once(output, 'drain');
        count++;
      }
      cursor = rows.at(-1)!.id;
    }
    output.end();
    await finished(output);
    if (!count) throw new Error('No real price observations have been collected.');
    const id = hash.digest('hex');
    await rename(temporary, path.join(dir, id + '.jsonl'));
    await writeFile(
      path.join(dir, id + '.meta.json'),
      JSON.stringify(
        {
          id,
          rows: count,
          createdAt: new Date().toISOString(),
          weatherPolicy: 'as-issued-only',
          features: 'price-calendar-as-issued-weather',
          warnings: [
            'Historical Elering prices are final snapshots; an original price-revision archive is unavailable.',
            'No reconstructed weather hindcast or observed target weather is exported as a forecast feature.',
          ],
        },
        null,
        2,
      ) + '\n',
    );
    return { id, rows: count };
  } catch (error) {
    output.destroy();
    throw error;
  }
}
