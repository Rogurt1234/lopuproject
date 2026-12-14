import { setTimeout as delay } from 'node:timers/promises';
import { z } from 'zod';
import { serverErrorCodeSchema } from '../../src/api/conventions/error-catalog.js';
export class SimulatorHttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
  ) {
    super(`Simulator API request failed: HTTP ${status}, ${code}.`);
  }
}
export class SimulatorHttp {
  private cookie = '';
  private cooldown = 0;
  constructor(
    private readonly base: string,
    private readonly origin: string,
    private readonly signal: AbortSignal,
  ) {}
  async logout() {
    if (!this.cookie) return;
    try {
      await this.call('/api/v1/auth/logout', z.null(), 'POST', undefined, undefined, true);
    } finally {
      this.cookie = '';
    }
  }
  async call<T>(
    path: string,
    schema: z.ZodType<T>,
    method = 'GET',
    body?: unknown,
    token?: string,
    cleanup = false,
  ): Promise<T> {
    const signal = cleanup ? AbortSignal.timeout(3000) : this.signal;
    for (let attempt = 0; ; attempt++) {
      signal.throwIfAborted();
      if (!cleanup && this.cooldown > Date.now())
        await delay(this.cooldown - Date.now(), undefined, { signal });
      let response: Response;
      try {
        response = await fetch(this.base + path, {
          method,
          redirect: 'error',
          signal: AbortSignal.any([signal, AbortSignal.timeout(cleanup ? 3000 : 12000)]),
          headers: {
            Origin: this.origin,
            ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
            ...(token ? { Authorization: 'Bearer ' + token } : {}),
            ...(this.cookie ? { Cookie: this.cookie } : {}),
          },
          ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
        });
      } catch {
        signal.throwIfAborted();
        if (method === 'GET' && attempt < 2) {
          await delay(250 * 2 ** attempt, undefined, { signal });
          continue;
        }
        throw new SimulatorHttpError(0, 'TRANSPORT_ERROR');
      }
      // Capture the owned login before decoding so finally can also revoke a malformed login response.
      if (path === '/api/v1/auth/login') {
        const cookie = response.headers
          .getSetCookie()
          .find((value) => value.startsWith('hommik_session='));
        if (cookie) this.cookie = cookie.split(';')[0]!;
      }
      if (response.status === 429 && !cleanup && attempt < 2) {
        const header = response.headers.get('retry-after');
        const seconds = header && /^\d+$/.test(header) ? Number(header) : null;
        const retryAt = seconds === null ? Date.parse(header ?? '') : Date.now() + seconds * 1000;
        this.cooldown = Number.isFinite(retryAt)
          ? Math.max(Date.now() + 1000, retryAt)
          : Date.now() + 60000;
        await response.body?.cancel();
        continue;
      }
      let value: unknown;
      try {
        value = response.status === 204 ? null : await response.json();
      } catch {
        throw new SimulatorHttpError(response.status, 'INVALID_JSON');
      }
      if (!response.ok) {
        const error = z
          .object({ error: z.object({ code: serverErrorCodeSchema }) })
          .safeParse(value);
        throw new SimulatorHttpError(
          response.status,
          error.success ? error.data.error.code : 'HTTP_ERROR',
        );
      }
      return schema.parse(value);
    }
  }
}
