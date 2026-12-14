import type { RequestHandler } from 'express';
import { createHash } from 'node:crypto';
import { brotliCompress, gzip, constants } from 'node:zlib';
import { promisify } from 'node:util';
const brotli = promisify(brotliCompress),
  compressGzip = promisify(gzip);
const encodings = new Map<string, Buffer>();
const pending = new Map<string, Promise<Buffer>>();
let encodedBytes = 0;
export function preferredEncoding(header: string | undefined): 'br' | 'gzip' | null {
  if (!header) return null;
  const values = new Map<string, number>();
  for (const part of header.toLowerCase().split(',')) {
    const [name, ...params] = part.trim().split(';'),
      quality = params.find((value) => value.trim().startsWith('q='));
    const q = quality ? Number(quality.trim().slice(2)) : 1;
    values.set(name!, Number.isFinite(q) && q >= 0 && q <= 1 ? q : 0);
  }
  const br = values.get('br') ?? values.get('*') ?? 0,
    gz = values.get('gzip') ?? values.get('*') ?? 0;
  return br > 0 && br >= gz ? 'br' : gz > 0 ? 'gzip' : null;
}
function remember(key: string, value: Buffer) {
  if (value.length > 8000000) return;
  const previous = encodings.get(key);
  if (previous) {
    encodedBytes -= previous.length;
    encodings.delete(key);
  }
  while (encodings.size >= 1000 || encodedBytes + value.length > 32000000) {
    const first = encodings.entries().next().value;
    if (!first) break;
    encodings.delete(first[0]);
    encodedBytes -= first[1].length;
  }
  encodings.set(key, value);
  encodedBytes += value.length;
}
export const httpDelivery: RequestHandler = (req, res, next) => {
  const send = res.send.bind(res);
  res.send = (body: unknown) => {
    const get = req.method === 'GET' || req.method === 'HEAD';
    if (!get || res.headersSent) return send(body);
    if (!res.getHeader('Cache-Control'))
      res.set('Cache-Control', 'private, max-age=0, must-revalidate');
    if (res.statusCode >= 400 || (res.statusCode >= 300 && res.statusCode < 400))
      res.set('Cache-Control', 'no-store');
    if (req.user || req.device) {
      res.vary('Cookie');
      res.vary('Authorization');
    }
    const contentType = String(res.getHeader('Content-Type') ?? '');
    if (
      contentType.includes('text/event-stream') ||
      res.getHeader('Content-Range') ||
      res.statusCode === 206
    )
      return send(body);
    if (Buffer.isBuffer(body)) return send(body);
    if (typeof body !== 'string' && !Buffer.isBuffer(body)) return send(body);
    const bytes = typeof body === 'string' ? Buffer.from(body, 'utf8') : body;
    const digest = createHash('sha256').update(bytes).digest('hex');
    const tag = String(res.getHeader('ETag') ?? 'W/"' + digest + '"');
    if (res.statusCode >= 200 && res.statusCode < 300) res.set('ETag', tag);
    res.vary('Accept-Encoding');
    const matches = req
      .get('If-None-Match')
      ?.split(',')
      .some(
        (value) =>
          value.trim() === '*' || value.trim().replace(/^W\//, '') === tag.replace(/^W\//, ''),
      );
    if (matches && res.statusCode >= 200 && res.statusCode < 300) {
      res.status(304);
      res.removeHeader('Content-Type');
      res.removeHeader('Content-Length');
      res.removeHeader('Content-Encoding');
      res.end();
      return res;
    }
    const encoding = preferredEncoding(req.get('Accept-Encoding'));
    if (
      !encoding ||
      bytes.length < 1024 ||
      !/(?:json|^text\/|javascript|svg)/i.test(contentType) ||
      res.getHeader('Content-Encoding')
    )
      return send(body);
    const key = encoding + ':' + digest,
      previous = encodings.get(key);
    const write = (encoded: Buffer) => {
      if (res.headersSent || res.writableEnded || res.destroyed) return;
      res.set('Content-Encoding', encoding);
      res.set('Content-Length', String(encoded.length));
      send(encoded);
    };
    if (previous) {
      write(previous);
      return res;
    }
    let work = pending.get(key);
    if (!work) {
      work = (
        encoding === 'br'
          ? brotli(bytes, { params: { [constants.BROTLI_PARAM_QUALITY]: 4 } })
          : compressGzip(bytes, { level: 6 })
      ).finally(() => pending.delete(key));
      pending.set(key, work);
    }
    void work
      .then((encoded) => {
        remember(key, encoded);
        write(encoded);
      })
      .catch(() => {
        if (!res.headersSent && !res.writableEnded && !res.destroyed) send(body);
      });
    return res;
  };
  next();
};
