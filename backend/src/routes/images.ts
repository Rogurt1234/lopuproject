import { Router } from 'express';
import { config } from '../config.js';
import { requireUser } from '../middleware/auth.js';
import { wantsCanonical } from '../api/conventions/representation.js';
import {
  imageIdSchema,
  imageQuerySchema,
  imageListQuerySchema,
  imageUploadBodySchema,
  imagePatchSchema,
  imageLinkOptionsSchema,
  ownerImageLinkOptionsSchema,
} from '../api/image-types.js';
import { publicImage } from '../services/image-public.js';
import {
  changeImage,
  imagePage,
  privateImage,
  signedImage,
  uploadImage,
} from '../services/image-assets.js';
export const imagesRouter = Router({ caseSensitive: true });
for (const path of ['/img', '/img/info'])
  imagesRouter.get(path, async (req, res) => {
    const query = imageQuerySchema.parse(req.query);
    if (path === '/img' && !query.format)
      query.format =
        req.get('Accept')?.includes('image/avif') &&
        req.accepts(['image/avif', 'image/webp']) === 'image/avif'
          ? 'avif'
          : 'webp';
    const result = query.url ? await publicImage(query.url, query) : await privateImage(query);
    res.set(
      'Cache-Control',
      result.info.image.private || (path === '/img/info' && wantsCanonical(req))
        ? 'private, no-store'
        : 'public, max-age=300',
    );
    res.vary('Accept');
    if (path === '/img/info') {
      res.json(result.info);
      return;
    }
    res
      .set('X-Hommik-Updated-At', result.info.updatedAt)
      .set('X-Hommik-Stale', String(result.info.stale));
    res.type(result.info.image.contentType).send(result.bytes);
  });
imagesRouter.get('/me/images', requireUser, async (req, res) =>
  res.json(await imagePage(req, res, imageListQuerySchema.parse(req.query))),
);
imagesRouter.post('/me/images', requireUser, async (req, res) =>
  res
    .status(201)
    .json(
      await uploadImage(req, imageUploadBodySchema(config.IMAGE_MAX_UPLOAD_BYTES).parse(req.body)),
    ),
);
imagesRouter.patch('/me/images/:id', requireUser, async (req, res) =>
  res.json(
    await changeImage(req, imageIdSchema.parse(req.params.id), imagePatchSchema.parse(req.body)),
  ),
);
imagesRouter.delete('/me/images/:id', requireUser, async (req, res) => {
  await changeImage(req, imageIdSchema.parse(req.params.id), null);
  res.status(204).end();
});
imagesRouter.post('/me/images/:id/url', requireUser, async (req, res) =>
  res.json(
    await signedImage(
      req,
      imageIdSchema.parse(req.params.id),
      ownerImageLinkOptionsSchema.parse(req.body),
    ),
  ),
);
imagesRouter.get('/devices/:id/images', async (req, res) =>
  res.json(
    await imagePage(
      req,
      res,
      imageListQuerySchema.parse(req.query),
      imageIdSchema.parse(req.params.id),
    ),
  ),
);
imagesRouter.post('/devices/:id/images/:imageId/url', async (req, res) =>
  res.json(
    await signedImage(
      req,
      imageIdSchema.parse(req.params.imageId),
      imageLinkOptionsSchema.parse(req.body),
      imageIdSchema.parse(req.params.id),
    ),
  ),
);
