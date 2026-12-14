import type { UseQueryResult } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';
import { ApiError, isSilentError } from '../api/client';
import { useI18n } from '../i18n/I18nProvider';
import type { Messages } from '../i18n/et';

type Props<T> = {
  query: UseQueryResult<T>;
  skeleton: ReactNode;
  errorText?: string;
  children: (data: T) => ReactNode;
};

/** After this long a skeleton gains a note and a retry, so loading never looks endless. */
const SLOW_MS = 10_000;

/** Renders the skeleton while loading, a specific retryable message on failure, otherwise the content. */
export function QueryView<T>({ query, skeleton, errorText, children }: Props<T>) {
  if (query.data !== undefined) return <>{children(query.data)}</>;
  // A request dropped by an account change or navigation is refetched; keep the skeleton meanwhile.
  if (query.isError && !isSilentError(query.error)) return <ErrorNote error={query.error} text={errorText} onRetry={() => query.refetch()} />;
  return (
    <div role="status" aria-busy="true">
      {skeleton}
      <SlowNote onRetry={() => query.refetch()} />
    </div>
  );
}

function SlowNote({ onRetry }: { onRetry: () => void }) {
  const { t } = useI18n();
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), SLOW_MS);
    return () => clearTimeout(timer);
  }, []);
  if (!slow) return null;
  return (
    <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-muted">
      {t.state.slow}
      <button type="button" className="button-quiet" onClick={onRetry}>
        {t.state.retry}
      </button>
    </p>
  );
}

/** The reader-facing sentence for an API error code; anything unknown is "the source is not answering". */
export function errorMessage(error: unknown, t: Messages): string {
  if (!(error instanceof ApiError)) return t.state.unavailable;
  switch (error.code) {
    case 'NETWORK_ERROR':
    case 'BACKEND_UNREACHABLE':
      return t.state.networkError;
    case 'SERVICE_STARTING':
      return t.state.starting;
    case 'DATABASE_UNAVAILABLE':
      return t.state.database;
    case 'NOT_CONFIGURED':
      return t.state.notConfigured;
    case 'FEATURE_DISABLED':
    case 'FEATURE_FLAGS_UNAVAILABLE':
      return t.state.featureDisabled;
    default:
      break;
  }
  if (error.status === 429) return t.state.rateLimited;
  if (error.status === 401) return t.state.signIn;
  if (error.status === 403) return t.state.forbidden;
  if (error.status === 404) return t.state.notFound;
  return t.state.unavailable;
}

export function ErrorNote({ error, text, onRetry }: { error: unknown; text?: string; onRetry: () => void }) {
  const { t } = useI18n();
  return (
    <div className="border-l-2 border-dear py-1 pl-3 text-sm">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <p>{text ?? errorMessage(error, t)}</p>
        <button type="button" className="button-quiet" onClick={onRetry}>
          {t.state.retry}
        </button>
      </div>
    </div>
  );
}
