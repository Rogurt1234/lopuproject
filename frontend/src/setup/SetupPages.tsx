import { useQuery } from '@tanstack/react-query';
import { useId, useState, type FormEvent } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { setupApi } from '../api/devices';
import { useAuth } from '../auth/AuthProvider';
import { SkeletonLines } from '../components/Skeleton';
import { useI18n } from '../i18n/I18nProvider';
import { Expired, Frame, SetupError, SetupFlow } from './SetupFlow';
import { readSetupContext } from './context';

const TOKEN = /^[A-Za-z0-9_-]{22}$/;
/** Six letters or digits, shown with a dash in the middle (K7Q-4MP). */
const normalise = (value: string) => {
  const raw = value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  return raw.length > 3 ? `${raw.slice(0, 3)}-${raw.slice(3)}` : raw;
};

function useRegistrationReturn(path: string) {
  const { user, ready } = useAuth();
  const remembered = readSetupContext();
  const returning = remembered?.path === path && Boolean(remembered.registeredEmail && remembered.details);
  return {
    pending: returning && !ready,
    details: returning && user?.email.toLowerCase() === remembered.registeredEmail?.toLowerCase() ? remembered.details : undefined,
  };
}

/** /seo/:token, opened by scanning the screen's setup QR code. */
export function SetupTokenPage() {
  const { t } = useI18n();
  const { token = '' } = useParams();
  const [params] = useSearchParams();
  const valid = TOKEN.test(token);
  const path = `/seo/${token}`;
  const registration = useRegistrationReturn(path);
  const details = useQuery({
    queryKey: ['setup', token],
    queryFn: () => setupApi.details(token),
    enabled: valid && !registration.pending && !registration.details,
    retry: false,
    staleTime: Infinity,
  });
  if (registration.details) return <SetupFlow details={registration.details} path={path} resumeAccount={false} />;
  if (!valid) {
    return (
      <Frame title={t.setupPhone.title}>
        <Expired />
      </Frame>
    );
  }
  if (details.isPending) return <Loading />;
  if (details.isError) {
    return (
      <Frame title={t.setupPhone.title}>
        <SetupError error={details.error} onRetry={() => void details.refetch()} />
      </Frame>
    );
  }
  return <SetupFlow details={details.data} path={path} resumeAccount={params.get('konto') === '1'} />;
}

/** /alusta: "or open hommik.ee/alusta and enter the code" from the screen. The code lives in the address
 * (`?kood=`), so the flow resumes there after signing in. */
export function SetupCodePage() {
  const { t } = useI18n();
  const s = t.setupPhone;
  const id = useId();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const fromUrl = normalise(params.get('kood') ?? '');
  const [code, setCode] = useState(fromUrl);
  const [invalid, setInvalid] = useState(false);
  const path = `${pathname}?kood=${encodeURIComponent(fromUrl)}`;
  const registration = useRegistrationReturn(path);
  const lookup = useQuery({
    queryKey: ['setup-code', fromUrl],
    queryFn: () => setupApi.byCode(fromUrl),
    enabled: fromUrl.length === 7 && !registration.pending && !registration.details,
    retry: false,
    staleTime: Infinity,
  });
  if (registration.details) return <SetupFlow details={registration.details} path={path} resumeAccount={false} />;
  if (lookup.data) {
    return <SetupFlow details={lookup.data} path={path} resumeAccount={params.get('konto') === '1'} />;
  }
  if (lookup.isFetching || registration.pending) return <Loading />;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const value = normalise(code);
    setInvalid(value.length !== 7);
    if (value.length === 7) navigate(`${pathname}?kood=${encodeURIComponent(value)}`, { replace: true });
  };
  return (
    <Frame title={s.codeTitle} lead={s.codeLead}>
      <form onSubmit={submit} noValidate className="space-y-4">
        <div>
          <label htmlFor={id} className="mb-1 block font-medium">
            {s.codeLabel}
          </label>
          <input
            id={id}
            className="field h-14 w-48 font-mono text-2xl uppercase tracking-[0.15em]"
            value={code}
            onChange={(event) => setCode(normalise(event.target.value))}
            autoComplete="one-time-code"
            autoCapitalize="characters"
            spellCheck={false}
            aria-invalid={invalid || undefined}
            aria-describedby={invalid ? `${id}-error` : undefined}
          />
          {invalid && (
            <p id={`${id}-error`} role="alert" className="mt-1 text-sm text-dear">
              {s.codeInvalid}
            </p>
          )}
        </div>
        <button type="submit" className="button">
          {s.codeSubmit}
        </button>
      </form>
      {lookup.isError && <SetupError error={lookup.error} onRetry={() => void lookup.refetch()} />}
    </Frame>
  );
}

function Loading() {
  return (
    <div className="mx-auto max-w-xl py-8" role="status" aria-busy="true">
      <SkeletonLines count={4} />
    </div>
  );
}
