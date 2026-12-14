import { afterAll, beforeAll, expect, it } from 'vitest';
import express from 'express';
import { once } from 'node:events';
import { request as httpRequest, type Server, type IncomingHttpHeaders } from 'node:http';
import { brotliDecompressSync, gunzipSync } from 'node:zlib';
import { httpDelivery, preferredEncoding } from '../src/middleware/http-delivery.js';
let server: Server,
  port = 0;
const payload = { text: 'Läänemeri ja Lähis-Ida. '.repeat(400) };
beforeAll(async () => {
  const app = express();
  app.use(httpDelivery);
  app.get('/data', (_req, res) => res.json(payload));
  app.get('/small', (_req, res) => res.json({ ok: true }));
  app.get('/binary', (_req, res) =>
    res
      .type('image/svg+xml')
      .set('ETag', '"binary"')
      .send(Buffer.from('<svg>' + payload.text + '</svg>')),
  );
  app.get('/range', (_req, res) =>
    res.status(206).type('text/plain').set('Content-Range', 'bytes0-2/3').send('abc'),
  );
  app.get('/events', (_req, res) =>
    res
      .set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform' })
      .end('data: hello\n\n'),
  );
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('No port');
  port = address.port;
});
afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});
function raw(path: string, headers: Record<string, string> = {}, method = 'GET') {
  return new Promise<{ status: number; headers: IncomingHttpHeaders; body: Buffer }>(
    (resolve, reject) => {
      const request = httpRequest(
        { host: '127.0.0.1', port, path, method, headers },
        (response) => {
          const parts: Buffer[] = [];
          response.on('data', (part: Buffer) => parts.push(part));
          response.on('end', () =>
            resolve({
              status: response.statusCode!,
              headers: response.headers,
              body: Buffer.concat(parts),
            }),
          );
        },
      );
      request.on('error', reject);
      request.end();
    },
  );
}
it.each([
  ['br', 'br'],
  ['gzip', 'gzip'],
  ['gzip;q=1,br;q=0', 'gzip'],
  ['br;q=0,*;q=1', 'gzip'],
  ['br;q=0,gzip;q=0', null],
  ['identity', null],
] as const)('negotiates %s as %s', (header, expected) =>
  expect(preferredEncoding(header)).toBe(expected),
);
it.each(['br', 'gzip'] as const)(
  'delivers valid %s UTF-8 bytes with the correct length and validator',
  async (encoding) => {
    const response = await raw('/data', { 'Accept-Encoding': encoding });
    expect(response.status).toBe(200);
    expect(response.headers['content-encoding']).toBe(encoding);
    expect(Number(response.headers['content-length'])).toBe(response.body.length);
    expect(response.headers.vary).toContain('Accept-Encoding');
    expect(response.headers.etag).toMatch(/^W\//);
    const decoded =
      encoding === 'br' ? brotliDecompressSync(response.body) : gunzipSync(response.body);
    expect(JSON.parse(decoded.toString('utf8'))).toEqual(payload);
  },
);
it('returns a bodyless304 across negotiated encodings and a bodyless HEAD', async () => {
  const first = await raw('/data', { 'Accept-Encoding': 'br' }),
    same = await raw('/data', {
      'Accept-Encoding': 'gzip',
      'If-None-Match': String(first.headers.etag),
    });
  expect(same.status).toBe(304);
  expect(same.body.length).toBe(0);
  expect(same.headers.etag).toBe(first.headers.etag);
  const head = await raw('/data', { 'Accept-Encoding': 'br' }, 'HEAD');
  expect(head.status).toBe(200);
  expect(head.body.length).toBe(0);
  expect(head.headers['content-length']).toBe(first.headers['content-length']);
});
it('keeps small bodies, binary/range responses and event streams outside compression', async () => {
  for (const path of ['/small', '/binary', '/range', '/events'])
    expect(
      (await raw(path, { 'Accept-Encoding': 'br,gzip' })).headers['content-encoding'],
    ).toBeUndefined();
  expect((await raw('/binary')).headers.etag).toBe('"binary"');
  expect((await raw('/events')).headers['cache-control']).toBe('no-cache, no-transform');
});
