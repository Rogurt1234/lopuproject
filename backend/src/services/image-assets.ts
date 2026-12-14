import { createHash, randomUUID } from 'node:crypto';
import type { Request, Response } from 'express';
import type { ImageAsset, Prisma } from '@prisma/client';
import { z } from 'zod';
import { config } from '../config.js';
import { db } from '../db/client.js';
import { databaseWrite } from '../db/write.js';
import { lockAccountActor, type AccountActor } from '../db/actor.js';
import { AppError } from '../lib/errors.js';
import { CursorInputError } from '../lib/cursor-error.js';
import {
  cursorCodec,
  cursorHashSchema,
  equalCursorPart,
} from '../api/conventions/cursor-tokens.js';
import {
  imageLinkOptionsSchema,
  type ImageQuery,
  type PrivateImage,
  type ImageLinkOptions,
} from '../api/image-types.js';
import {
  integrationEncryptionAvailable,
  openIntegration,
  sealIntegration,
  openIntegrationBytes,
  sealIntegrationBytes,
} from './integration-crypto.js';
import { renderImage } from './image-renderer.js';
import { imageMeta, imageTransform, imageUrl } from './image-public.js';

const origin = () => 'real' as const;
const missing = () => new AppError(404, 'NOT_FOUND', 'Image not found.');
const badLink = () =>
  new AppError(403, 'IMAGE_LINK_INVALID', 'This image link is invalid or expired.');
