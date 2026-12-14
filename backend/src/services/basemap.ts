import { open, stat } from 'node:fs/promises';
import { createReadStream, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PMTiles } from 'pmtiles';
import { config } from '../config.js';
import { estoniaBasemap } from '../api/stop-picker.js';
import metadata from '../../assets/basemap.json' with { type: 'json' };
const sourceFile = fileURLToPath(new URL('../../assets/world.pmtiles', import.meta.url));
export const basemapFile = existsSync(sourceFile)
  ? sourceFile
  : fileURLToPath(new URL('../../../assets/world.pmtiles', import.meta.url));
export const basemapInfo = {
  id: 'natural-earth',
  format: 'pmtiles',
  url: '/api/v1/map/world.pmtiles',
  styleUrl: '/api/v1/map/style.json',
  minZoom: 0,
  maxZoom: 5,
  bounds: [-180, -85, 180, 85],
  attribution: metadata.attribution,
  licenseUrl: metadata.licenseUrl,
  updatedAt: metadata.updatedAt,
  stale: false,
};
export const basemapStyle = {
  version: 8,
  name: 'Hommik offline world',
  sources: {
    countries: {
      type: 'vector',
      tiles: ['/api/v1/map/tiles/{z}/{x}/{y}.mvt'],
      minzoom: 0,
      maxzoom: 5,
      attribution: metadata.attribution,
    },
  },
  layers: [
    { id: 'ocean', type: 'background', paint: { 'background-color': '#dce8ee' } },
    {
      id: 'land',
      type: 'fill',
      source: 'countries',
      'source-layer': 'countries',
      paint: { 'fill-color': '#edf0e7' },
    },
    {
      id: 'borders',
      type: 'line',
      source: 'countries',
      'source-layer': 'countries',
      paint: { 'line-color': '#9aa99e', 'line-width': 0.6 },
    },
  ],
};
export const basemapArchive = new PMTiles({
  getKey: () => metadata.archiveSha256,
  async getBytes(offset, length, signal) {
    signal?.throwIfAborted();
    const handle = await open(basemapFile, 'r');
    try {
      const buffer = new Uint8Array(length);
      const { bytesRead } = await handle.read(buffer, 0, length, offset);
      return { data: buffer.slice(0, bytesRead).buffer };
    } finally {
      await handle.close();
    }
  },
});

let estoniaMetadata:
  | {
      key: string;
      pending: Promise<{ sha256: string; bytes: number; minZoom: number; maxZoom: number }>;
    }
  | undefined;

async function archiveMetadata(file: string, bytes: number) {
  const fh = await open(file, 'r');
  const header = Buffer.alloc(127);
  try {
    const { bytesRead } = await fh.read(header, 0, header.length, 0);
    if (
      bytesRead !== header.length ||
      header.toString('ascii', 0, 7) !== 'PMTiles' ||
      header[7] !== 3 ||
      header[99] !== 1
    )
      throw new Error('Expected PMTiles v3 vector archive');
  } finally {
    await fh.close();
  }
  const digest = createHash('sha256');
  for await (const chunk of createReadStream(file)) digest.update(chunk);
  return { sha256: digest.digest('hex'), bytes, minZoom: header[100]!, maxZoom: header[101]! };
}

export async function estoniaArchive() {
  const file = path.resolve(config.ESTONIA_BASEMAP_PATH);
  const at = new Date(config.ESTONIA_BASEMAP_DATE + 'T00:00:00Z').toISOString();
  const details = await stat(file).catch(() => null);
  const info = {
    id: 'estonia-osm' as const,
    format: 'pmtiles' as const,
    bounds: [21.65, 57.47, 28.27, 60.08],
    attribution: '© OpenStreetMap contributors',
    licenseUrl: 'https://www.openstreetmap.org/copyright',
    updatedAt: at,
    stale: false,
  };
  if (details?.isFile()) {
    const key = `${file}:${details.size}:${details.mtimeMs}`;
    if (key !== estoniaMetadata?.key)
      estoniaMetadata = { key, pending: archiveMetadata(file, details.size) };
    const archive = await estoniaMetadata.pending.catch(() => null);
    if (archive)
      return {
        file,
        info: estoniaBasemap.parse({
          ...info,
          ...archive,
          available: true,
          url: '/api/v1/map/estonia.pmtiles?v=' + archive.sha256,
        }),
      };
  }
  return {
    file,
    info: estoniaBasemap.parse({
      ...info,
      available: false,
      bytes: null,
      sha256: null,
      minZoom: 0,
      maxZoom: 14,
      url: '/api/v1/map/estonia.pmtiles',
    }),
  };
}
