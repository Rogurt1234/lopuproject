import { createHash } from 'node:crypto';
import { config } from '../../src/config.js';
import { db } from '../../src/db/client.js';
import { sealIntegrationBytes } from '../../src/services/integration-crypto.js';
import fixture from './data/v35-images.json' with { type: 'json' };
export async function loadImageFixtures(options?: {
  ownerId: string;
  id: string;
  sharedWithDevices: boolean;
}) {
  if (config.NODE_ENV !== 'test' || config.NODE_ENV === 'production')
    throw new Error('Image fixtures require explicit non-production mock mode.');
  const owner = await db.user.findFirst({
    where: options ? { id: options.ownerId } : { email: 'maps@hommik.example' },
    select: { id: true },
  });
  if (!owner) return;
  const image = {
    ...fixture.operations['POST /me/images'].response.image,
    ...(options ? { id: options.id, sharedWithDevices: options.sharedWithDevices } : {}),
  };
  const bytes = Buffer.from(fixture.binaries.webp.contentBase64, 'base64');
  await db.imageAsset.upsert({
    where: { id: image.id },
    create: {
      ...image,
      ownerId: owner.id,
      origin: 'fixture',
      createdAt: new Date(image.createdAt),
      updatedAt: new Date(image.updatedAt),
      encryptedBytes: sealIntegrationBytes(bytes, `image:${owner.id}:${image.id}`),
      sha256: createHash('sha256').update(bytes).digest('hex'),
    },
    update: {},
  });
}
export async function loadDemoImageFixtures() {
  const owner = await db.user.findUnique({
    where: { email: 'display-owner@example.test' },
    select: { id: true },
  });
  if (owner)
    await loadImageFixtures({ ownerId: owner.id, id: 'demo-image-mari', sharedWithDevices: true });
}
