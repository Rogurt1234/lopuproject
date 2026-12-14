import { useEffect, useState } from 'react';
import { useI18n } from '../../i18n/I18nProvider';
import { CrossFade } from '../CrossFade';
import type { Orientation } from '../layout';
import type { SetupError, SetupState } from '../local/agent';
import { Qr } from '../Qr';
import { StepFrame } from './StepFrame';

type Hotspot = NonNullable<SetupState['hotspot']>;
type ClaimLink = NonNullable<SetupState['claimLink']>;

/** The large codes: at least half the screen's width in portrait (720 px canvas), the full visual column in landscape. */
const QR_SIZE: Record<Orientation, number> = { portrait: 440, landscape: 500 };

/** First boot, before the agent knows whether a cable or a saved network will do. */
export function StartingScreen({ orientation }: { orientation: Orientation }) {
  const { t } = useI18n();
  return <StepFrame orientation={orientation} step={null} title={t.display.setup.starting} />;
}

function ErrorLine({ error }: { error: SetupError }) {
  const { t } = useI18n();
  return (
    <p role="alert" className="border-l-4 border-dear pl-5 text-[32px] font-semibold leading-snug text-dear">
      {t.display.setup.errors[error]}
    </p>
  );
}

/**
 * Step 1/2: join the screen's own Wi-Fi by scanning its code; the phone then opens the portal by itself. After a lost
 * network the same screen comes back without a step number: the pairing is kept, only Wi-Fi is asked for again.
 */
export function WifiScreen({ orientation, hotspot, error, kept }: { orientation: Orientation; hotspot: Hotspot; error: SetupError | null; kept: boolean }) {
  const { t } = useI18n();
  const setup = t.display.setup;
  return (
    <StepFrame
      orientation={orientation}
      step={kept ? null : setup.stepOf(1, 2)}
      title={kept ? setup.wifiAgainTitle : setup.wifiTitle}
      alert={error ? <ErrorLine error={error} /> : undefined}
      visual={<Qr value={hotspot.wifiQr} size={QR_SIZE[orientation]} label={setup.wifiQrLabel(hotspot.ssid)} />}
      footer={
        <>
          <p>{setup.wifiFallback(hotspot.portalUrl.replace(/\/$/, ''))}</p>
          <p className="mt-1">{kept ? setup.wifiKept : setup.wifiCable}</p>
        </>
      }
    >
      <p>{setup.scan}</p>
      <p className="text-muted">{setup.wifiNetwork(hotspot.ssid)}</p>
    </StepFrame>
  );
}

/** The paired screen lost its network and is trying the saved one before it opens its own Wi-Fi again. */
export function ReconnectingScreen({ orientation }: { orientation: Orientation }) {
  const { t } = useI18n();
  return (
    <StepFrame orientation={orientation} step={null} title={t.display.setup.wifiLost}>
      <p className="text-muted">{t.display.setup.wifiLostLead}</p>
    </StepFrame>
  );
}

/**
 * Joining the network chosen on the phone. The agent reports the attempt as a whole; its stages (connecting, an
 * address, the internet check) are listed so the wait is explained, without claiming a stage it has not reported.
 */
export function ConnectingScreen({ orientation }: { orientation: Orientation }) {
  const { t } = useI18n();
  const setup = t.display.setup;
  return (
    <StepFrame orientation={orientation} step={null} title={setup.connecting(null)}>
      <ol className="flex flex-wrap gap-x-4 gap-y-2 text-muted">
        {setup.connectSteps.map((label, index) => (
          <li key={label} className="flex items-baseline gap-4">
            {index > 0 && <span aria-hidden="true">→</span>}
            {label}
          </li>
        ))}
      </ol>
      <p className="text-muted">{setup.connectNote}</p>
    </StepFrame>
  );
}

/** True once `at` has passed (re-rendering at that moment), so a code is never shown after its expiry. */
function useExpired(at: string | null): boolean {
  const isPast = (value: string | null) => !value || Date.parse(value) <= Date.now();
  const [state, setState] = useState({ at, expired: isPast(at) });
  if (state.at !== at) setState({ at, expired: isPast(at) });
  useEffect(() => {
    if (!at) return undefined;
    const left = Date.parse(at) - Date.now();
    if (left <= 0) return undefined;
    // Setup links live 30 minutes, far below setTimeout's limit.
    const timer = setTimeout(() => setState({ at, expired: true }), left + 50);
    return () => clearTimeout(timer);
  }, [at]);
  return state.at === at ? state.expired : isPast(at);
}

/**
 * Step 2/2: the personal setup link as a QR code and its short code. The agent refreshes the link before it expires;
 * the new code cross-fades in. An expired code is never shown: until the new one arrives the slot says so.
 */
export function PairScreen({ orientation, claimLink }: { orientation: Orientation; claimLink: ClaimLink | null }) {
  const { t } = useI18n();
  const setup = t.display.setup;
  const expired = useExpired(claimLink?.expiresAt ?? null);
  const live = claimLink && !expired ? claimLink : null;
  const size = QR_SIZE[orientation];
  const address = live ? `${new URL(live.setupUrl).host}/alusta` : null;
  return (
    <StepFrame
      orientation={orientation}
      step={setup.stepOf(2, 2)}
      title={setup.pairTitle}
      visual={
        <CrossFade contentKey={live?.setupUrl ?? 'waiting'} durationMs={600} className="shrink-0">
          {live ? (
            <Qr value={live.setupUrl} size={size} label={setup.pairQrLabel} />
          ) : (
            <div role="status" className="flex items-center justify-center border border-rule text-[30px] text-muted" style={{ width: size, height: size }}>
              {setup.pairRefreshing}
            </div>
          )}
        </CrossFade>
      }
    >
      <p>{setup.scan}</p>
      {live && address && (
        <>
          <p className="font-sans text-[88px] font-semibold leading-none tracking-[0.08em] tabular-nums" aria-label={setup.codeLabel(live.shortCode)}>
            {live.shortCode}
          </p>
          <p className="text-muted">{setup.pairOr(address)}</p>
        </>
      )}
    </StepFrame>
  );
}

/** Someone opened the setup link; their answers will appear here as they go. */
export function PhoneScreen({ orientation }: { orientation: Orientation }) {
  const { t } = useI18n();
  return (
    <StepFrame orientation={orientation} step={null} title={t.display.setup.phoneTitle}>
      <p className="text-muted">{t.display.setup.phoneLead}</p>
    </StepFrame>
  );
}

/** Claimed: a short "done" before the dashboard fades in. */
export function ReadyScreen({ orientation }: { orientation: Orientation }) {
  const { t } = useI18n();
  return (
    <StepFrame orientation={orientation} step={null} title={t.display.setup.readyTitle}>
      <p className="text-muted">{t.display.setup.readyLead}</p>
    </StepFrame>
  );
}
