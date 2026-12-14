import { HommikApiError, requestSignal, type HommikClient } from './client.js';
import { streamEventNames, type StreamEventName, type StreamEvents } from './events.generated.js';
import type { GetApiV1StreamRequest } from './operations.generated.js';
import { SseParser, type SseFrame } from './sse-parser.js';

type Query = NonNullable<NonNullable<GetApiV1StreamRequest['params']>['query']>;
export type StreamCheckpoint = { eventId: string; scope: string; subscription: string };
export type StreamSnapshot = {
  status: 'idle' | 'connecting' | 'open' | 'reconnecting' | 'resyncing' | 'closed' | 'error';
  lastEventId: string | null;
  lastMessageAt: string | null;
  error: HommikApiError | null;
};
export type StreamOptions = {
  autoConnect?: boolean;
  query?: Omit<Query, 'lastEventId'>;
  resume?: StreamCheckpoint;
  signal?: AbortSignal;
  onResync?: () => void | Promise<void>;
  onOpen?: () => void | Promise<void>;
  onError?: (error: HommikApiError) => void;
  retryBaseMs?: number;
  maxRetryMs?: number;
  connectTimeoutMs?: number;
  idleTimeoutMs?: number;
  maxFrameCharacters?: number;
};
export type StreamMetadata = { id: string | null };
type Handler = (payload: unknown, metadata: StreamMetadata) => void | Promise<void>;
const cursorPattern = /^\d{1,10}$/;
const eventName = (name: string): name is StreamEventName =>
  (streamEventNames as readonly string[]).includes(name);
function wait(milliseconds: number, signal: AbortSignal) {
  return new Promise<void>((resolve) => {
    const done = () => {
      clearTimeout(timer);
      signal.removeEventListener('abort', done);
      resolve();
    };
    const timer = setTimeout(done, Math.min(milliseconds, 2147483647));
    signal.addEventListener('abort', done, { once: true });
    if (signal.aborted) done();
  });
}
function streamError(error: unknown) {
  if (error instanceof HommikApiError) return error;
  if (
    error instanceof SyntaxError ||
    (error instanceof Error && error.message === 'STREAM_FRAME_TOO_LARGE')
  )
    return new HommikApiError(
      'INVALID_STREAM_FRAME',
      'The stream returned an invalid or oversized frame.',
    );
  return new HommikApiError('STREAM_DISCONNECTED', 'The connection was interrupted.');
}

