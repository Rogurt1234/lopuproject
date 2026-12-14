import { useQuery } from '@tanstack/react-query';
import { Skeleton } from '../components/Skeleton';
import { lazy, Suspense, type ReactNode } from 'react';
import { ApiError } from '../api/client';
import type { Language } from '../api/types';
import { I18nProvider, useI18n } from '../i18n/I18nProvider';
import { readStorage } from '../lib/storage';
import { remoteApi } from './api';

const STATE_REFRESH_MS = 60_000;
const RemotePanel = lazy(() => import('./RemotePanel'));

/** /r/:token: the phone remote opened by the screen's corner QR. Its own entry: no website shell, no router. */
export function RemoteRoot() {
  const stored = readStorage('hommik.lang', (value) => (value === 'en' || value === 'et' ? value : null));
  const lang: Language = stored ?? 'et';
  const token = window.location.pathname.split('/')[2] ?? '';
  return (
    <I18nProvider lang={lang}>
      <RemoteApp token={token} />
    </I18nProvider>
  );
}

function RemoteApp({ token }: { token: string }) {
  const opened = useQuery({ queryKey: ['remote-open', token], queryFn: () => remoteApi.open(token), retry: false, staleTime: Infinity, enabled: /^[A-Za-z0-9_-]{16}$/.test(token) });
  const deviceId = opened.data?.deviceId ?? null;
  const state = useQuery({
    queryKey: ['remote-state', deviceId],
    queryFn: () => remoteApi.state(deviceId ?? ''),
    enabled: deviceId !== null,
    refetchInterval: STATE_REFRESH_MS,
    retry: false,
  });

  const failure = opened.error ?? state.error;
  if (!/^[A-Za-z0-9_-]{16}$/.test(token) || failure) return <Problem error={failure} token={token} />;
  return (
    <Page>
      {state.data ? (
        <Suspense fallback={<LoadingRemote />}>
          <RemotePanel state={state.data} token={token} />
        </Suspense>
      ) : <LoadingRemote />}
    </Page>
  );
}

function LoadingRemote() {
  const { t } = useI18n();
  return (
    <div role="status" aria-busy="true" className="space-y-3 py-8">
      <p className="sr-only">{t.display.loading}</p>
      <Skeleton className="h-8 w-2/3" />
      <Skeleton className="h-24" />
      <Skeleton className="h-40" />
    </div>
  );
}

/** An expired code, a restricted screen or an unreachable server, in words, with the way forward. */
function Problem({ error, token }: { error: unknown; token: string }) {
  const { t } = useI18n();
  const r = t.remote;
  const code = error instanceof ApiError ? error.code : null;
  if (code === 'REMOTE_LOCKED') {
    return (
      <Page>
        <h1 className="py-6 font-serif text-3xl font-semibold">{r.restrictedTitle}</h1>
        <p>{r.householdOnly}</p>
        <a href={`/login?next=${encodeURIComponent(`/r/${token}`)}`} className="button mt-6">
          {r.signIn}
        </a>
      </Page>
    );
  }
  if (code === null || code === 'REMOTE_SESSION_REQUIRED' || code === 'NOT_FOUND' || code === 'DEVICE_NOT_FOUND') {
    return (
      <Page>
        <h1 className="py-6 font-serif text-3xl font-semibold">{r.expired}</h1>
        <p className="text-muted">{r.expiredLead}</p>
      </Page>
    );
  }
  return (
    <Page>
      <h1 className="py-6 font-serif text-3xl font-semibold">{r.unavailable}</h1>
      <button type="button" className="button" onClick={() => window.location.reload()}>
        {t.state.retry}
      </button>
    </Page>
  );
}

function Page({ children }: { children: ReactNode }) {
  return <main className="mx-auto min-h-screen max-w-xl px-4 pb-28">{children}</main>;
}
