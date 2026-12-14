import { useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { createHommikStream, type HommikStream, type StreamEvents } from '@hommik/api-client';
import { hommik } from '../api/client';
import { keys } from '../api/queries';
import { useAuth } from '../auth/AuthProvider';
import type { PriceTick } from '../api/types';

/** The frames the web app reacts to; payloads are the generated event types. */
type Frames = Pick<StreamEvents, 'event.breaking' | 'event.updated' | 'price.tick' | 'electricity.published' | 'notification.unread'>;
export type FrameName = keyof Frames;
const FRAME_NAMES: FrameName[] = ['event.breaking', 'event.updated', 'price.tick', 'electricity.published', 'notification.unread'];

/** The contract allows at most 20 symbols per connection. */
const MAX_SYMBOLS = 20;
const RESUBSCRIBE_MS = 400;
const EVENTS_NUDGE_MS = 1000;

type Listener = (data: never) => void;

type Stream = {
  subscribe: <N extends FrameName>(name: N, listener: (data: Frames[N]) => void) => () => void;
  watchSymbols: (symbols: string[]) => () => void;
};

const StreamContext = createContext<Stream | null>(null);

/**
 * One generated stream connection for the whole app. Components register the symbols they show; the union (first 20)
 * selects the subscription. The client reconnects with Last-Event-ID itself and asks for a resync when the cursor
 * expired, which refetches the views that live frames keep current.
 */
export function StreamProvider({ children }: { children: ReactNode }) {
  const client = useQueryClient();
  const listeners = useRef(new Map<FrameName, Set<Listener>>());
  const symbolCounts = useRef(new Map<string, number>());
  const [symbolKey, setSymbolKey] = useState('');
  const userId = useAuth().user?.id ?? null;

  const stream = useMemo<Stream>(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const publishSymbols = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        setSymbolKey([...symbolCounts.current.keys()].sort().slice(0, MAX_SYMBOLS).join(','));
      }, RESUBSCRIBE_MS);
    };
    return {
      subscribe: (name, listener) => {
        const set = listeners.current.get(name) ?? new Set<Listener>();
        listeners.current.set(name, set);
        set.add(listener as Listener);
        return () => set.delete(listener as Listener);
      },
      watchSymbols: (symbols) => {
        const unique = [...new Set(symbols)];
        unique.forEach((symbol) => symbolCounts.current.set(symbol, (symbolCounts.current.get(symbol) ?? 0) + 1));
        publishSymbols();
        return () => {
          unique.forEach((symbol) => {
            const count = (symbolCounts.current.get(symbol) ?? 1) - 1;
            if (count <= 0) symbolCounts.current.delete(symbol);
            else symbolCounts.current.set(symbol, count);
          });
          publishSymbols();
        };
      },
    };
  }, []);

  useEffect(() => {
    // Every stream needs a session; a signed-out visitor has nothing to listen to.
    if (!userId) return undefined;
    let stream: HommikStream | null = null;
    let newsNudge: ReturnType<typeof setTimeout> | undefined;
    let eventsNudge: ReturnType<typeof setTimeout> | undefined;
    let cancelled = false;

    const dispatch = (name: FrameName, data: unknown) => {
      if (name === 'event.breaking' || name === 'event.updated') {
        // Frames carry canonical place names; the localised list is fetched again instead (batched).
        clearTimeout(eventsNudge);
        eventsNudge = setTimeout(() => void client.invalidateQueries({ queryKey: ['events'] }), EVENTS_NUDGE_MS);
        // A changed story cluster usually means new articles: re-check feed heads, gently batched.
        clearTimeout(newsNudge);
        newsNudge = setTimeout(() => {
          void client.invalidateQueries({ queryKey: ['news-head'] });
          void client.invalidateQueries({ queryKey: keys.stories });
        }, 5000);
      }
      if (name === 'electricity.published') void client.invalidateQueries({ queryKey: ['electricity'] });
      listeners.current.get(name)?.forEach((listener) => (listener as (value: unknown) => void)(data));
    };

    const open = () => {
      const live = createHommikStream(hommik, {
        query: symbolKey ? { symbols: symbolKey } : {},
        onResync: async () => {
          await Promise.all([
            client.invalidateQueries({ queryKey: ['events'] }),
            client.invalidateQueries({ queryKey: ['electricity'] }),
            client.invalidateQueries({ queryKey: keys.stories }),
          ]);
        },
      });
      stream = live;
      FRAME_NAMES.forEach((name) => live.subscribe(name, (data) => dispatch(name, data)));
    };

    // Live updates can wait until the page has loaded: the first paint never waits on the stream.
    let started: ReturnType<typeof setTimeout> | undefined;
    const start = () => {
      started = setTimeout(() => {
        if (!cancelled) open();
      }, 0);
    };
    if (document.readyState === 'complete') start();
    else window.addEventListener('load', start, { once: true });
    return () => {
      cancelled = true;
      clearTimeout(started);
      window.removeEventListener('load', start);
      clearTimeout(newsNudge);
      clearTimeout(eventsNudge);
      stream?.close();
    };
    // A new session (sign-in or sign-out) gets a fresh connection with the matching cookie.
  }, [client, symbolKey, userId]);

  return <StreamContext.Provider value={stream}>{children}</StreamContext.Provider>;
}

function useStream(): Stream {
  const value = useContext(StreamContext);
  if (!value) throw new Error('useStream must be used inside StreamProvider');
  return value;
}

export function useStreamFrame<N extends FrameName>(name: N, listener: (data: Frames[N]) => void): void {
  const stream = useStream();
  const latest = useRef(listener);
  latest.current = listener;
  useEffect(() => stream.subscribe(name, (data) => latest.current(data)), [stream, name]);
}

/** Latest live tick per symbol for the given symbols, registered with the shared stream. */
export function usePriceTicks(symbols: string[]): Record<string, PriceTick> {
  const stream = useStream();
  const key = symbols.join(',');
  const [ticks, setTicks] = useState<Record<string, PriceTick>>({});

  useEffect(() => {
    if (!key) return undefined;
    const wanted = new Set(key.split(','));
    const stopWatching = stream.watchSymbols([...wanted]);
    const unsubscribe = stream.subscribe('price.tick', (tick) => {
      if (wanted.has(tick.symbol)) setTicks((current) => ({ ...current, [tick.symbol]: tick }));
    });
    return () => {
      stopWatching();
      unsubscribe();
    };
  }, [stream, key]);

  return ticks;
}
