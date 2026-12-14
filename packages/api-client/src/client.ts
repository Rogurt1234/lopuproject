import createFetchClient, { type Client } from 'openapi-fetch';
import type { paths, components } from './schema.generated.js';
import type { WirePaths, MoneyPaths, MoneyMedia } from './transport-types.js';
import { httpErrors, isServerErrorCode, type ServerErrorInfo } from './error-codes.generated.js';

export class HommikApiError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status = 0,
    public readonly retryAfter?: number,
    public readonly requestId?: string,
    public readonly details?: components['schemas']['CanonicalError']['error']['details'],
  ) {
    super(message);
    this.name = 'HommikApiError';
  }
  get info(): ServerErrorInfo | undefined {
    return isServerErrorCode(this.code) ? httpErrors[this.code] : undefined;
  }
}
type Result = { response: Response; data?: unknown; error?: unknown };
type Success<T> = T extends { error?: never; data: infer Data } ? Data : never;
export type Operation = {
  id: string;
  method: string;
  path: string;
  stream?: boolean;
  canonical?: boolean;
};
export type ClientOptions = {
  baseUrl?: string;
  fetch?: (request: Request) => Promise<Response>;
  headers?: HeadersInit;
  timeoutMs?: number;
};
const record = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
function retryAfter(response: Response) {
  const raw = response.headers.get('retry-after');
  if (!raw) return undefined;
  const seconds = Number(raw),
    value = Number.isFinite(seconds) ? seconds : (Date.parse(raw) - Date.now()) / 1000;
  return Number.isFinite(value) ? Math.max(0, Math.ceil(value)) : undefined;
}
function failure(response: Response, body: unknown) {
  const error = record(body) && record(body.error) ? body.error : null;
  return new HommikApiError(
    typeof error?.code === 'string' ? error.code : 'HTTP_ERROR',
    typeof error?.message === 'string' ? error.message : `Request failed (${response.status}).`,
    response.status,
    typeof error?.retryAfter === 'number' && error.retryAfter >= 0
      ? error.retryAfter
      : retryAfter(response),
    response.headers.get('x-request-id') ?? undefined,
    Array.isArray(error?.details)
      ? error.details.flatMap((item: unknown) =>
          record(item) && typeof item.path === 'string' && typeof item.code === 'string'
            ? [{ path: item.path, code: item.code }]
            : [],
        )
      : undefined,
  );
}
function stable(value: unknown, references: WeakMap<object, string>): string {
  if (typeof value === 'function') {
    let identity = references.get(value);
    if (!identity) {
      identity = crypto.randomUUID();
      references.set(value, identity);
    }
    return JSON.stringify(identity);
  }
  if (value instanceof Headers) return stable(Object.fromEntries(value), references);
  if (Array.isArray(value))
    return '[' + value.map((item) => stable(item, references)).join(',') + ']';
  if (record(value))
    return (
      '{' +
      Object.keys(value)
        .sort()
        .filter((key) => key !== 'signal' && value[key] !== undefined)
        .map((key) => JSON.stringify(key) + ':' + stable(value[key], references))
        .join(',') +
      '}'
    );
  return JSON.stringify(value) ?? 'null';
}
export const requestSignal = (scope: AbortSignal, caller?: AbortSignal | null) =>
  caller ? AbortSignal.any([scope, caller]) : scope;

