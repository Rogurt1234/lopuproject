import { useQuery } from '@tanstack/react-query';
import { useState, type FormEvent, type MutableRefObject, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ApiError } from '../api/client';
import { setupApi } from '../api/devices';
import { useAuth } from '../auth/AuthProvider';
import { Field, ResendVerification, StrengthMeter, usePasswordScore } from '../auth/fields';
import { ErrorNote } from '../components/QueryView';
import { SkeletonLines } from '../components/Skeleton';
import { useI18n } from '../i18n/I18nProvider';
import type { Messages } from '../i18n/et';
import { MIN_LENGTH, REQUIRED_SCORE } from '../lib/passwordStrength';
import { withAccountFlag } from '../setup/context';
import { afterAccount, type Draft } from './api';
import { clearRegistration, type Registration } from './state';

/** Why creating the account failed, in words; an existing email gets a way to sign in. */
function failure(error: unknown, t: Messages): ReactNode {
  if (!(error instanceof ApiError)) return t.auth.failed;
  if (error.status === 429) return t.auth.rateLimited;
  if (error.status === 409) {
    return (
      <>
        {t.auth.exists}{' '}
        <Link to="/login" className="underline">
          {t.auth.toLogin}
        </Link>
      </>
    );
  }
  if (error.status === 400) return /password/i.test(error.message) ? t.auth.weakPassword : t.auth.checkFields;
  if (error.code === 'NETWORK_ERROR' || error.code === 'BACKEND_UNREACHABLE') return t.state.networkError;
  return t.auth.failed;
}

/** What the draft cannot hold yet is saved to the new account; a failure here only leaves that setting at its default. */
async function saveLeftovers(reg: Registration): Promise<void> {
  const work: Promise<unknown>[] = [];
  if (reg.clockStyle !== 'splitflap') work.push(afterAccount.clockStyle(reg.clockStyle));
  if (reg.answers.news === 'done') work.push(afterAccount.news(reg.categories, reg.regionBalance));
  await Promise.allSettled(work);
}

/**
 * 8. "Salvesta oma Hommik": name, email and password create the account with the draft, which carries every answer
 * into it (contract v45). Sign-in with Google comes with OpenID Connect, which the backend has deferred.
 */
export function AccountStep({
  reg,
  registering,
  renew,
  onRegistered,
}: {
  reg: Registration;
  registering: MutableRefObject<boolean>;
  /** A website draft that expired is replaced (answers and all) before the account is created. */
  renew: () => Promise<Draft>;
  onRegistered: (email: string) => void;
}) {
  const { t } = useI18n();
  const r = t.register.account;
  const { register } = useAuth();
  const [password, setPassword] = useState('');
  const score = usePasswordScore(password);
  const [error, setError] = useState<ReactNode>(null);
  const [busy, setBusy] = useState(false);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get('email') ?? '').trim();
    const displayName = String(form.get('displayName') ?? '').trim();
    // The same rule the server applies, so the reason shows next to the form.
    if (password.length < MIN_LENGTH || (score !== null && score < REQUIRED_SCORE)) {
      setError(t.auth.weakPassword);
      return;
    }
    setBusy(true);
    setError(null);
    registering.current = true;
    const create = (draft: Draft) => register({ email, password, displayName, draftToken: draft.draftToken });
    try {
      try {
        await create(reg.draft);
      } catch (caught) {
        if (!(caught instanceof ApiError && caught.code === 'DRAFT_NOT_FOUND') || reg.origin !== 'web') throw caught;
        await create(await renew());
      }
      await saveLeftovers(reg);
      onRegistered(email);
    } catch (caught) {
      registering.current = false;
      setError(failure(caught, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <h1 tabIndex={-1} className="font-serif text-3xl font-semibold leading-tight tracking-tight outline-none md:text-4xl">
        {r.title}
      </h1>
      <p className="mt-2 text-lg text-muted">{reg.origin === 'device' ? r.leadDevice : r.lead}</p>
      <form onSubmit={(event) => void onSubmit(event)} className="mt-6 max-w-sm space-y-5">
        <Field label={t.auth.displayName} name="displayName" autoComplete="name" maxLength={60} />
        <Field label={t.auth.email} name="email" type="email" autoComplete="email" />
        <Field
          label={t.auth.password}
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
          {error}
        </div>
        <button type="submit" className="button w-full" disabled={busy}>
          {busy ? r.creating : r.submit}
        </button>
      </form>
      <p className="mt-6 text-sm text-muted">
        {t.auth.haveAccount}{' '}
        <Link to="/login" state={reg.setupPath ? { from: withAccountFlag(reg.setupPath) } : undefined} className="font-medium text-accent underline">
          {t.auth.toLogin}
        </Link>
      </p>
    </div>
  );
}

const NEXT_POLL_MS = 5000;

/**
 * After a website registration: the email check (the page moves on by itself once the link is opened), then "valmis"
 * with how to connect a screen: plug it in and scan the code it shows.
 */
export function Finished({ email }: { email: string }) {
  const { t } = useI18n();
  const r = t.register.account;
  const next = useQuery({
    queryKey: ['setup-next'],
    queryFn: setupApi.next,
    refetchInterval: (query) => (query.state.data && query.state.data.action !== 'verify_email' ? false : NEXT_POLL_MS),
  });
  if (!next.data) {
    return (
      <div className="mx-auto max-w-xl py-8">
        {next.isError ? <ErrorNote error={next.error} onRetry={() => void next.refetch()} /> : <SkeletonLines count={4} />}
      </div>
    );
  }
  if (next.data.action === 'verify_email') {
    return (
      <Done title={t.setupPhone.verifyTitle} lead={t.setupPhone.verifyLead(email)}>
        <p className="text-muted">{r.verifyNote}</p>
        <ResendVerification email={email} />
      </Done>
    );
  }
  return (
    <Done title={r.doneTitle} lead={r.doneLead}>
      <p className="border-l-2 border-rule pl-3 text-lg">{r.connectScreen}</p>
      <Link to="/" className="button mt-6" onClick={clearRegistration}>
        {r.open}
      </Link>
    </Done>
  );
}

function Done({ title, lead, children }: { title: string; lead: string; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-xl py-8">
      <h1 className="font-serif text-3xl font-semibold leading-tight tracking-tight md:text-4xl">{title}</h1>
      <p className="mt-2 text-lg text-muted">{lead}</p>
      <div className="mt-8">{children}</div>
    </div>
  );
}
