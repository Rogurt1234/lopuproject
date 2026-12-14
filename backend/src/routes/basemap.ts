import { Router, type RequestHandler } from 'express';
import path from 'node:path';
import { z } from 'zod';
import { estoniaArchiveQuery } from '../api/stop-picker.js';
import { AppError } from '../lib/errors.js';
import {
  basemapInfo,
  basemapStyle,
  basemapFile,
  basemapArchive,
  estoniaArchive,
} from '../services/basemap.js';
export const basemapRouter = Router({ caseSensitive: true });
basemapRouter.get('/map/basemap', (_req, res) => res.json(basemapInfo));
basemapRouter.get('/map/style.json', (_req, res) => res.json(basemapStyle));
export function serveBasemapArchive(
  file: string,
  { immutable = true, maxAge = 86400000 } = {},
): RequestHandler {
  return (_req, res, next) => {
    res
      .type('application/vnd.pmtiles')
      .sendFile(
        path.basename(file),
        { root: path.dirname(file), maxAge, immutable, acceptRanges: true },
        (error) => {
          if (error) {
            res.removeHeader('Content-Type');
            next(
              new AppError(
                'statusCode' in error && error.statusCode === 416 ? 416 : 503,
                'statusCode' in error && error.statusCode === 416
                  ? 'RANGE_NOT_SATISFIABLE'
                  : 'BASEMAP_UNAVAILABLE',
                'Offline basemap range or file unavailable.',
              ),
            );
          }
        },
      );
  };
}
basemapRouter.get('/map/world.pmtiles', serveBasemapArchive(basemapFile));
basemapRouter.get('/map/estonia', async (_req, res) => {
  const { info } = await estoniaArchive();
  res.set('Cache-Control', 'public,max-age=300').json(info);
});
basemapRouter.get('/map/estonia.pmtiles', async (req, res, next) => {
  const { v } = estoniaArchiveQuery.parse(req.query);
  const { file, info } = await estoniaArchive();
  if (!info.available)
    throw new AppError(503, 'BASEMAP_UNAVAILABLE', 'The Estonia archive is unavailable.');
  if (v && v !== info.sha256)
    throw new AppError(404, 'NOT_FOUND', 'The requested archive version is unavailable.');
  const immutable = Boolean(v);
  res.set(
    'Cache-Control',
    immutable ? 'public,max-age=31536000,immutable' : 'public,max-age=86400',
  );
  serveBasemapArchive(file, { immutable, maxAge: immutable ? 31536000000 : 86400000 })(
    req,
    res,
    next,
  );
});
basemapRouter.get('/map/tiles/:z/:x/:y.mvt', async (req, res) => {
  const {
    z: zoom,
    x,
    y,
  } = z
    .object({
      z: z.coerce.number().int().min(0).max(5),
      x: z.coerce.number().int().nonnegative(),
      y: z.coerce.number().int().nonnegative(),
    })
    .refine((v) => v.x < 2 ** v.z && v.y < 2 ** v.z)
    .parse(req.params);
  const tile = await basemapArchive.getZxy(zoom, x, y);
  if (!tile) {
    res.status(204).end();
    return;
  }
  res
    .set('Cache-Control', 'public,max-age=86400')
    .type('application/vnd.mapbox-vector-tile')
    .send(Buffer.from(tile.data));
});