const cryptoReady = () => {
  if (!integrationEncryptionAvailable())
    throw new AppError(503, 'ENCRYPTION_NOT_CONFIGURED', 'Configure image storage encryption.');
};
export const serializeImage = (row: ImageAsset): PrivateImage => ({
  id: row.id,
  label: row.label,
  sharedWithDevices: row.sharedWithDevices,
  width: row.width,
  height: row.height,
  bytes: row.bytes,
  contentType: 'image/webp',
  blurhash: row.blurhash,
  createdAt: row.createdAt.toISOString(),
  updatedAt: row.updatedAt.toISOString(),
});
export async function imageActor(
  req: Request,
  deviceId?: string,
  client: Prisma.TransactionClient = db,
): Promise<AccountActor> {
  if (deviceId) {
    if (!req.device)
      throw new AppError(401, 'DEVICE_AUTH_REQUIRED', 'Device authentication required.');
    if (req.device.id !== deviceId || !req.device.ownerId) throw missing();
    const row = await client.device.findFirst({
      where: {
        id: deviceId,
        ownerId: req.device.ownerId,
        generation: req.device.generation,
        owner: { disabledAt: null },
      },
      select: { id: true },
    });
    if (!row) throw badLink();
    return {
      userId: req.device.ownerId,
      device: { id: deviceId, generation: req.device.generation },
    };
  }
  if (!req.user || !req.sessionId) throw new AppError(401, 'AUTH_REQUIRED', 'Please sign in.');
  const session = await client.session.findFirst({
    where: {
      id: req.sessionId,
      userId: req.user.id,
      expiresAt: { gt: new Date() },
      user: { disabledAt: null },
    },
    select: { id: true },
  });
  if (!session) throw new AppError(401, 'AUTH_REQUIRED', 'Please sign in.');
  return { userId: req.user.id };
}
const ownedWhere = (actor: AccountActor): Prisma.ImageAssetWhereInput => ({
  ownerId: actor.userId,
  origin: origin(),
  ...(actor.device ? { sharedWithDevices: true } : {}),
});
export async function uploadImage(
  req: Request,
  body: { contentType: string; contentBase64: string; label: string; sharedWithDevices: boolean },
) {
  cryptoReady();
  if (!config.IMAGE_UPLOADS_ENABLED)
    throw new AppError(503, 'FEATURE_DISABLED', 'Image uploads are disabled.');
  const actor = await imageActor(req),
    id = randomUUID();
  const rendered = await renderImage(
    Buffer.from(body.contentBase64, 'base64'),
    { w: 2560, h: 2560, format: 'webp' },
    body.contentType,
  );
  const encryptedBytes = sealIntegrationBytes(rendered.bytes, `image:${actor.userId}:${id}`);
  const row = await databaseWrite(() =>
    db.$transaction(async (tx) => {
      await lockAccountActor(tx, actor);
      await imageActor(req, undefined, tx);
      const totals = await tx.imageAsset.aggregate({
        where: { ownerId: actor.userId },
        _sum: { bytes: true },
        _count: true,
      });
      if (
        totals._count >= config.IMAGE_MAX_ASSETS ||
        (totals._sum.bytes ?? 0) + rendered.bytes.length > config.IMAGE_STORAGE_BYTES
      )
        throw new AppError(409, 'IMAGE_STORAGE_LIMIT', 'Image storage limit reached.');
      return tx.imageAsset.create({
        data: {
          id,
          ownerId: actor.userId,
          origin: origin(),
          label: body.label,
          sharedWithDevices: body.sharedWithDevices,
          width: rendered.width,
          height: rendered.height,
          bytes: rendered.bytes.length,
          contentType: 'image/webp',
          blurhash: rendered.blurhash,
          sha256: createHash('sha256').update(rendered.bytes).digest('hex'),
          encryptedBytes,
        },
      });
    }),
  );
  return { image: serializeImage(row), ...imageMeta(row.updatedAt.toISOString()) };
}
export async function changeImage(
  req: Request,
  id: string,
  patch: { label?: string; sharedWithDevices?: boolean } | null,
) {
  const actor = await imageActor(req);
  return databaseWrite(() =>
    db.$transaction(async (tx) => {
      await lockAccountActor(tx, actor);
      await imageActor(req, undefined, tx);
      const row = await tx.imageAsset.findFirst({ where: { id, ...ownedWhere(actor) } });
      if (!row) throw missing();
      if (patch === null) {
        await tx.imageAsset.delete({ where: { id } });
        return null;
      }
      const updated = await tx.imageAsset.update({ where: { id }, data: patch });
      return { image: serializeImage(updated), ...imageMeta(updated.updatedAt.toISOString()) };
    }),
  );
}
const cursors = cursorCodec(
  'images',
  'im1',
  z
    .object({
      id: z.string().max(150),
      t: z.number(),
      s: z.number(),
      c: cursorHashSchema,
      e: z.number(),
    })
    .strict(),
);
export async function imagePage(
  req: Request,
  res: Response,
  query: { limit: number; cursor?: string },
  deviceId?: string,
) {
  const actor = await imageActor(req, deviceId),
    scope = cursors.scope(
      req,
      res,
      deviceId ? 'GET /devices/:id/images' : 'GET /me/images',
      'items',
      ['limit'],
    );
  const previous = query.cursor ? cursors.decode(query.cursor) : undefined;
  if (previous && (previous.e <= Date.now() || !equalCursorPart(scope, previous.c)))
    throw new CursorInputError('INVALID_CURSOR', 'Refresh the image list.');
  const snapshot = previous?.s ?? Date.now();
  const rows = await db.imageAsset.findMany({
    where: {
      ...ownedWhere(actor),
      createdAt: { lte: new Date(snapshot) },
      ...(previous
        ? {
            OR: [
              { createdAt: { lt: new Date(previous.t) } },
              { createdAt: new Date(previous.t), id: { lt: previous.id } },
            ],
          }
        : {}),
    },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: query.limit + 1,
  });
  await imageActor(req, deviceId);
  const items = rows.slice(0, query.limit),
    last = items.at(-1);
  const page = {
    items: items.map(serializeImage),
    nextCursor:
      rows.length > query.limit && last
        ? cursors.encode({
            id: last.id,
            t: last.createdAt.getTime(),
            s: snapshot,
            c: scope,
            e: previous?.e ?? Date.now() + 600000,
          })
        : null,
    ...imageMeta(),
  };
  if (actor.device) return page;
  const totals = await db.imageAsset.aggregate({
    where: { ownerId: actor.userId },
    _sum: { bytes: true },
    _count: true,
  });
  return {
    ...page,
    storage: {
      usedBytes: totals._sum.bytes ?? 0,
      maxBytes: config.IMAGE_STORAGE_BYTES,
      remainingBytes: Math.max(0, config.IMAGE_STORAGE_BYTES - (totals._sum.bytes ?? 0)),
      imageCount: totals._count,
      maxImages: config.IMAGE_MAX_ASSETS,
    },
  };
}
const claimSchema = z
  .object({
    id: z.string(),
    owner: z.string(),
    session: z.string().nullable(),
    device: z.object({ id: z.string(), generation: z.number().int() }).strict().nullable(),
    mode: z.enum(['real', 'fixture']),
    revision: z.number(),
    expires: z.number(),
    transform: imageLinkOptionsSchema,
  })
  .strict();
