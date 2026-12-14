import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ApiError } from '../api/client';
import { api } from '../api/endpoints';
import { Field, StrengthMeter, usePasswordScore } from '../auth/fields';
import { useI18n } from '../i18n/I18nProvider';
import type { Messages } from '../i18n/et';
import { MIN_LENGTH, REQUIRED_SCORE } from '../lib/passwordStrength';

/* Password recovery and email verification. The links in the emails open /taasta-parool and /kinnita-email. */

type Status = { kind: 'idle' | 'busy' | 'done' } | { kind: 'error'; message: string };

function failure(error: unknown, t: Messages): string {
  if (!(error instanceof ApiError)) return t.auth.failed;
  if (error.code === 'NETWORK_ERROR' || error.code === 'BACKEND_UNREACHABLE') return t.state.networkError;
  if (error.status === 429) return t.auth.rateLimited;
  return t.auth.failed;
}

function Frame({ title, lead, children }: { title: string; lead?: string; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-sm py-10 sm:py-16">
      <h1 className="font-serif text-3xl font-semibold tracking-tight">{title}</h1>
      {lead && <p className="mt-2 text-sm text-muted">{lead}</p>}
      <div className="mt-8">{children}</div>
    </div>
  );
}

/** Asks for the email; the answer never says whether an account exists. */
export function ForgotPasswordPage() {
  const { t } = useI18n();
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get('email') ?? '').trim();
    setStatus({ kind: 'busy' });
    try {
      await api.forgotPassword(email);
      setStatus({ kind: 'done' });
    } catch (error) {
      setStatus({ kind: 'error', message: failure(error, t) });
    }
  };
  return (
    <Frame title={t.auth.forgotTitle} lead={t.auth.forgotLead}>
      {status.kind === 'done' ? (
        <p role="status" className="border-l-2 border-accent pl-3">
          {t.auth.forgotSent}
        </p>
      ) : (
        <form onSubmit={submit} className="space-y-5">
          <Field label={t.auth.email} name="email" type="email" autoComplete="email" />
          <div role="alert" className="min-h-5 text-sm text-dear">
            {status.kind === 'error' ? status.message : null}
          </div>
          <button type="submit" className="button w-full" disabled={status.kind === 'busy'}>
            {t.auth.forgotSubmit}
          </button>
        </form>
      )}
      <p className="mt-6 text-sm">
        <Link to="/login" className="text-accent underline">
          {t.auth.toLogin}
        </Link>
      </p>
    </Frame>
  );
}

/** Sets a new password with the one-use token from the email (valid 30 minutes); other sessions are signed out. */
export function ResetPasswordPage() {
  const { t } = useI18n();
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const [password, setPassword] = useState('');
  const score = usePasswordScore(password);
  const [status, setStatus] = useState<Status>({ kind: 'idle' });

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (password.length < MIN_LENGTH || (score !== null && score < REQUIRED_SCORE)) {
      setStatus({ kind: 'error', message: t.auth.weakPassword });
      return;
    }
    setStatus({ kind: 'busy' });
    try {
      await api.resetPassword(token, password);
      setStatus({ kind: 'done' });
    } catch (error) {
      // A 400 here is an expired or used link (the strength rule was checked above).
      const expired = error instanceof ApiError && error.status === 400;
      setStatus({ kind: 'error', message: expired ? t.auth.resetExpired : failure(error, t) });
    }
  };

  if (!token) {
    return (
      <Frame title={t.auth.resetTitle}>
        <p>{t.auth.resetMissing}</p>
        <Link to="/unustasin-parooli" className="button mt-6">
          {t.auth.forgotTitle}
        </Link>
      </Frame>
    );
  }

  return (
    <Frame title={t.auth.resetTitle} lead={t.auth.resetLead}>
      {status.kind === 'done' ? (
        <div role="status">
          <p className="border-l-2 border-accent pl-3">{t.auth.resetDone}</p>
          <Link to="/login" className="button mt-6">
            {t.auth.toLogin}
          </Link>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-5">
          <Field
            label={t.auth.newPassword}
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={MIN_LENGTH}
            maxLength={72}
            hint={t.auth.passwordHint}
            onChange={setPassword}
            describedBy="password-strength"
          />
          <StrengthMeter password={password} score={score} />
          <div role="alert" className="min-h-5 text-sm text-dear">
            {status.kind === 'error' && (
              <>
                {status.message}{' '}
                {status.message === t.auth.resetExpired && (
                  <Link to="/unustasin-parooli" className="text-accent underline">
                    {t.auth.forgotTitle}
                  </Link>
                )}
              </>
            )}
          </div>
          <button type="submit" className="button w-full" disabled={status.kind === 'busy'}>
            {t.auth.resetSubmit}
          </button>
        </form>
      )}
    </Frame>
  );
}

/** Confirms the address with the one-use token; an expired link can be sent again. */
export function VerifyEmailPage() {
  const { t } = useI18n();
  const client = useQueryClient();
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const [status, setStatus] = useState<Status>({ kind: token ? 'busy' : 'idle' });
  // One-use token: the request runs once even when React mounts the page twice in development.
  const started = useRef(false);

  useEffect(() => {
    if (!token || started.current) return;
    started.current = true;
    api
      .verifyEmail(token)
      .then(({ user }) => {
        client.setQueryData(['me'], user);
        setStatus({ kind: 'done' });
      })
      .catch((error: unknown) =>
        setStatus({ kind: 'error', message: error instanceof ApiError && error.status === 400 ? t.auth.verifyExpired : failure(error, t) }),
      );
  }, [token, client, t]);

  return (
    <Frame title={t.auth.verifyTitle}>
      {status.kind === 'busy' && (
        <p role="status" aria-busy="true">
          {t.auth.verifying}
        </p>
      )}
      {status.kind === 'done' && (
        <div role="status">
          <p className="border-l-2 border-accent pl-3">{t.auth.verified}</p>
          <Link to="/" className="button mt-6">
            {t.nav.dashboard}
          </Link>
        </div>
      )}
      {(status.kind === 'error' || status.kind === 'idle') && (
        <>
          <p role="alert" className="text-dear">
            {status.kind === 'error' ? status.message : t.auth.verifyExpired}
          </p>
          <ResendVerification />
        </>
      )}
    </Frame>
  );
}

/** Sends a fresh verification link; the answer is the same whether or not the account exists. */
export function ResendVerification({ email: known }: { email?: string }) {
  const { t } = useI18n();
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const email = known ?? String(new FormData(event.currentTarget).get('email') ?? '').trim();
    setStatus({ kind: 'busy' });
    try {
      await api.resendVerification(email);
      setStatus({ kind: 'done' });
    } catch (error) {
      setStatus({ kind: 'error', message: failure(error, t) });
    }
  };
  if (status.kind === 'done') {
    return (
      <p role="status" className="mt-4 text-sm">
        {t.auth.resendSent}
      </p>
    );
  }
  return (
    <form onSubmit={submit} className="mt-4 space-y-3">
      {!known && <Field label={t.auth.email} name="email" type="email" autoComplete="email" />}
      <button type="submit" className="button-quiet h-11" disabled={status.kind === 'busy'}>
        {t.auth.resendSubmit}
      </button>
      {status.kind === 'error' && (
        <p role="alert" className="text-sm text-dear">
          {status.message}
        </p>
      )}
    </form>
  );
}
