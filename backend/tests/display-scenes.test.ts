import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { expect, test } from 'vitest';
import { db } from '../src/db/client.js';
import { config } from '../src/config.js';
import { defaultDisplaySettings } from '../src/api/device-types.js';
import { adjacentImage, readingTime } from '../src/services/display-scenes.js';
import { displayImageFile, renderDisplayImages } from '../src/services/display-images.js';
import {
  displayPerformance,
  recordDisplayPerformance,
} from '../src/services/display-performance.js';
import { eventRaster } from '../src/services/display-map.js';

test('bounds reading time and recognizes near-identical adjacent media', () => {
  expect(readingTime(0, 'normal')).toBe(10000);
  expect(readingTime(28, 'calm')).toBeGreaterThan(readingTime(28, 'fast'));
  expect(readingTime(400, 'calm')).toBe(20000);
  expect(adjacentImage('00110000', '00111000')).toBe(true);
  expect(adjacentImage('00000000', '11111111')).toBe(false);
});

test('prepares eight cropped image variants and skips tiny sources', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'hommik-variants-'));
  const previous = config.MEDIA_DIR;
  config.MEDIA_DIR = directory;
  try {
    const key = 'a'.repeat(64);
    const tiny = await sharp({
      create: { width: 120, height: 100, channels: 3, background: '#fa3' },
    })
      .png()
      .toBuffer();
    expect(await renderDisplayImages(tiny, key)).toMatchObject({ imageQuality: 'low', images: [] });
    const source = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" width="1250" height="900"><rect width="1250" height="900" fill="#bbccdc"/><circle cx="450" cy="450" r="330" fill="#132d34"/><rect x="790" y="200" width="220" height="400" fill="#b25509"/></svg>',
    );
    const media = await renderDisplayImages(await sharp(source).png().toBuffer(), key);
    expect(media.imageQuality).toBe('good');
    expect(media.images).toHaveLength(8);
    for (const image of media.images) {
      expect(image.bytes).toBeLessThanOrEqual(150000);
      const file = displayImageFile(key, `${image.width}x${image.height}.${image.format}`);
      const metadata = await sharp(await readFile(file)).metadata();
      expect(metadata).toMatchObject({ width: image.width, height: image.height });
      expect(metadata.exif).toBeUndefined();
    }
  } finally {
    config.MEDIA_DIR = previous;
    await rm(directory, { force: true, recursive: true });
  }
}, 25000);

test('generates the static map PNG and gives an explicit performance choice priority', async () => {
  await db.story.create({ data: { id: 'example-event', title: 'Map test' } });
  await db.worldEvent.create({
    data: {
      id: 'example-event',
      storyId: 'example-event',
      title: 'Map test',
      category: 'world',
      importance: 20,
      isBreaking: false,
      location: { name: 'Tallinn', lat: 59.44, lon: 24.75 },
      countries: [],
      articleIds: [],
      outletCount: 2,
      startedAt: new Date(),
      signature: 'map-test',
    },
  });
  const png = await eventRaster('example-event');
  expect(await sharp(png).metadata()).toMatchObject({ format: 'png', width: 720, height: 360 });
  const settings = defaultDisplaySettings();
  const device = await db.device.create({
    data: {
      serialHash: 'frame-metric-device',
      serialSuffix: '8e3f',
      tokenHash: 'frame-metric-token',
      settings,
    },
  });
  expect(await displayPerformance(device)).toBe('full');
  await db.$transaction((tx) => recordDisplayPerformance(tx, device, 7));
  expect(await displayPerformance(device)).toBe('lite');
  expect(
    await displayPerformance({ ...device, settings: { ...settings, performance: 'full' } }),
  ).toBe('full');
});
