import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { api } from '../api/endpoints';
import { keys } from '../api/queries';
import type { Language, Preferences } from '../api/types';
import { useAuth } from '../auth/AuthProvider';
import { readStorage, writeStorage } from '../lib/storage';

type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

type Prefs = {
  /** Null until the defaults or the user's saved preferences have loaded. */
  prefs: Preferences | null;
  language: Language;
  /** True when preferences live only in this browser (logged out). */
  isLocal: boolean;
  status: SaveStatus;
  error: unknown;
  update: (patch: Partial<Preferences>) => void;
};

const PrefsContext = createContext<Prefs | null>(null);
const PREFERENCES = ['preferences'] as const;
const LANGUAGE_KEY = 'hommik.lang';
/** `GET /markets` accepts up to 100 symbols (contract v2). */
export const MAX_WATCHLIST = 100;

const isLanguage = (value: unknown): value is Language => value === 'et' || value === 'en';

export function PrefsProvider({ children }: { children: ReactNode }) {
  const { user, ready } = useAuth();
  const client = useQueryClient();
  const [storedLanguage, setStoredLanguage] = useState<Language>(
    () => readStorage(LANGUAGE_KEY, (v) => (isLanguage(v) ? v : null)) ?? 'et',
  );
  const [savedOnce, setSavedOnce] = useState(false);

  // Every read needs a session, so the defaults come from the account's own dashboard, only when its preferences fail.
  const remote = useQuery({ queryKey: PREFERENCES, queryFn: api.preferences, enabled: ready && Boolean(user) });
  const dashboard = useQuery({ queryKey: keys.dashboard, queryFn: api.dashboard, enabled: ready && Boolean(user) && remote.isError });

  const mutation = useMutation({
    mutationFn: api.updatePreferences,
    onMutate: async (patch) => {
      await client.cancelQueries({ queryKey: PREFERENCES });
      const previous = client.getQueryData<Preferences>(PREFERENCES);
      if (previous) client.setQueryData<Preferences>(PREFERENCES, { ...previous, ...patch });
      return previous;
    },
    onError: (_error, _patch, previous) => {
      if (previous) client.setQueryData(PREFERENCES, previous);
    },
    onSuccess: (saved) => {
      client.setQueryData(PREFERENCES, saved);
      setSavedOnce(true);
    },
  });
  const { mutate } = mutation;

  // The account's dashboard defaults, used only when its preferences cannot load.
  const defaults = useMemo<Preferences | null>(
    () =>
      dashboard.data
        ? {
            city: dashboard.data.city,
            sources: dashboard.data.sources,
            watchlist: dashboard.data.watchlist,
            layout: dashboard.data.layout,
            topics: [],
            language: storedLanguage,
          }
        : null,
    [dashboard.data, storedLanguage],
  );
  // When an account's preferences cannot load (backend down), the page falls back to the defaults instead of going blank.
  const accountFallback = Boolean(user) && remote.isError;
  const prefs = useMemo<Preferences | null>(() => {
    // Signed-out visitors see only the welcome page, which needs no preferences.
    if (!user) return null;
    return remote.data ?? (accountFallback ? defaults : null);
  }, [user, remote.data, accountFallback, defaults]);

  const update = useCallback(
    (patch: Partial<Preferences>) => {
      if (patch.language) {
        setStoredLanguage(patch.language);
        writeStorage(LANGUAGE_KEY, patch.language);
      }
      // Signed out, only the language (kept in this browser) can change.
      if (user) mutate(patch);
      else setSavedOnce(true);
    },
    [user, mutate],
  );

  const status: SaveStatus = mutation.isPending
    ? 'saving'
    : mutation.isError
      ? 'error'
      : savedOnce
        ? 'saved'
        : 'idle';

  const value: Prefs = {
    prefs,
    language: prefs?.language ?? storedLanguage,
    isLocal: !user,
    status,
    error: user && !prefs ? (dashboard.error ?? remote.error) : null,
    update,
  };

  return <PrefsContext.Provider value={value}>{children}</PrefsContext.Provider>;
}

export function usePrefs(): Prefs {
  const value = useContext(PrefsContext);
  if (!value) throw new Error('usePrefs must be used inside PrefsProvider');
  return value;
}