type Claim = z.infer<typeof claimSchema>;
async function checkClaim(claim: Claim) {
  if (claim.expires <= Date.now() || claim.mode !== origin()) throw badLink();
  const row = await db.imageAsset.findFirst({
    where: { id: claim.id, ownerId: claim.owner, origin: origin(), owner: { disabledAt: null } },
  });
  if (!row || row.updatedAt.getTime() !== claim.revision) throw badLink();
  if (claim.device) {
    if (
      !row.sharedWithDevices ||
      !(await db.device.findFirst({
        where: { id: claim.device.id, generation: claim.device.generation, ownerId: claim.owner },
        select: { id: true },
      }))
    )
      throw badLink();
  } else if (
    !claim.session ||
    !(await db.session.findFirst({
      where: { id: claim.session, userId: claim.owner, expiresAt: { gt: new Date() } },
      select: { id: true },
    }))
  )
    throw badLink();
  return row;
}
async function renderClaim(claim: Claim, token: string) {
  const row = await checkClaim(claim);
  const rendered = await renderImage(
    openIntegrationBytes(row.encryptedBytes, `image:${row.ownerId}:${row.id}`),
    claim.transform,
  );
  await checkClaim(claim);
  return {
    bytes: rendered.bytes,
    info: {
      image: {
        url: imageUrl({ assetId: row.id, token, ...imageTransform(claim.transform) }),
        width: rendered.width,
        height: rendered.height,
        bytes: rendered.bytes.length,
        contentType: rendered.contentType,
        blurhash: rendered.blurhash,
        sourceUrl: null,
        private: true,
        expiresAt: new Date(claim.expires).toISOString(),
      },
      ...imageMeta(row.updatedAt.toISOString()),
    },
  };
}
export async function signedImage(
  req: Request,
  id: string,
  options: ImageLinkOptions & { deviceId?: string },
  routeDeviceId?: string,
) {
  cryptoReady();
  const actor = await imageActor(req, routeDeviceId);
  let device = actor.device ?? null;
  if (options.deviceId) {
    const row = await db.device.findFirst({
      where: { id: options.deviceId, ownerId: actor.userId },
      select: { id: true, generation: true },
    });
    if (!row) throw missing();
    device = row;
  }
  const asset = await db.imageAsset.findFirst({ where: { id, ...ownedWhere(actor) } });
  if (!asset) throw missing();
  if (device && !asset.sharedWithDevices)
    throw new AppError(403, 'IMAGE_NOT_SHARED', 'Share this image with displays first.');
  const claim: Claim = {
    id,
    owner: actor.userId,
    session: device ? null : req.sessionId!,
    device,
    mode: origin(),
    revision: asset.updatedAt.getTime(),
    expires: Date.now() + (options.expiresInSeconds ?? 300) * 1000,
    transform: imageTransform(options),
  };
  const token = sealIntegration(claim, 'image-url:v1');
  const result = await renderClaim(claim, token);
  await imageActor(req, routeDeviceId);
  return result.info;
}
export async function privateImage(query: ImageQuery) {
  cryptoReady();
  let claim: Claim;
  try {
    claim = claimSchema.parse(openIntegration(query.token!, 'image-url:v1'));
  } catch {
    throw badLink();
  }
  if (
    claim.id !== query.assetId ||
    JSON.stringify(imageTransform(claim.transform)) !== JSON.stringify(imageTransform(query))
  )
    throw badLink();
  return renderClaim(claim, query.token!);
}
