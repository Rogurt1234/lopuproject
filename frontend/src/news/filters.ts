import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useSyncExternalStore } from 'react';
import { api } from '../api/endpoints';
import { keys } from '../api/queries';
import type { Article, NewsFilter, NewsFilterKind, NewsFiltersResponse } from '../api/types';
import { useAuth } from '../auth/AuthProvider';
import { readStorage, writeStorage } from '../lib/storage';

const GUEST_KEY = 'hommik.newsFilters';
const KINDS: NewsFilterKind[] = ['source', 'category', 'keyword'];

/** Lower-cased and whitespace-collapsed, as the contract normalises keywords. */
export const normalizeKeyword = (value: string) => value.trim().toLocaleLowerCase().replace(/\s+/g, ' ');

function parseGuest(value: unknown): NewsFilter[] | null {
  if (!Array.isArray(value)) return null;
  return value.filter(
    (item): item is NewsFilter =>
      typeof item === 'object' &&
      item !== null &&
      typeof (item as NewsFilter).id === 'string' &&
      KINDS.includes((item as NewsFilter).kind) &&
      typeof (item as NewsFilter).value === 'string',
  );
}

// Guest filters: a tiny external store so every component sees the same list.
let guest: NewsFilter[] = readStorage(GUEST_KEY, parseGuest) ?? [];
const listeners = new Set<() => void>();
const setGuest = (next: NewsFilter[]) => {
  guest = next;
  writeStorage(GUEST_KEY, next);
  listeners.forEach((listener) => listener());
};
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export function matchesFilter(article: Article, filter: NewsFilter): boolean {
  if (filter.kind === 'source') return article.source === filter.value;
  if (filter.kind === 'category') return article.category === filter.value;
  return normalizeKeyword(`${article.title} ${article.summary}`).includes(filter.value);
}

export type NewsFilters = {
  filters: NewsFilter[];
  isLocal: boolean;
  hidden: (article: Article) => boolean;
  add: (kind: NewsFilterKind, value: string) => Promise<void>;
  remove: (id: string) => void;
};

/**
 * "Näita vähem". Signed in, filters live on the server (`/me/news-filters`) and apply to the feeds
 * there; they are also applied here so a hidden story can animate out immediately.
 */
export function useNewsFilters(): NewsFilters {
  const { user } = useAuth();
  const client = useQueryClient();
  const local = useSyncExternalStore(subscribe, () => guest);
  const remote = useQuery({ queryKey: keys.newsFilters, queryFn: api.newsFilters, enabled: Boolean(user), staleTime: Infinity });

  const refreshFeeds = useCallback(() => {
    void client.invalidateQueries({ queryKey: ['news-head'] });
    void client.invalidateQueries({ queryKey: ['news'] });
  }, [client]);

  const { mutateAsync: addRemote } = useMutation({
    mutationFn: api.addNewsFilter,
    onMutate: async (input) => {
      await client.cancelQueries({ queryKey: keys.newsFilters });
      const previous = client.getQueryData<NewsFiltersResponse>(keys.newsFilters);
      const optimistic: NewsFilter = { id: `pending-${Date.now()}`, ...input, createdAt: new Date().toISOString() };
      client.setQueryData<NewsFiltersResponse>(keys.newsFilters, { filters: [...(previous?.filters ?? []), optimistic] });
      return previous;
    },
    onError: (_error, _input, previous) => client.setQueryData(keys.newsFilters, previous),
    onSettled: () => {
      void client.invalidateQueries({ queryKey: keys.newsFilters });
      refreshFeeds();
    },
  });
  const { mutate: removeRemote } = useMutation({
    mutationFn: api.removeNewsFilter,
    onMutate: (id) => {
      const previous = client.getQueryData<NewsFiltersResponse>(keys.newsFilters);
      if (previous) client.setQueryData(keys.newsFilters, { filters: previous.filters.filter((item) => item.id !== id) });
      return previous;
    },
    onError: (_error, _id, previous) => client.setQueryData(keys.newsFilters, previous),
    onSettled: () => {
      void client.invalidateQueries({ queryKey: keys.newsFilters });
      void client.invalidateQueries({ queryKey: ['news-feed'] });
      refreshFeeds();
    },
  });

  const filters = user ? (remote.data?.filters ?? []) : local;

  return {
    filters,
    isLocal: !user,
    hidden: (article) => filters.some((filter) => matchesFilter(article, filter)),
    add: async (kind, raw) => {
      const value = kind === 'keyword' ? normalizeKeyword(raw) : raw;
      if (filters.some((filter) => filter.kind === kind && filter.value === value)) return;
      if (user) {
        await addRemote({ kind, value });
        return;
      }
      setGuest([...guest, { id: `local-${Date.now()}`, kind, value, createdAt: new Date().toISOString() }]);
    },
    remove: (id) => {
      if (user) removeRemote(id);
      else setGuest(guest.filter((filter) => filter.id !== id));
    },
  };
}
