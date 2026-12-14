import { useQueryClient } from '@tanstack/react-query';
import { useId, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ApiError } from '../api/client';
import { api } from '../api/endpoints';
import { useAuth } from '../auth/AuthProvider';
import { ResendVerification } from '../pages/AccountRecoveryPage';
import { useI18n } from '../i18n/I18nProvider';

/**
 * Your data: download everything as JSON (GET /me/export), or delete the account with the password
 * (DELETE /me). A household with other members has to be handed over first; deletion then clears
 * every account-scoped cache and browser copy.
 */
export function AccountData() {
  const { t } = useI18n();
  const id = useId();
  const { user } = useAuth();
  const client = useQueryClient();
  const navigate = useNavigate();
  const [exporting, setExporting] = useState<'idle' | 'busy' | 'failed'>('idle');
  const [confirming, setConfirming] = useState(false);
  const [password, setPassword] = useState('');
  const [deleteState, setDeleteState] = useState<{ status: 'idle' | 'busy' } | { status: 'error'; message: string }>({ status: 'idle' });
  if (!user) return null;

  const download = async () => {
    setExporting('busy');
    try {
      const data = await api.exportData();
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `hommik-andmed-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(url);
      setExporting('idle');
    } catch {
      setExporting('failed');
    }
  };

  const remove = async (event: FormEvent) => {
    event.preventDefault();
    setDeleteState({ status: 'busy' });
    try {
      await api.deleteAccount(password);
      client.clear();
      try {
        Object.keys(window.localStorage)
          .filter((key) => key.startsWith('hommik.') && key !== 'hommik.theme')
          .forEach((key) => window.localStorage.removeItem(key));
      } catch {
        // Nothing stored, or storage unavailable.
      }
      navigate('/', { replace: true });
      window.location.reload();
    } catch (error) {
      const message =
        error instanceof ApiError
          ? error.code === 'HOUSEHOLD_TRANSFER_REQUIRED'
            ? t.account.transferRequired
            : error.code === 'PASSWORD_INCORRECT' || error.status === 401
              ? t.account.wrongPassword
              : error.message
          : t.state.networkError;
      setDeleteState({ status: 'error', message });
    }
  };

  return (
    <section aria-labelledby={`${id}-title`} className="py-8">
      <h2 id={`${id}-title`} className="font-serif text-2xl font-semibold">
        {t.account.title}
      </h2>
      <p className="mt-1 max-w-prose text-sm text-muted">{t.account.lead}</p>
      <div className="mt-4 space-y-6">
        {user.emailVerificationRequired && (
          <div className="border-l-2 border-accent pl-3 text-sm">
            <p>{t.account.unverified(user.email)}</p>
            <ResendVerification email={user.email} />
          </div>
        )}
        <div>
          <button type="button" className="button-quiet" onClick={() => void download()} disabled={exporting === 'busy'}>
            {exporting === 'busy' ? t.account.preparing : t.account.download}
          </button>
          <p className="mt-1 text-xs text-muted">{t.account.downloadNote}</p>
          {exporting === 'failed' && (
            <p role="alert" className="mt-1 text-sm text-dear">
              {t.account.downloadFailed}
            </p>
          )}
        </div>
        <div className="border-t border-rule pt-4">
          {!confirming ? (
            <button type="button" className="button-quiet text-dear" onClick={() => setConfirming(true)}>
              {t.account.delete}
            </button>
          ) : (
            <form onSubmit={(event) => void remove(event)} className="max-w-sm space-y-3">
              <p className="text-sm">{t.account.deleteWarning}</p>
              <p className="text-xs text-muted">{t.account.displayNote}</p>
              <label htmlFor={`${id}-password`} className="block text-sm font-medium">
                {t.auth.password}
              </label>
              <input
                id={`${id}-password`}
                type="password"
                autoComplete="current-password"
                className="field"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
              {deleteState.status === 'error' && (
                <p role="alert" className="text-sm text-dear">
                  {deleteState.message}
                </p>
              )}
              <div className="flex gap-2">
                <button type="submit" className="button bg-dear" disabled={deleteState.status === 'busy' || password.length === 0}>
                  {t.account.deleteConfirm}
                </button>
                <button type="button" className="button-quiet" onClick={() => setConfirming(false)}>
                  {t.devices.cancel}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