export class HommikClient {
  readonly id = crypto.randomUUID();
  readonly baseUrl: string;
  private revision = 0;
  private controller = new AbortController();
  private readonly listeners = new Set<() => void>();
  private readonly identities = new Map<string, string>();
  private readonly references = new WeakMap<object, string>();
  private rejected = false;
  private principal: string | null | undefined;
  private transport: Client<WirePaths<paths>, 'application/json'>;
  private canonicalTransport: Client<WirePaths<paths>, 'application/vnd.hommik.v2+json'>;
  private moneyTransport: Client<MoneyPaths<paths>, MoneyMedia>;
  constructor(private readonly options: ClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? '').replace(/\/$/, '');
    this.transport = this.makeTransport<WirePaths<paths>, 'application/json'>(
      'application/json',
      options.headers,
    );
    this.canonicalTransport = this.makeTransport<WirePaths<paths>, MoneyMedia>(
      'application/vnd.hommik.v2+json',
      options.headers,
    );
    this.moneyTransport = this.makeTransport<MoneyPaths<paths>, MoneyMedia>(
      'application/vnd.hommik.v2+json',
      options.headers,
      true,
    );
  }
  private makeTransport<Paths extends {}, Media extends 'application/json' | MoneyMedia>(
    media: Media,
    headers?: HeadersInit,
    money = false,
  ) {
    const transport = createFetchClient<Paths, Media>({
      baseUrl: this.baseUrl,
      credentials: 'include',
      headers: new Headers(headers),
      fetch: this.options.fetch,
    });
    transport.use({
      onRequest({ request }) {
        if (new URL(request.url).pathname !== '/api/v1/stream')
          request.headers.set('Accept', media);
        if (money) request.headers.set('Content-Type', 'application/vnd.hommik.v2+json');
        else if (
          request.headers.get('Content-Type')?.split(';')[0] === 'application/vnd.hommik.v2+json'
        )
          request.headers.set('Content-Type', 'application/json');
        return request;
      },
    });
    return transport;
  }
  get raw() {
    return this.transport;
  }
  get rawCanonical() {
    return this.canonicalTransport;
  }
  get rawMoney() {
    return this.moneyTransport;
  }
  getSnapshot = () => this.id + ':' + this.revision;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  changeAuthentication(headers?: HeadersInit) {
    this.transport = this.makeTransport<WirePaths<paths>, 'application/json'>(
      'application/json',
      headers,
    );
    this.canonicalTransport = this.makeTransport<WirePaths<paths>, MoneyMedia>(
      'application/vnd.hommik.v2+json',
      headers,
    );
    this.moneyTransport = this.makeTransport<MoneyPaths<paths>, MoneyMedia>(
      'application/vnd.hommik.v2+json',
      headers,
      true,
    );
    this.rotateScope();
  }
  rotateScope(rejected = false) {
    this.revision++;
    this.rejected = rejected;
    this.principal = rejected ? null : undefined;
    const previous = this.controller;
    this.controller = new AbortController();
    this.identities.clear();
    previous.abort(new HommikApiError('CONTEXT_CHANGED', 'Authentication context changed.'));
    for (const listener of this.listeners) listener();
  }
  queryKey(operationId: string, request: unknown) {
    const key = stable(request ?? {}, this.references);
    let identity = this.identities.get(key);
    if (!identity) {
      if (this.identities.size >= 1000)
        this.identities.delete(this.identities.keys().next().value!);
      identity = crypto.randomUUID();
      this.identities.set(key, identity);
    }
    return [this.id, this.getSnapshot(), operationId, identity] as const;
  }
  async execute<T extends Result>(
    call: (signal: AbortSignal) => Promise<T>,
    operation: Operation,
    callerSignal?: AbortSignal | null,
  ): Promise<Success<T>> {
    const revision = this.revision,
      signal = operation.stream
        ? requestSignal(this.controller.signal, callerSignal)
        : AbortSignal.any([
            this.controller.signal,
            AbortSignal.timeout(this.options.timeoutMs ?? 12000),
            ...(callerSignal ? [callerSignal] : []),
          ]);
    let result: T;
    let onAbort: (() => void) | undefined;
    try {
      signal.throwIfAborted();
      const pending = call(signal);
      void pending.then(
        (late) => {
          if (signal.aborted || revision !== this.revision)
            void late.response.body?.cancel().catch(() => undefined);
        },
        () => undefined,
      );
      result = await Promise.race([
        pending,
        new Promise<never>((_resolve, reject) => {
          onAbort = () =>
            reject(new HommikApiError('REQUEST_ABORTED', 'Request was cancelled or timed out.'));
          signal.addEventListener('abort', onAbort, { once: true });
          if (signal.aborted) onAbort();
        }),
      ]);
    } catch (error) {
      if (revision !== this.revision)
        throw new HommikApiError('CONTEXT_CHANGED', 'Authentication context changed.');
      if (error instanceof HommikApiError) throw error;
      if (error instanceof SyntaxError)
        throw new HommikApiError('INVALID_RESPONSE', 'The API returned an invalid response.');
      throw new HommikApiError(
        signal.aborted ? 'REQUEST_ABORTED' : 'NETWORK_ERROR',
        signal.aborted ? 'Request was cancelled or timed out.' : 'The API could not be reached.',
      );
    } finally {
      if (onAbort) signal.removeEventListener('abort', onAbort);
    }
    if (revision !== this.revision) {
      void result.response.body?.cancel().catch(() => undefined);
      throw new HommikApiError('CONTEXT_CHANGED', 'Authentication context changed.');
    }
    if (signal.aborted) {
      void result.response.body?.cancel().catch(() => undefined);
      throw new HommikApiError('REQUEST_ABORTED', 'Request was cancelled or timed out.');
    }
    const apiPath = operation.path.replace(/^\/api\/v\d+/, '');
    const boundary =
      (operation.method === 'post' &&
        ['/auth/login', '/auth/register', '/auth/logout', '/auth/reset'].includes(apiPath)) ||
      (operation.method === 'delete' && apiPath === '/me');
    if (!result.response.ok) {
      if (result.response.status === 401 && !boundary && !this.rejected) this.rotateScope(true);
      throw failure(result.response, result.error);
    }
    const payload = operation.canonical && record(result.data) ? result.data.data : result.data;
    const user = record(payload) && record(payload.user) ? payload.user : undefined;
    const principal = typeof user?.id === 'string' ? user.id : undefined;
    if (boundary) {
      this.rotateScope();
      this.principal = principal ?? null;
    } else if (operation.method === 'get' && apiPath === '/auth/me' && principal) {
      if (this.principal !== undefined && this.principal !== principal) this.rotateScope();
      this.principal = principal;
      this.rejected = false;
    }
    return result.data as Success<T>;
  }
}
export const createHommikClient = (options?: ClientOptions) => new HommikClient(options);
