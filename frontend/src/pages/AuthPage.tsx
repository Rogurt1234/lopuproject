import { useRef, useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ApiError } from '../api/client';
import { useAuth } from '../auth/AuthProvider';
import { Field } from '../auth/fields';
import { useI18n } from '../i18n/I18nProvider';
import type { Messages } from '../i18n/et';

const OTHER_APPS = /^\/(r\/|ekraan(\/|$|\?))/;

function errorMessage(error: unknown, t: Messages): string {
  if (!(error instanceof ApiError)) return t.auth.failed;
  if (error.status === 429) return t.auth.rateLimited;
  if (error.status === 401 || error.status === 400) return t.auth.invalid;
  if (error.code === 'NETWORK_ERROR' || error.code === 'BACKEND_UNREACHABLE') return t.state.networkError;
  return t.auth.failed;
}

/** Signing in. A new account is made by building the wall first (`/registreeru`, the interactive registration). */
export function AuthPage() {
  const { t } = useI18n();
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // `?next=` comes from pages outside the website app (the phone remote); only same-site paths are followed.
  const next = new URLSearchParams(location.search).get('next');
  const from = (location.state as { from?: string } | null)?.from ?? (next && /^\/(?!\/)/.test(next) ? next : '/');
  // Set while this form signs in, so the submit handler (not the guard below) decides where to go.
  const submitting = useRef(false);

  if (user && !submitting.current) {
    if (OTHER_APPS.test(from)) {
      window.location.assign(from);
      return null;
    }
    return <Navigate to={from} replace />;
  }

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError(null);
    submitting.current = true;
    try {
      // Login always returns to the dashboard or the page the user came from, never to onboarding.
      await login({ email: String(form.get('email') ?? '').trim(), password: String(form.get('password') ?? '') });
      // The phone remote and the wall are separate apps: going back to them is a full page load.
      if (OTHER_APPS.test(from)) window.location.assign(from);
      else navigate(from, { replace: true });
    } catch (caught) {
      submitting.current = false;
      setError(errorMessage(caught, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-sm py-10 sm:py-16">
      <h1 className="font-serif text-3xl font-semibold tracking-tight">{t.auth.loginTitle}</h1>
      <p className="mt-2 text-sm text-muted">{t.auth.loginLead}</p>
      <form onSubmit={(event) => void onSubmit(event)} className="mt-8 space-y-5">
        <Field label={t.auth.email} name="email" type="email" autoComplete="email" />
        <Field label={t.auth.password} name="password" type="password" autoComplete="current-password" maxLength={72} />
        <p className="-mt-3 text-sm">
          <Link to="/unustasin-parooli" className="text-accent underline">
            {t.auth.forgotLink}
          </Link>
        </p>
        <div role="alert" className="min-h-5 text-sm text-dear">
          {error}
        </div>
        <button type="submit" className="button w-full" disabled={busy}>
          {t.auth.submitLogin}
        </button>
      </form>
      <p className="mt-6 text-sm text-muted">
        {t.auth.noAccount}{' '}
        <Link to="/registreeru" state={location.state} className="font-medium text-accent underline">
          {t.auth.toRegister}
        </Link>
      </p>
    </div>
  );
}
