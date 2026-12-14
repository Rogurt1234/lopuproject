import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { ApiError } from '../api/client';
import { useI18n } from '../i18n/I18nProvider';

const unreachable = (error: unknown) =>
  error instanceof ApiError && (error.code === 'NETWORK_ERROR' || error.code === 'BACKEND_UNREACHABLE');

/**
 * Shown while the server cannot be reached. Panels keep their last saved copy, so this line says that what is on
 * screen is from the cache; it disappears with the first successful answer.
 */
export function ConnectionBanner() {
  const { t } = useI18n();
  const client = useQueryClient();
  const [offline, setOffline] = useState(false);

  useEffect(
    () =>
      client.getQueryCache().subscribe((event) => {
        if (event.type !== 'updated' || event.action.type === 'fetch') return;
        const { status, error, fetchStatus } = event.query.state;
        if (status === 'error' && unreachable(error)) setOffline(true);
        else if (status === 'success' && fetchStatus === 'idle' && event.action.type === 'success') setOffline(false);
      }),
    [client],
  );

  if (!offline) return null;
  return (
    <div role="status" className="border-b border-rule bg-sunken">
      <p className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 text-sm sm:px-6 lg:px-8">
        <span>{t.state.offlineBanner}</span>
        <button type="button" className="button-quiet" onClick={() => void client.refetchQueries({ type: 'active' })}>
          {t.state.retry}
        </button>
      </p>
    </div>
  );
}
