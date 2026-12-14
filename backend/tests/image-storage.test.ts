import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { afterAll, afterEach, expect, it } from 'vitest';
import { db } from '../src/db/client.js';
import { config } from '../src/config.js';
import { readEnvironment } from '../src/env-schema.js';
import { sealIntegrationBytes, openIntegrationBytes } from '../src/services/integration-crypto.js';
import fixture from '../tests/mocks/data/v35-images.json' with { type: 'json' };

const original = {
  MOCK_MODE: config.MOCK_MODE,
  INTEGRATIONS_KEY: config.INTEGRATIONS_KEY,
  INTEGRATIONS_PREVIOUS_KEYS: config.INTEGRATIONS_PREVIOUS_KEYS,
};
const users: string[] = [];
afterEach(() => Object.assign(config, original));
afterAll(async () => {
  await db.user.deleteMany({ where: { id: { in: users } } });
  await db.$disconnect();
});
it('roundtrips authenticated bytes and rejects scope changes, tampering and truncated envelopes', () => {
  config.MOCK_MODE = true;
  const plain = Buffer.from(fixture.binaries.webp.contentBase64, 'base64'),
    scope = 'image:owner:asset';
  const encrypted = sealIntegrationBytes(plain, scope);
  expect(Buffer.from(encrypted).subarray(0, 3).toString()).toBe('HB1');
  expect(Buffer.from(encrypted).equals(plain)).toBe(false);
  expect(openIntegrationBytes(encrypted, scope)).toEqual(plain);
  expect(Buffer.from(sealIntegrationBytes(plain, scope)).equals(Buffer.from(encrypted))).toBe(
    false,
  );
  expect(() => openIntegrationBytes(encrypted, 'image:other-owner:asset')).toThrow();
  const damaged = Uint8Array.from(encrypted);
  damaged[damaged.length - 1] = damaged[damaged.length - 1]! ^ 1;
  expect(() => openIntegrationBytes(damaged, scope)).toThrow();
  expect(() => openIntegrationBytes(encrypted.subarray(0, 37), scope)).toThrow();
});
it('reads retained old keys and refuses a fixture-key envelope in real mode', () => {
  config.MOCK_MODE = false;
  config.INTEGRATIONS_KEY = Buffer.alloc(32, 8).toString('base64');
  config.INTEGRATIONS_PREVIOUS_KEYS = '';
  const old = sealIntegrationBytes(Buffer.from('private bytes'), 'rotation');
  config.INTEGRATIONS_PREVIOUS_KEYS = config.INTEGRATIONS_KEY;
  config.INTEGRATIONS_KEY = Buffer.alloc(32, 9).toString('base64');
  expect(openIntegrationBytes(old, 'rotation').toString()).toBe('private bytes');
  config.INTEGRATIONS_PREVIOUS_KEYS = '';
  expect(() => openIntegrationBytes(old, 'rotation')).toThrow();
  config.MOCK_MODE = true;
  const mock = sealIntegrationBytes(Buffer.from('fixture bytes'), 'rotation');
  config.MOCK_MODE = false;
  expect(() => openIntegrationBytes(mock, 'rotation')).toThrow();
});
it('stores portable encrypted blobs/defaults and cascades bytes when their owner is deleted', async () => {
  config.MOCK_MODE = true;
  const user = await db.user.create({
    data: {
      email: 'image-storage-' + randomUUID() + '@hommik.test',
      displayName: 'Image storage test',
      passwordHash: await bcrypt.hash('Images-Cedar-93!', 4),
    },
  });
  users.push(user.id);
  const id = 'image-' + randomUUID(),
    scope = 'image:' + user.id + ':' + id;
  const plain = Buffer.from(fixture.binaries.webp.contentBase64, 'base64');
  const row = await db.imageAsset.create({
    data: {
      id,
      ownerId: user.id,
      origin: 'fixture',
      width: 128,
      height: 96,
      bytes: plain.length,
      blurhash: fixture.operations['POST /me/images'].response.image.blurhash,
      sha256: fixture.binaries.webp.sha256,
      encryptedBytes: sealIntegrationBytes(plain, scope),
    },
  });
  expect(row.sharedWithDevices).toBe(false);
  expect(row.contentType).toBe('image/webp');
  expect(row.label).toBe('');
  expect(openIntegrationBytes(row.encryptedBytes, scope)).toEqual(plain);
  expect(
    (await db.imageAsset.aggregate({ where: { ownerId: user.id }, _sum: { bytes: true } }))._sum
      .bytes,
  ).toBe(plain.length);
  await db.user.delete({ where: { id: user.id } });
  expect(await db.imageAsset.findUnique({ where: { id } })).toBeNull();
});
it('uses bounded defaults and disables new uploads for invalid optional image configuration', () => {
  const core = {
    DATABASE_URL: 'postgresql://test@localhost/hommik_test',
    SESSION_SECRET: 'test-image-environment-secret-longer-than-32',
  };
  const normal = readEnvironment(core);
  if (!normal.result.success) throw new Error('Expected valid core test environment');
  expect(normal.result.data.IMAGE_UPLOADS_ENABLED).toBe(true);
  expect(normal.result.data.IMAGE_MAX_UPLOAD_BYTES).toBe(3145728);
  const invalid = readEnvironment({
    ...core,
    IMAGE_MAX_UPLOAD_BYTES: 'huge',
    IMAGE_CACHE_MAX_ENTRIES: '1',
  });
  if (!invalid.result.success)
    throw new Error('Invalid optional image settings must not stop the API');
  expect(invalid.result.data.IMAGE_UPLOADS_ENABLED).toBe(false);
  expect(invalid.result.data.IMAGE_MAX_UPLOAD_BYTES).toBe(3145728);
  expect(invalid.result.data.IMAGE_CACHE_MAX_ENTRIES).toBe(128);
  expect(invalid.warnings.map((row) => row.key).sort()).toEqual([
    'IMAGE_CACHE_MAX_ENTRIES',
    'IMAGE_MAX_UPLOAD_BYTES',
  ]);
});
