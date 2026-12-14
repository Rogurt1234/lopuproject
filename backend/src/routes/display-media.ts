import { Router } from 'express';
import sharp from 'sharp';
import { displayImageKey, displayVariant } from '../api/display-scenes.js';
import { isReadyDisplayImage } from '../services/display-images.js';
import { touchMedia } from '../services/media-retention.js';
import { AppError } from '../lib/errors.js';

export const displayMediaRouter = Router({ caseSensitive: true });
displayMediaRouter.get('/display/map/:id', async (req, res) => {
  const { eventRaster } = await import('../services/display-map.js');
  const png = await eventRaster(String(req.params.id));
  res.set('Cache-Control', 'private,max-age=3600').type('image/png').send(png);
});

displayMediaRouter.get('/display/image/:key/:variant', async (req, res, next) => {
  const key = displayImageKey.parse(req.params.key),
    variant = displayVariant.parse(req.params.variant);
  const type = variant.endsWith('.avif') ? 'image/avif' : 'image/webp';
  const file = await isReadyDisplayImage(key, variant);
  if (!file) {
    throw new AppError(404, 'NOT_FOUND', 'No display image is available.');
    const [width, height] = variant.split('.')[0]!.split('x').map(Number);
    const source = sharp({
      create: { width: width!, height: height!, channels: 3, background: '#829ca2' },
    });
    const bytes = await (type === 'image/avif' ? source.avif() : source.webp()).toBuffer();
    res.set('Cache-Control', 'private,max-age=86400').type(type).send(bytes);
    return;
  }
  await touchMedia(file);
  res
    .set('Cache-Control', 'private,max-age=86400')
    .type(type)
    .sendFile(file, (error) => {
      if (error) next(new AppError(404, 'NOT_FOUND', 'No display image is available.'));
    });
});
