import {
  createContext,
  createElement,
  useContext,
  useEffect,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { HommikClient } from './client.js';
const Context = createContext<HommikClient | null>(null);
export function HommikProvider({
  client,
  children,
}: {
  client: HommikClient;
  children?: ReactNode;
}) {
  const cache = useQueryClient();
  useEffect(() => {
    const clear = () => {
      void cache.cancelQueries({ queryKey: [client.id] });
      cache.removeQueries({ queryKey: [client.id] });
      for (const mutation of cache.getMutationCache().findAll({ mutationKey: [client.id] }))
        cache.getMutationCache().remove(mutation);
    };
    const unsubscribe = client.subscribe(clear);
    return () => {
      unsubscribe();
      clear();
    };
  }, [client, cache]);
  return createElement(Context.Provider, { value: client }, children);
}
export function useHommikClient() {
  const client = useContext(Context);
  if (!client) throw new Error('Wrap API hooks in HommikProvider inside QueryClientProvider.');
  useSyncExternalStore(client.subscribe, client.getSnapshot, client.getSnapshot);
  return client;
}
