import assert from 'node:assert/strict';
import { createECDH, createPublicKey, randomBytes, verify } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import tls from 'node:tls';
import { syncBuiltinESMExports } from 'node:module';
let networkRequests = 0;
const denyNetwork = () => {
  networkRequests++;
  throw new Error('Offline push verification blocks network access.');
};
http.request = denyNetwork;
https.request = denyNetwork;
net.connect = denyNetwork;
net.createConnection = denyNetwork;
tls.connect = denyNetwork;
globalThis.fetch = denyNetwork;
syncBuiltinESMExports();
const webPush = await import('web-push');
const sender = await webPush.generateVAPIDKeys(),
  receiver = createECDH('prime256v1');
receiver.generateKeys();
const endpoint = 'https://fcm.googleapis.com/fcm/send/offline-verification-only';
const plaintext = 'Hommik offline encryption verification';
const request = await webPush.generateRequestDetails(
  {
    endpoint,
    keys: {
      p256dh: receiver.getPublicKey().toString('base64url'),
      auth: randomBytes(16).toString('base64url'),
    },
  },
  plaintext,
  {
    TTL: 300,
    vapidDetails: {
      subject: 'mailto:offline@hommik.test',
      publicKey: sender.publicKey,
      privateKey: sender.privateKey,
    },
  },
);
const headers = Object.fromEntries(
  Object.entries(request.headers).map(([name, value]) => [name.toLowerCase(), value]),
);
assert.equal(headers['content-encoding'], 'aes128gcm');
assert.ok(Buffer.isBuffer(request.body));
assert.ok(!request.body.includes(Buffer.from(plaintext)));
const authorization = /^vapid t=([^,]+), k=(.+)$/.exec(headers.authorization);
assert.ok(authorization);
assert.equal(authorization[2], sender.publicKey);
const [header, claims, signature] = authorization[1].split('.');
const publicBytes = Buffer.from(sender.publicKey, 'base64url');
const key = createPublicKey({
  format: 'jwk',
  key: {
    kty: 'EC',
    crv: 'P-256',
    x: publicBytes.subarray(1, 33).toString('base64url'),
    y: publicBytes.subarray(33).toString('base64url'),
  },
});
assert.ok(
  verify(
    'sha256',
    Buffer.from(header + '.' + claims),
    { key, dsaEncoding: 'ieee-p1363' },
    Buffer.from(signature, 'base64url'),
  ),
);
const payload = JSON.parse(Buffer.from(claims, 'base64url'));
assert.equal(payload.aud, new URL(endpoint).origin);
assert.equal(payload.sub, 'mailto:offline@hommik.test');
assert.ok(payload.exp > Date.now() / 1000 && payload.exp <= Date.now() / 1000 + 86400);
assert.equal(networkRequests, 0);
const result = {
  checkedAt: new Date().toISOString(),
  passed: true,
  networkRequests,
  ephemeralKeysOnly: true,
  encoding: headers['content-encoding'],
  ciphertextBytes: request.body.length,
  plaintextAbsent: true,
  vapidSignatureVerified: true,
  audienceAndExpiryVerified: true,
};
const output = process.argv.find((arg) => arg.startsWith('--out='))?.slice(6);
if (output) await writeFile(output, JSON.stringify(result, null, 2) + '\n');
console.log(JSON.stringify(result));
