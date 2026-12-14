import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { ApiError, isSilentError } from '../api/client';
import { api } from '../api/endpoints';
import type { User } from '../api/types';
import { readStorage, removeStorage, writeStorage } from '../lib/storage';
import { clearGuestDraft } from '../onboarding/model';

type Credentials = { email: string; password: string };
type Registration = Credentials & { displayName: string; draftToken?: string };

type Auth = {
  user: User | null;
  ready: boolean;
  /** The session check itself failed (not a 401): the reader may be signed in, so this is shown as an error. */
  failed: unknown;
  recheck: () => void;
  login: (body: Credentials) => Promise<User>;
  /** Resolves to where the backend sends a new account: '/alusta' (onboarding) or '/'. */
  register: (body: Registration) => Promise<string>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<Auth | null>(null);
const ME = ['me'] as const;
/**
 * Data a sign-in does not change. A registration draft's preview and search are authorised by the draft's own token,
 * not the session; creating the account consumes the draft, so refetching them then would only fail.
 */
const STATIC_KEYS = new Set(['me', 'cities', 'news-sources', 'nameday', 'currency', 'catalog', 'draft-preview', 'draft-geo']);
const PRIVATE_KEYS = new Set(['preferences', 'news-filters', 'saved', 'onboarding', 'my-devices', 'device-feed']);

/**
 * The session cookie is httpOnly, so the page cannot see it. This flag remembers that this browser
 * signed in, so guests never fire a doomed `/auth/me` (whose 401 browsers log as a console error).
 */
const SESSION_HINT = 'hommik.session';
export const hasSessionHint = () => readStorage(SESSION_HINT, (value) => (value === true ? true : null)) === true;
const setSessionHint = (on: boolean) => (on ? writeStorage(SESSION_HINT, true) : removeStorage(SESSION_HINT));

async function fetchMe(): Promise<User | null> {
  if (!hasSessionHint()) return null;
  try {
    return (await api.me()).user;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      setSessionHint(false);
      return null;
    }
    throw error;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const client = useQueryClient();
  const me = useQuery({
    queryKey: ME,
    queryFn: fetchMe,
    staleTime: Infinity,
    retry: false,
  });
  /** Session changes alter per-user data (saved flags, preferences, weather language): drop it all. */
  const switchUser = (user: User | null) => {
    setSessionHint(user !== null);
    // The server merges a guest's onboarding choices into the account; the local copy is done.
    if (user) clearGuestDraft();
    void client.cancelQueries({ queryKey: ME, exact: true });
    client.setQueryData(ME, user);
    const accountData = {
      predicate: (query: { queryKey: readonly unknown[] }) => !STATIC_KEYS.has(String(query.queryKey[0])),
    };
    if (!user) {
      client.removeQueries(accountData);
      return;
    }
    // Drop account-only data before refreshing data shared by the same screen across sign-ins.
    client.removeQueries({
      predicate: (query) => PRIVATE_KEYS.has(String(query.queryKey[0])),
    });
    // The rest reloads in the background; navigation after login does not wait for it.
    void client.resetQueries(accountData);
  };

  const { mutateAsync: loginAsync } = useMutation({
    mutationFn: api.login,
    onSuccess: ({ user }) => switchUser(user),
  });
  const { mutateAsync: registerAsync } = useMutation({
    mutationFn: api.register,
    onSuccess: ({ user }) => switchUser(user),
  });
  const { mutateAsync: logoutAsync } = useMutation({
    mutationFn: api.logout,
    onSuccess: () => switchUser(null),
  });

  const refetchMe = me.refetch;
  const value = useMemo<Auth>(
    () => ({
      user: me.data ?? null,
      ready: !me.isPending,
      failed: me.isError && !isSilentError(me.error) ? me.error : null,
      recheck: () => void refetchMe(),
      login: async (body) => (await loginAsync(body)).user,
      register: async (body) => (await registerAsync(body)).redirectTo ?? '/',
      logout: logoutAsync,
    }),
    [me.data, me.isPending, me.isError, me.error, refetchMe, loginAsync, registerAsync, logoutAsync],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): Auth {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}
