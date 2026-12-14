import { access } from 'node:fs/promises';
import { expect, it } from 'vitest';
import { stopMapStyle } from './mapStyle';

it('uses the Estonia archive for roads and labels with locally served glyphs', async () => {
  const archive = 'http://localhost:5173/api/v1/map/estonia.pmtiles?v=test';
  const style = stopMapStyle(archive, false, 'http://localhost:5173');
  expect(style.sources.basemap).toMatchObject({ type: 'vector', url: 'pmtiles://' + archive });
  expect(style.layers).toEqual(expect.arrayContaining([
    expect.objectContaining({ id: 'roads-major', 'source-layer': 'roads' }),
    expect.objectContaining({ id: 'road-names', type: 'symbol', 'source-layer': 'roads' }),
    expect.objectContaining({ id: 'place-names', type: 'symbol', 'source-layer': 'places' }),
  ]));
  expect(style.glyphs).toBe('http://localhost:5173/map-fonts/{fontstack}/{range}.pbf');
  await Promise.all(['0-255', '256-511'].map((range) =>
    access(new URL('../../public/map-fonts/Noto%20Sans%20Regular/' + range + '.pbf', import.meta.url)),
  ));
});