export class HommikStream {
  private readonly scope: string;
  private readonly subscription: string;
  private readonly query: StreamOptions['query'];
  private readonly handlers = new Map<StreamEventName, Set<Handler>>();
  private readonly listeners = new Set<() => void>();
  private state: StreamSnapshot = {
    status: 'idle',
    lastEventId: null,
    lastMessageAt: null,
    error: null,
  };
  private cursor: string | undefined;
  private epoch = 0;
  private running = false;
  private manual = false;
  private controller: AbortController | undefined;
  private connectionCleanup: (() => void) | undefined;
  private unsubscribeScope: (() => void) | undefined;
  private unsubscribeAbort: (() => void) | undefined;
  private serverRetry = 0;
  constructor(
    private readonly client: HommikClient,
    private readonly options: StreamOptions = {},
  ) {
    this.scope = client.getSnapshot();
    this.query = structuredClone(options.query ?? {});
    this.subscription = client.queryKey('stream', { query: this.query })[3];
    const resume = options.resume;
    if (
      resume &&
      (resume.scope !== this.scope ||
        resume.subscription !== this.subscription ||
        !cursorPattern.test(resume.eventId))
    )
      throw new HommikApiError(
        'STREAM_CHECKPOINT_MISMATCH',
        'This checkpoint belongs to a different authentication or subscription context.',
      );
    this.cursor = resume?.eventId;
    this.state = { ...this.state, lastEventId: this.cursor ?? null };
    for (const value of [
      options.retryBaseMs,
      options.maxRetryMs,
      options.connectTimeoutMs,
      options.idleTimeoutMs,
      options.maxFrameCharacters,
    ])
      if (value !== undefined && (!Number.isFinite(value) || value < 1 || value > 2147483647))
        throw new RangeError('Stream timeouts and limits must be positive finite values.');
  }
  getSnapshot = () => this.state;
  listen = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  getCheckpoint(): StreamCheckpoint | undefined {
    return this.cursor && this.client.getSnapshot() === this.scope
      ? { eventId: this.cursor, scope: this.scope, subscription: this.subscription }
      : undefined;
  }
  subscribe<Name extends StreamEventName>(
    name: Name,
    handler: (payload: StreamEvents[Name], metadata: StreamMetadata) => void | Promise<void>,
  ) {
    const listeners = this.handlers.get(name) ?? new Set<Handler>();
    // Payloads use the same server-validated contract as typed HTTP responses.
    const wrapped: Handler = (payload, metadata) =>
      handler(payload as StreamEvents[Name], metadata);
    listeners.add(wrapped);
    this.handlers.set(name, listeners);
    if (this.options.autoConnect !== false) this.begin(false);
    return () => {
      listeners.delete(wrapped);
      if (!listeners.size) this.handlers.delete(name);
      if (!this.handlers.size && !this.manual) this.close();
    };
  }
  start() {
    this.begin(true);
  }
  close() {
    this.stop(false);
  }
  private current(epoch: number) {
    return this.running && this.epoch === epoch && this.client.getSnapshot() === this.scope;
  }
  private update(patch: Partial<StreamSnapshot>) {
    this.state = { ...this.state, ...patch };
    for (const listener of this.listeners) listener();
  }
  private stop(scopeChanged: boolean) {
    this.running = false;
    this.manual = false;
    this.epoch++;
    this.controller?.abort();
    this.controller = undefined;
    this.connectionCleanup?.();
    this.connectionCleanup = undefined;
    this.unsubscribeScope?.();
    this.unsubscribeScope = undefined;
    this.unsubscribeAbort?.();
    this.unsubscribeAbort = undefined;
    if (scopeChanged) this.cursor = undefined;
    this.update({
      status: 'closed',
      lastEventId: this.cursor ?? null,
      error: scopeChanged
        ? new HommikApiError('CONTEXT_CHANGED', 'Authentication context changed.')
        : null,
    });
  }
  private begin(manual: boolean) {
    this.manual ||= manual;
    if (this.running) return;
    if (this.client.getSnapshot() !== this.scope) {
      this.stop(true);
      return;
    }
    if (this.options.signal?.aborted) {
      this.stop(false);
      return;
    }
    this.running = true;
    const epoch = ++this.epoch,
      controller = new AbortController();
    this.controller = controller;
    this.unsubscribeScope = this.client.subscribe(() => this.stop(true));
    const aborted = () => this.close();
    this.options.signal?.addEventListener('abort', aborted, { once: true });
    this.unsubscribeAbort = () => this.options.signal?.removeEventListener('abort', aborted);
    void this.run(epoch, controller.signal);
  }
  private fail(error: HommikApiError) {
    this.stop(false);
    this.update({ status: 'error', error });
    try {
      this.options.onError?.(error);
    } catch {
      this.update({
        error: new HommikApiError('STREAM_HANDLER_FAILED', 'A stream callback failed.'),
      });
    }
  }
  private async frames(frames: SseFrame[], epoch: number) {
    for (const frame of frames) {
      if (!this.current(epoch)) return;
      if (frame.retry !== undefined)
        this.serverRetry = Math.min(Math.max(frame.retry, 1), 2147483647);
      if (frame.id !== undefined && !cursorPattern.test(frame.id) && frame.id !== '')
        throw new HommikApiError('INVALID_STREAM_FRAME', 'The stream returned an invalid cursor.');
      if (frame.id === '') {
        this.cursor = undefined;
        this.update({ lastEventId: null });
      }
      if (frame.id && this.cursor && Number(frame.id) <= Number(this.cursor)) continue;
      let payload: unknown;
      if (frame.data !== undefined && eventName(frame.event)) {
        payload = JSON.parse(frame.data);
        if (!payload || typeof payload !== 'object' || Array.isArray(payload))
          throw new HommikApiError(
            'INVALID_STREAM_FRAME',
            'The stream returned an invalid payload.',
          );
      }
      if (frame.id) {
        this.cursor = frame.id;
        this.update({ lastEventId: frame.id });
      }
      if (frame.data !== undefined && eventName(frame.event)) {
        for (const handler of [...(this.handlers.get(frame.event) ?? [])]) {
          if (!this.current(epoch)) return;
          try {
            await handler(payload, { id: frame.id || null });
          } catch {
            throw new HommikApiError('STREAM_HANDLER_FAILED', 'A stream callback failed.');
          }
        }
        if (!this.current(epoch)) return;
        this.update({ lastMessageAt: new Date().toISOString() });
        if (frame.event === 'device.unpaired') {
          this.client.rotateScope();
          return;
        }
      }
    }
  }
  private async callback(callback: (() => void | Promise<void>) | undefined) {
    try {
      await callback?.();
    } catch {
      throw new HommikApiError('STREAM_HANDLER_FAILED', 'A stream callback failed.');
    }
  }
  private async run(epoch: number, signal: AbortSignal) {
    let attempts = 0,
      resync = false;
    while (this.current(epoch)) {
      const connection = new AbortController(),
        connectionSignal = requestSignal(signal, connection.signal);
      const timer = setTimeout(() => connection.abort(), this.options.connectTimeoutMs ?? 12000);
      let idle: ReturnType<typeof setTimeout> | undefined,
        reader: ReadableStreamDefaultReader<Uint8Array> | undefined,
        body: ReadableStream<Uint8Array> | null | undefined;
      const cancelBody = () => {
        if (reader) void reader.cancel().catch(() => undefined);
        else void body?.cancel().catch(() => undefined);
      };
      connection.signal.addEventListener('abort', cancelBody, { once: true });
      const cleanup = () => {
        clearTimeout(timer);
        if (idle) clearTimeout(idle);
        connection.abort();
        cancelBody();
        connection.signal.removeEventListener('abort', cancelBody);
      };
      this.connectionCleanup = cleanup;
      this.update({
        status: resync ? 'resyncing' : attempts ? 'reconnecting' : 'connecting',
        error: null,
      });
      try {
        body = await this.client.execute(
          async (scopeSignal) => {
            const result = await this.client.raw.GET('/api/v1/stream', {
              params: {
                query: this.query,
              },
              headers: this.cursor ? { 'Last-Event-ID': this.cursor } : {},
              signal: requestSignal(scopeSignal, connectionSignal),
              parseAs: 'stream',
            });
            if (
              result.response.ok &&
              !result.response.headers
                .get('content-type')
                ?.toLowerCase()
                .startsWith('text/event-stream')
            ) {
              void result.response.body?.cancel().catch(() => undefined);
              throw new HommikApiError(
                'INVALID_RESPONSE',
                'Expected a Server-Sent Events response.',
              );
            }
            return result;
          },
          { id: 'getApiV1Stream', method: 'get', path: '/api/v1/stream', stream: true },
          connectionSignal,
        );
        clearTimeout(timer);
        if (!this.current(epoch)) {
          void body?.cancel().catch(() => undefined);
          return;
        }
        if (!body) throw new HommikApiError('INVALID_RESPONSE', 'The stream has no response body.');
        const watchdog = () => {
          if (idle) clearTimeout(idle);
          idle = setTimeout(() => connection.abort(), this.options.idleTimeoutMs ?? 75000);
        };
        watchdog();
        if (resync) {
          await this.callback(this.options.onResync);
          if (!this.current(epoch)) return;
          resync = false;
        }
        await this.callback(this.options.onOpen);
        if (!this.current(epoch)) return;
        this.update({ status: 'open', error: null });
        reader = body.getReader();
        const decoder = new TextDecoder(),
          parser = new SseParser(this.options.maxFrameCharacters);
        for (;;) {
          const chunk = await reader.read();
          if (!this.current(epoch)) return;
          if (chunk.done) {
            await this.frames(parser.feed(decoder.decode(), true), epoch);
            break;
          }
          watchdog();
          await this.frames(parser.feed(decoder.decode(chunk.value, { stream: true })), epoch);
          attempts = 0;
        }
        if (!this.current(epoch)) return;
        throw new HommikApiError('STREAM_DISCONNECTED', 'The connection ended; reconnecting.');
      } catch (caught) {
        if (!this.current(epoch)) return;
        const error = streamError(caught);
        if (error.code === 'STREAM_CURSOR_EXPIRED' && error.status === 409) {
          if (!this.options.onResync) {
            this.fail(error);
            return;
          }
          this.cursor = undefined;
          resync = true;
          attempts = 0;
          this.update({ status: 'resyncing', lastEventId: null, error });
          continue;
        }
        if (
          [
            'INVALID_RESPONSE',
            'INVALID_STREAM_FRAME',
            'STREAM_HANDLER_FAILED',
            'CONTEXT_CHANGED',
          ].includes(error.code) ||
          (error.status >= 400 && error.status < 500 && error.status !== 429) ||
          /FEATURE_DISABLED|FLAGS_UNAVAILABLE|NOT_CONFIGURED|KEY_REQUIRED|LICENSE_REQUIRED|NOT_SUPPORTED/.test(
            error.code,
          )
        ) {
          this.fail(error);
          return;
        }
        const delay = Math.max(
          this.serverRetry,
          (error.retryAfter ?? 0) * 1000,
          Math.min(
            (this.options.retryBaseMs ?? 1000) * 2 ** Math.min(attempts++, 20),
            this.options.maxRetryMs ?? 30000,
          ),
        );
        this.update({ status: 'reconnecting', error });
        await wait(delay, signal);
      } finally {
        cleanup();
        if (this.connectionCleanup === cleanup) this.connectionCleanup = undefined;
      }
    }
  }
}
export const createHommikStream = (client: HommikClient, options?: StreamOptions) =>
  new HommikStream(client, options);
export type { StreamEvents, StreamEventName } from './events.generated.js';
