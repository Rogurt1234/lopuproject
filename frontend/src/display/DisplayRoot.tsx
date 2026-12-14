import { useQuery } from '@tanstack/react-query';
import { lazy, Suspense, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { Language } from '../api/types';
import { I18nProvider, useI18n } from '../i18n/I18nProvider';
import { applyMotionChoice, readMotionChoice, useReducedMotion } from '../lib/motion';
import { WallPreview } from '../preview/WallPreview';
import { startClockSync } from '../clock/startSync';
import { ticker } from '../clock/ticker';
import { scheduler } from '../motion/scheduler';
import { frameMeter } from '../stage/frames';
import { CrossFade } from './CrossFade';
import { Centered, Dashboard, type WallOptions } from './Dashboard';
import { CANVAS, useDisplayLayout, type Orientation } from './layout';
import { agent, agentStatus, type LocalStatus, type SetupState } from './local/agent';
import { deviceScreen, type Screen } from './setup/decide';
import { usePhoneProgress, useSetupState } from './local/useSetup';
import { ConnectingScreen, PairScreen, PhoneScreen, ReadyScreen, ReconnectingScreen, StartingScreen, WifiScreen } from './setup/screens';
import { useDeviceData, useOwnerDevice } from './source';

const OwnerPreview = lazy(() => import('./OwnerPreview').then((module) => ({ default: module.OwnerPreview })));

const APP_VERSION = '11.0.0';
const HEARTBEAT_MS = 60_000;
const LOCAL_STATUS_MS = 30_000;
/** How long "Valmis" stays before the dashboard fades in. */
const READY_MS = 3000;
/** How long the screen waits for the agent's first setup snapshot before deciding from its status alone. */
const SETUP_WAIT_MS = 3000;

/**
 * /ekraan runs independently of the website. An owner may select a linked display with `?device=<id>`.
 */
export function DisplayRoot() {
  const params = new URLSearchParams(window.location.search);
  const lang: Language = params.get('lang') === 'en' ? 'en' : 'et';
  return (
    <I18nProvider lang={lang}>
      <DisplayApp params={params} />
    </I18nProvider>
  );
}

function DisplayApp({ params }: { params: URLSearchParams }) {
  const { t } = useI18n();
  const forced = params.get('orientation');
  const { orientation, zoom } = useDisplayLayout(forced === 'portrait' || forced === 'landscape' ? forced : null);
  const reduced = useReducedMotion();

  // A kiosk can be told to use less motion from its start URL; this tab only.
  const motionParam = params.get('motion');
  useEffect(() => {
    if (motionParam !== 'reduce') return undefined;
    const before = readMotionChoice();
    applyMotionChoice('on', false);
    return () => applyMotionChoice(before, false);
  }, [motionParam]);

  const local = useQuery({ queryKey: ['local-status'], queryFn: agentStatus, refetchInterval: LOCAL_STATUS_MS });
  const status = local.data ?? null;
  const onDevice = status !== null;
  const setup = useSetupState(onDevice);
  const waited = useElapsed(onDevice, SETUP_WAIT_MS);
  const phone = usePhoneProgress(onDevice && setup?.state === 'online_unclaimed');
  const ready = useReadyMoment(setup);
  const owner = useOwnerDevice(local.isSuccess && !onDevice, params.get('device'));

  useEffect(() => startClockSync(), []);
  // Minute re-renders wait for a quiet moment: never in the middle of a scene switch.
  useEffect(() => {
    ticker.gate = () => scheduler.whenQuiet();
    return () => {
      ticker.gate = null;
    };
  }, []);

  useEffect(() => {
    if (!onDevice) return undefined;
    // Frame times of the switches since the last beat go with it (the backend turns on lite mode when they suffer).
    const beat = () => void agent.heartbeat(APP_VERSION, true, frameMeter.take()).catch(() => undefined);
    beat();
    const timer = setInterval(beat, HEARTBEAT_MS);
    return () => clearInterval(timer);
  }, [onDevice]);

  let screen: Screen;
  if (local.isPending) screen = { kind: 'blank' };
  // Until the first snapshot (normally a few milliseconds), nothing is drawn: a paired screen that lost its network
  // must not flash its dashboard before the Wi-Fi screen.
  else if (onDevice) screen = setup || waited ? deviceScreen(status, setup, phone, ready) : { kind: 'blank' };
  else if (owner.state === 'ready') screen = { kind: 'dashboard', deviceId: owner.deviceId, reconnecting: false };
  else screen = { kind: 'message', text: owner.state === 'loading' ? 'loading' : owner.state };

  if (screen.kind === 'message' && screen.text === 'no-device') {
    return (
      <Suspense fallback={<p role="status" className="p-6 text-muted">{t.display.loading}</p>}>
        <OwnerPreview />
      </Suspense>
    );
  }

  const canvas = CANVAS[orientation];
  return (
    <div className="fixed inset-0 flex items-center justify-center overflow-hidden bg-paper text-ink">
      <h1 className="sr-only">Hommik</h1>
      <div className="relative overflow-hidden" style={{ width: canvas.width, height: canvas.height, zoom } as CSSProperties}>
        <CrossFade contentKey={screenKey(screen)} className="h-full">
          <ScreenView screen={screen} orientation={orientation} devicePerCanvas={zoom * (window.devicePixelRatio || 1)} reduced={reduced} status={status} onDevice={onDevice} options={readOptions(params)} />
        </CrossFade>
      </div>
    </div>
  );
}

/** The kiosk's start URL: performance, scene speed (Rahulik unless told otherwise) and the slow photo zoom (off). */
function readOptions(params: URLSearchParams): WallOptions {
  const speed = params.get('speed');
  return { perf: params.get('perf'), pace: speed === 'normal' || speed === 'fast' ? speed : 'calm', photoZoom: params.get('photoZoom') === '1' };
}

/** True once `ms` have passed since `enabled` became true. */
function useElapsed(enabled: boolean, ms: number): boolean {
  const [elapsed, setElapsed] = useState(false);
  useEffect(() => {
    if (!enabled) return undefined;
    const timer = setTimeout(() => setElapsed(true), ms);
    return () => clearTimeout(timer);
  }, [enabled, ms]);
  return elapsed;
}

/** True for a few seconds after this screen saw itself become claimed (not when it starts up already claimed). */
function useReadyMoment(setup: SetupState | null): boolean {
  const previous = useRef<SetupState['state'] | null>(null);
  const [until, setUntil] = useState(0);
  const state = setup?.state ?? null;
  useEffect(() => {
    const before = previous.current;
    previous.current = state;
    if (state === 'claimed' && before !== null && before !== 'claimed') setUntil(Date.now() + READY_MS);
  }, [state]);
  useEffect(() => {
    if (until === 0) return undefined;
    const timer = setTimeout(() => setUntil(0), Math.max(0, until - Date.now()));
    return () => clearTimeout(timer);
  }, [until]);
  return until > 0;
}

function screenKey(screen: Screen): string {
  if (screen.kind === 'dashboard') return `dashboard:${screen.deviceId}`;
  if (screen.kind === 'message') return `message:${screen.text}`;
  return screen.kind;
}

function ScreenView({
  screen,
  orientation,
  devicePerCanvas,
  reduced,
  status,
  onDevice,
  options,
}: {
  screen: Screen;
  orientation: Orientation;
  devicePerCanvas: number;
  reduced: boolean;
  status: LocalStatus | null;
  onDevice: boolean;
  options: WallOptions;
}): ReactNode {
  const { t } = useI18n();
  switch (screen.kind) {
    case 'blank':
      return null;
    case 'starting':
      return <StartingScreen orientation={orientation} />;
    case 'wifi':
      return <WifiScreen orientation={orientation} hotspot={screen.hotspot} error={screen.error} kept={screen.kept} />;
    case 'reconnecting':
      return <ReconnectingScreen orientation={orientation} />;
    case 'connecting':
      return <ConnectingScreen orientation={orientation} />;
    case 'pair':
      return <PairScreen orientation={orientation} claimLink={screen.claimLink} />;
    case 'phone':
      return <PhoneScreen orientation={orientation} />;
    case 'preview':
      return <WallPreview preview={screen.preview} footer={t.display.setup.phoneTitle} />;
    case 'ready':
      return <ReadyScreen orientation={orientation} />;
    case 'dashboard':
      return (
        <DeviceDashboard
          deviceId={screen.deviceId}
          onDevice={onDevice}
          status={status}
          orientation={orientation}
          devicePerCanvas={devicePerCanvas}
          reduced={reduced}
          options={options}
          reconnecting={screen.reconnecting}
        />
      );
    case 'message':
      return (
        <Centered>
          {screen.text === 'loading' ? (
            t.display.loading
          ) : screen.text === 'signed-out' ? (
            <>
              {t.display.signIn}{' '}
              <a href="/login" className="text-accent underline">
                {t.header.login}
              </a>
            </>
          ) : null}
        </Centered>
      );
  }
}

function DeviceDashboard(props: {
  deviceId: string;
  onDevice: boolean;
  status: LocalStatus | null;
  orientation: Orientation;
  devicePerCanvas: number;
  reduced: boolean;
  options: WallOptions;
  reconnecting: boolean;
}) {
  const data = useDeviceData(props.deviceId, props.onDevice, props.status);
  return (
    <Dashboard
      data={data}
      orientation={props.orientation}
      devicePerCanvas={props.devicePerCanvas}
      reduced={props.reduced}
      options={props.options}
      reconnecting={props.reconnecting}
    />
  );
}
