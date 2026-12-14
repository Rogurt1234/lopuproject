import { lookup } from 'node:dns/promises';
import { BlockList, isIP } from 'node:net';
import { Agent, fetch as providerFetch } from 'undici';
import { config } from '../config.js';
import { withCircuit, recordFetchFailure } from './circuit.js';
import { requestContext } from './request-context.js';
const denied = new BlockList();
class HttpStatusFailure extends Error {
  constructor(public response: Response) {
    super(`HTTP_${response.status}`);
  }
}
for (const [base, bits] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.168.0.0', 16],
  ['192.0.2.0', 24],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 4],
  ['240.0.0.0', 4],
] as const)
  denied.addSubnet(base, bits, 'ipv4');
export function publicAddress(ip: string) {
  const family = isIP(ip);
  return family === 4
    ? !denied.check(ip, 'ipv4')
    : family === 6 && /^[23][a-f0-9]{0,3}:/i.test(ip) && !/^2001:(?:db8|0):|^2002:/i.test(ip);
}
export async function publicDestination(value: string, signal: AbortSignal) {
  const url = new URL(value);
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    url.username ||
    url.password ||
    (url.port && !['80', '443'].includes(url.port))
  )
    throw new Error('Public URL required');
  const host = url.hostname.replace(/^\[|\]$/g, '').replace(/\.$/, '');
  if (
    /(^|\.)(localhost|local|internal)$/i.test(host) ||
    (!host.includes('.') && !isIP(host)) ||
    (isIP(host) && !publicAddress(host))
  )
    throw new Error('Private destination rejected');
  signal.throwIfAborted();
  let onAbort: () => void = () => {};
  const addresses = await Promise.race([
    lookup(host, { all: true }),
    new Promise<never>((_, reject) => {
      onAbort = () => reject(signal.reason);
      signal.addEventListener('abort', onAbort, { once: true });
    }),
  ]).finally(() => signal.removeEventListener('abort', onAbort));
  if (!addresses.length || addresses.some((a) => !publicAddress(a.address)))
    throw new Error('Private destination rejected');
  return { url, address: addresses[0]! };
}
export async function readLimited(response: Response, maxBytes: number) {
  const length = Number(response.headers.get('content-length'));
  if (length > maxBytes) {
    await response.body?.cancel();
    throw new Error('RESPONSE_TOO_LARGE');
  }
  if (!response.body) return new Uint8Array();
  const reader = response.body.getReader(),
    chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        throw new Error('RESPONSE_TOO_LARGE');
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const output = new Uint8Array(size);
  let offset = 0;
  for (const c of chunks) {
    output.set(c, offset);
    offset += c.length;
  }
  return output;
}
export async function publicFetch(
  value: string,
  options: RequestInit & { maxBytes?: number; timeoutMs?: number } = {},
): Promise<Response> {
  await (await import('../services/flags/providers.js')).assertProviderAllowed(value);
  const signal = AbortSignal.any([
    AbortSignal.timeout(
      Math.max(
        1,
        Math.min(
          10000,
          options.timeoutMs ?? config.HTTP_TIMEOUT_MS,
          (requestContext.getStore()?.deadlineAt ?? Infinity) - Date.now(),
        ),
      ),
    ),
    ...(options.signal ? [options.signal] : []),
    ...(requestContext.getStore()?.signal ? [requestContext.getStore()!.signal!] : []),
  ]);
  try {
    return await withCircuit(value, async () => {
      let target = value,
        method = options.method ?? 'GET',
        body = options.body;
      const headers = new Headers(options.headers);
      for (let redirects = 0; redirects <= 3; redirects++) {
        await (await import('../services/flags/providers.js')).assertProviderAllowed(target);
        const { url, address } = await publicDestination(target, signal),
          dispatcher = new Agent({
            connections: 1,
            pipelining: 1,
            connect: {
              lookup: (_host, opts, callback) => {
                if (opts.all) callback(null, [address]);
                else callback(null, address.address, address.family);
              },
            },
          });
        try {
          const response = await providerFetch(url, {
            ...options,
            method,
            body,
            headers: [...headers],
            signal,
            redirect: 'manual',
            dispatcher,
          } as unknown as Parameters<typeof providerFetch>[1]);
          if ([301, 302, 303, 307, 308].includes(response.status)) {
            const location = response.headers.get('location');
            await response.body?.cancel();
            if (options.redirect === 'error') throw new Error('Redirect rejected');
            if (!location || redirects === 3) throw new Error('Redirect rejected');
            const next = new URL(location, url);
            if (url.protocol === 'https:' && next.protocol !== 'https:')
              throw new Error('Insecure redirect rejected');
            if (
              next.origin !== url.origin &&
              ((method !== 'GET' && method !== 'HEAD') ||
                [...headers.keys()].some(
                  (key) =>
                    ![
                      'accept',
                      'accept-language',
                      'content-type',
                      'user-agent',
                      'if-none-match',
                      'if-modified-since',
                      'range',
                    ].includes(key),
                ))
            )
              throw new Error('Credentialed redirect rejected');
            if (
              response.status === 303 ||
              ([301, 302].includes(response.status) && method === 'POST')
            ) {
              method = 'GET';
              body = undefined;
              headers.delete('Content-Type');
            }
            target = next.href;
            continue;
          }
          const bytes = await readLimited(
              response as unknown as Response,
              options.maxBytes ?? 5_000_000,
            ),
            result = new Response([204, 205, 304].includes(response.status) ? null : bytes, {
              status: response.status,
              headers: [...response.headers],
            });
          if (response.status >= 500 || response.status === 429)
            throw new HttpStatusFailure(result);
          if (response.status >= 400) await recordFetchFailure(value, 'HTTP_' + response.status);
          return result;
        } finally {
          const deadline = setTimeout(() => void dispatcher.destroy().catch(() => undefined), 1000);
          deadline.unref();
          try {
            await dispatcher.close();
          } catch {
            await dispatcher.destroy().catch(() => undefined);
          } finally {
            clearTimeout(deadline);
          }
        }
      }
      throw new Error('Redirect rejected');
    });
  } catch (error) {
    if (error instanceof HttpStatusFailure) return error.response;
    throw error;
  }
}
