import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useId, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ApiError } from '../api/client';
import { deviceApi, setupApi, type Rotation, type SetupDetails } from '../api/devices';
import { useAuth } from '../auth/AuthProvider';
import { ResendVerification } from '../auth/fields';
import { ErrorNote } from '../components/QueryView';
import { RotationCheck } from '../devices/RotationCheck';
import { useI18n } from '../i18n/I18nProvider';
import { useInstall } from '../lib/pwa';
import { clearSetupContext, readSetupContext, withAccountFlag, writeSetupContext } from './context';

type Step = 'landing' | 'choose' | 'verify' | 'orientation' | 'done';
type Claimed = { id: string; native: Rotation['orientation']; rotation: Rotation };
const ROOMS = ['kitchen', 'hallway', 'livingRoom', 'office'] as const;

/**
 * The phone side of setting up a screen, after its setup link or code was opened (the phone now holds the claim lock):
 * name and room, then either a new account (registration linked to this screen) or an existing one (copy another
 * screen's settings or start fresh, claim, check the orientation), then "Ekraan on valmis".
 * `path` is where this flow lives, so signing in can come back to it.
 */
export function SetupFlow({ details, path, resumeAccount }: { details: SetupDetails; path: string; resumeAccount: boolean }) {
  const { t } = useI18n();
  const s = t.setupPhone;
  const { user } = useAuth();
  const navigate = useNavigate();
  const saved = readSetupContext();
  const fromHere = saved?.path === path ? saved : null;
  const [name, setName] = useState(fromHere?.name ?? details.suggestedName);
  const [room, setRoom] = useState<string | null>(fromHere?.room ?? null);
  const [named, setNamed] = useState(Boolean(fromHere && fromHere.name !== details.suggestedName));
  // A new account resumes the pairing started by its draft. Existing accounts claim the screen themselves.
  const [step, setStep] = useState<Step>(user && resumeAccount ? 'choose' : user && (fromHere?.draft || fromHere?.registeredEmail) ? 'verify' : 'landing');
  const [claimed, setClaimed] = useState<Claimed | null>(null);

  const remember = (draft: { draftId: string; draftToken: string } | null = fromHere?.draft ?? null) =>
    writeSetupContext({ path, name: name.trim() || details.suggestedName, room, draft, details });

  const startNew = useMutation({
    mutationFn: setupApi.draft,
    onSuccess: (draft) => {
      remember(draft);
      navigate('/registreeru', { state: { from: path } });
    },
  });

  if (step === 'choose' && user) {
    return (
      <Choose
        details={details}
        onClaimed={(device) => {
          setClaimed(device);
          setStep('orientation');
        }}
        name={name.trim() || details.suggestedName}
        room={room}
      />
    );
  }
  if (step === 'verify' && user) {
    return (
      <AwaitPairing
        email={user.email}
        native={details.screenSize.widthPx >= details.screenSize.heightPx ? 'landscape' : 'portrait'}
        name={name.trim() || details.suggestedName}
        room={room}
        onPaired={(device) => {
          writeSetupContext({ path, name, room, draft: null, details, registeredEmail: fromHere?.registeredEmail });
          setClaimed(device);
          setStep('orientation');
        }}
      />
    );
  }
  if (step === 'orientation' && claimed) {
    return (
      <Frame title={s.title}>
        <RotationCheck deviceId={claimed.id} native={claimed.native} current={claimed.rotation} onDone={() => setStep('done')} />
      </Frame>
    );
  }
  if (step === 'done' && claimed) return <Done deviceId={claimed.id} />;

  return (
    <Frame title={s.title} lead={screenInfo(details, t)}>
      <div className="space-y-6">
        <NameField
          value={name}
          onChange={(value) => {
            setName(value);
            setNamed(true);
          }}
        />
        <fieldset>
          <legend className="mb-2 font-medium">{s.roomLabel}</legend>
          <div className="flex flex-wrap gap-2">
            {ROOMS.map((key) => {
              const label = s.rooms[key];
              return (
                <button
                  key={key}
                  type="button"
                  className="chip h-11 px-4"
                  aria-pressed={room === label}
                  onClick={() => {
                    const next = room === label ? null : label;
                    setRoom(next);
                    // A room names the screen unless a name was typed ("Muuda ekraani · Köök" on the remote).
                    if (!named) setName(next ?? details.suggestedName);
                  }}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </fieldset>
        {user ? (
          <div className="space-y-3">
            <button
              type="button"
              className="button w-full sm:w-auto"
              onClick={() => {
                remember();
                setStep('choose');
              }}
            >
              {s.continueAs(user.displayName || user.email)}
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-3">
              <button type="button" className="button" disabled={startNew.isPending} onClick={() => startNew.mutate()}>
                {s.start}
              </button>
              <button
                type="button"
                className="button-quiet h-11"
                onClick={() => {
                  // An existing account claims the screen itself; a registration draft from before is dropped.
                  remember(null);
                  navigate('/login', { state: { from: withAccountFlag(path) } });
                }}
              >
                {s.haveAccount}
              </button>
            </div>
            <p className="text-sm text-muted">{s.startHint}</p>
            {startNew.isError && <SetupError error={startNew.error} onRetry={() => startNew.mutate()} />}
          </div>
        )}
      </div>
    </Frame>
  );
}


function screenInfo(details: SetupDetails, t: ReturnType<typeof useI18n>['t']): string {
  const size = details.screenSize;
  const inches = size.diagonalInch ? `${Math.round(size.diagonalInch * 10) / 10}″` : null;
  return [details.model, inches, `${size.widthPx}×${size.heightPx}`, t.setupPhone[details.orientation]].filter(Boolean).join(' · ');
}

function NameField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const { t } = useI18n();
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1 block font-medium">
        {t.setupPhone.nameLabel}
      </label>
      <input id={id} className="field w-full" value={value} maxLength={60} autoComplete="off" onChange={(event) => onChange(event.target.value)} />
    </div>
  );
}

/** Signed in: copy another screen's settings or start fresh, then claim this screen and name it. */
function Choose({ details, name, room, onClaimed }: { details: SetupDetails; name: string; room: string | null; onClaimed: (device: Claimed) => void }) {
  const { t } = useI18n();
  const s = t.setupPhone;
  const client = useQueryClient();
  const devices = useQuery({ queryKey: ['my-devices'], queryFn: deviceApi.list });
  const others = devices.data?.devices.filter((device) => device.paired) ?? [];
  const [copyFrom, setCopyFrom] = useState<string | null>(null);
  const claim = useMutation({
    mutationFn: async () => {
      const { device } = await setupApi.claim(copyFrom);
      if (device.name !== name || device.room !== room) await deviceApi.update(device.id, { name, room });
      return device;
    },
    onSuccess: (device) => {
      void client.invalidateQueries({ queryKey: ['my-devices'] });
      const native = details.screenSize.widthPx >= details.screenSize.heightPx ? 'landscape' : 'portrait';
      const { orientation, rotationDegrees } = device.displaySettings;
      onClaimed({ id: device.id, native, rotation: { orientation, rotationDegrees } });
    },
  });
  return (
    <Frame title={s.copyTitle}>
      <fieldset className="space-y-2">
        <legend className="sr-only">{s.copyTitle}</legend>
        {others.map((device) => (
          <Choice key={device.id} checked={copyFrom === device.id} onSelect={() => setCopyFrom(device.id)} label={s.copyFrom(device.name)} />
        ))}
        <Choice checked={copyFrom === null} onSelect={() => setCopyFrom(null)} label={s.fresh} hint={s.freshHint} />
      </fieldset>
      <button type="button" className="button mt-6" disabled={claim.isPending} onClick={() => claim.mutate()}>
        {claim.isPending ? s.claiming : s.claim}
      </button>
      {claim.isError && <SetupError error={claim.error} onRetry={() => claim.mutate()} />}
    </Frame>
  );
}

function Choice({ checked, onSelect, label, hint }: { checked: boolean; onSelect: () => void; label: string; hint?: string }) {
  const id = useId();
  return (
    <label htmlFor={id} className="flex min-h-12 cursor-pointer items-start gap-3 border border-rule p-3 has-[:checked]:border-ink">
      <input id={id} type="radio" name="copy-from" className="mt-1 size-5" checked={checked} onChange={onSelect} />
      <span>
        <span className="block">{label}</span>
        {hint && <span className="block text-sm text-muted">{hint}</span>}
      </span>
    </label>
  );
}

const NEXT_POLL_MS = 5000;

/**
 * After registering from a screen: the account's next setup action (`GET /me/setup/next`) is "verify the email" until
 * the link in the email is opened; then the backend pairs the screen with the account. The new screen is the
 * account's paired one; it gets the name and room chosen on the landing page.
 */
function AwaitPairing({ email, native, name, room, onPaired }: { email: string; native: Rotation['orientation']; name: string; room: string | null; onPaired: (device: Claimed) => void }) {
  const { t } = useI18n();
  const s = t.setupPhone;
  const next = useQuery({ queryKey: ['setup-next'], queryFn: setupApi.next, refetchInterval: NEXT_POLL_MS });
  const verified = next.data !== undefined && next.data.action !== 'verify_email';
  const devices = useQuery({ queryKey: ['my-devices'], queryFn: deviceApi.list, enabled: verified, refetchInterval: NEXT_POLL_MS });
  const device = devices.data?.devices.find((item) => item.paired);
  const finish = useMutation({
    mutationFn: async (paired: NonNullable<typeof device>) => {
      if (paired.name !== name || paired.room !== room) await deviceApi.update(paired.id, { name, room });
      return paired;
    },
    onSuccess: (paired) =>
      onPaired({ id: paired.id, native, rotation: { orientation: paired.displaySettings.orientation, rotationDegrees: paired.displaySettings.rotationDegrees } }),
  });
  const { isIdle, mutate } = finish;
  useEffect(() => {
    if (device && isIdle) mutate(device);
  }, [device, isIdle, mutate]);
  if (verified) {
    return (
      <Frame title={s.pairingWait}>
        <p role="status" className="text-muted">
          {s.pairingLead}
        </p>
      </Frame>
    );
  }
  if (!next.data) {
    return (
      <Frame title={s.title}>
        {next.isError
          ? <ErrorNote error={next.error} onRetry={() => void next.refetch()} />
          : <p role="status" className="text-muted">{t.display.loading}</p>}
      </Frame>
    );
  }
  return (
    <Frame title={s.verifyTitle} lead={s.verifyLead(email)}>
      <p className="text-muted">{s.verifyNote}</p>
      <ResendVerification email={email} />
    </Frame>
  );
}

/** "Ekraan on valmis", where to change it later, and the full settings as an app on the home screen. */
function Done({ deviceId }: { deviceId: string }) {
  const { t } = useI18n();
  const s = t.setupPhone;
  const { state, install } = useInstall();
  return (
    <Frame title={s.doneTitle} lead={s.doneLead}>
      <div className="space-y-4">
        {state === 'prompt' && (
          <div>
            <button type="button" className="button" onClick={() => void install()}>
              {s.install}
            </button>
            <p className="mt-2 text-sm text-muted">{s.installHint}</p>
          </div>
        )}
        {state === 'ios' && (
          <p>
            <span className="font-medium">{s.install}: </span>
            {s.installIos}
          </p>
        )}
        {state === 'installed' && <p className="text-muted">{s.installed}</p>}
        <Link to={`/seaded/seadmed/${deviceId}`} className="inline-block text-accent underline" onClick={clearSetupContext}>
          {s.settings}
        </Link>
      </div>
    </Frame>
  );
}

export function Frame({ title, lead, children }: { title: string; lead?: string; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-xl py-8">
      <h1 className="font-serif text-3xl font-semibold leading-tight tracking-tight md:text-4xl">{title}</h1>
      {lead && <p className="mt-2 text-lg text-muted">{lead}</p>}
      <div className="mt-8">{children}</div>
    </div>
  );
}

/** Setup errors in words: an expired or used link, another phone holding the screen, or a general failure. */
export function SetupError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const { t } = useI18n();
  const s = t.setupPhone;
  if (error instanceof ApiError && error.code === 'SETUP_EXPIRED') return <Expired />;
  if (error instanceof ApiError && error.code === 'SETUP_IN_USE') {
    return (
      <div role="alert" className="mt-6 space-y-2">
        <h2 className="font-serif text-2xl font-semibold">{s.inUseTitle}</h2>
        <p className="text-muted">{s.inUseLead}</p>
      </div>
    );
  }
  return (
    <div className="mt-6">
      <ErrorNote error={error} onRetry={onRetry} />
    </div>
  );
}

/** An expired, used or malformed setup link: the screen always shows a valid code. */
export function Expired() {
  const { t } = useI18n();
  const s = t.setupPhone;
  return (
    <div role="alert" className="mt-6 space-y-2">
      <h2 className="font-serif text-2xl font-semibold">{s.expiredTitle}</h2>
      <p className="text-muted">{s.expiredLead}</p>
      <Link to="/alusta" className="text-accent underline">
        {s.enterCode}
      </Link>
    </div>
  );
}
