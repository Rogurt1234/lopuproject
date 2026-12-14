import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import geojsonvt from 'geojson-vt';
import vtpbf from 'vt-pbf';
import { zxyToTileId } from 'pmtiles';

// PMTiles v3, one compressed root directory; no leaf directories are needed at z0–5.
const source = await readFile('prisma/data/map-countries.json');
const index = new geojsonvt(JSON.parse(source), {
  maxZoom: 5,
  indexMaxZoom: 5,
  tolerance: 2,
  extent: 4096,
});
const tiles = [];
for (let z = 0; z <= 5; z++)
  for (let x = 0; x < 2 ** z; x++)
    for (let y = 0; y < 2 ** z; y++) {
      const tile = index.getTile(z, x, y);
      if (tile?.features.length)
        tiles.push({
          id: zxyToTileId(z, x, y),
          data: Buffer.from(vtpbf.fromGeojsonVt({ countries: tile })),
        });
    }
tiles.sort((a, b) => a.id - b.id);
const bytes = [];
function variable(value) {
  do {
    const byte = value % 128;
    value = Math.floor(value / 128);
    bytes.push(byte | (value ? 128 : 0));
  } while (value);
}
variable(tiles.length);
let previous = 0;
for (const tile of tiles) {
  variable(tile.id - previous);
  previous = tile.id;
}
for (const _tile of tiles) variable(1);
for (const tile of tiles) variable(tile.data.length);
for (let i = 0; i < tiles.length; i++) variable(i === 0 ? 1 : 0);
const directory = gzipSync(Buffer.from(bytes), { mtime: 0 });
if (directory.length + 127 > 16384) throw new Error('Root directory exceeds PMTiles v3 limit');
const attribution = 'Made with Natural Earth';
const metadata = gzipSync(
  Buffer.from(
    JSON.stringify({
      name: 'Hommik offline world',
      format: 'pbf',
      attribution,
      vector_layers: [
        { id: 'countries', fields: { iso2: 'String', name: 'String' }, minzoom: 0, maxzoom: 5 },
      ],
    }),
  ),
  { mtime: 0 },
);
const dataLength = tiles.reduce((sum, tile) => sum + tile.data.length, 0);
const header = Buffer.alloc(127);
header.write('PMTiles', 0);
header[7] = 3;
const metadataOffset = 127 + directory.length,
  dataOffset = metadataOffset + metadata.length;
for (const [offset, value] of [
  [8, 127],
  [16, directory.length],
  [24, metadataOffset],
  [32, metadata.length],
  [40, dataOffset],
  [48, 0],
  [56, dataOffset],
  [64, dataLength],
  [72, tiles.length],
  [80, tiles.length],
  [88, tiles.length],
])
  header.writeBigUInt64LE(BigInt(value), offset);
header[96] = 1;
header[97] = 2;
header[98] = 1;
header[99] = 1;
header[100] = 0;
header[101] = 5;
for (const [offset, value] of [
  [102, -180],
  [106, -85],
  [110, 180],
  [114, 85],
  [119, 25],
  [123, 59],
])
  header.writeInt32LE(Math.round(value * 1e7), offset);
header[118] = 2;
const archive = Buffer.concat([header, directory, metadata, ...tiles.map((tile) => tile.data)]);
await mkdir('assets', { recursive: true });
await writeFile('assets/world.pmtiles', archive);
await writeFile(
  'assets/basemap.json',
  JSON.stringify(
    {
      sourceSha256: createHash('sha256').update(source).digest('hex'),
      archiveSha256: createHash('sha256').update(archive).digest('hex'),
      bytes: archive.length,
      tiles: tiles.length,
      updatedAt: '2026-12-03T00:00:00.000Z',
      attribution,
      licenseUrl: 'https://www.naturalearthdata.com/about/terms-of-use/',
    },
    null,
    2,
  ) + '\n',
);
console.log(JSON.stringify({ bytes: archive.length, tiles: tiles.length }));
