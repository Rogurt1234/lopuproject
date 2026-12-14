import { useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useHommikClient } from './react-context.js';
import {
  createHommikStream,
  type HommikStream,
  type StreamOptions,
  type StreamMetadata,
} from './stream.js';
import type { StreamEventName, StreamEvents } from './events.generated.js';

export function useStream(options: StreamOptions & { enabled?: boolean } = {}) {
  const client = useHommikClient(),
    cache = useQueryClient(),
    scope = client.getSnapshot(),
    latest = useRef(options);
  latest.current = options;
  const queryIdentity = client.queryKey('stream', {
      query: options.query ?? {},
    })[3],
    resume = options.resume,
    resumeIdentity = resume ? `${resume.scope}:${resume.subscription}:${resume.eventId}` : '',
    stream = useMemo(() => {
      const connection = createHommikStream(client, {
        ...options,
        autoConnect: false,
        onResync: async () => {
          await cache.invalidateQueries({ queryKey: [client.id] });
          await latest.current.onResync?.();
        },
        onOpen: async () => {
          if (!connection.getCheckpoint() && connection.getSnapshot().status !== 'resyncing')
            await cache.invalidateQueries({ queryKey: [client.id] });
          await latest.current.onOpen?.();
        },
        onError: (error) => latest.current.onError?.(error),
      });
      return connection;
    }, [
      client,
      cache,
      scope,
      queryIdentity,
      resumeIdentity,
      options.signal,
      options.retryBaseMs,
      options.maxRetryMs,
      options.connectTimeoutMs,
      options.idleTimeoutMs,
      options.maxFrameCharacters,
    ]);
  const snapshot = useSyncExternalStore(stream.listen, stream.getSnapshot, stream.getSnapshot);
  useEffect(() => {
    if (options.enabled !== false) stream.start();
    return () => stream.close();
  }, [stream, options.enabled]);
  return { stream, ...snapshot };
}
export function useStreamEvent<Name extends StreamEventName>(
  stream: HommikStream,
  name: Name,
  handler: (payload: StreamEvents[Name], metadata: StreamMetadata) => void | Promise<void>,
) {
  const latest = useRef(handler);
  latest.current = handler;
  useEffect(
    () => stream.subscribe(name, (payload, metadata) => latest.current(payload, metadata)),
    [stream, name],
  );
}
