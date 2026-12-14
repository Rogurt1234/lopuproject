import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { RotateCw } from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type Dispatch, type MutableRefObject, type ReactNode, type SetStateAction } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ApiError } from '../api/client';
import { setupApi } from '../api/devices';
import { useAuth } from '../auth/AuthProvider';
import { SkeletonLines } from '../components/Skeleton';
import { useI18n } from '../i18n/I18nProvider';
import { useReducedMotion } from '../lib/motion';
import { duration, easing, distance } from '../motion/tokens';
import { WallPreview, type DraftPreview, type PreviewOptions } from '../preview/WallPreview';
import { readSetupContext, writeSetupContext } from '../setup/context';
import { draftApi, type Draft, type DraftStep, type StepBody } from './api';
import { AccountStep, Finished } from './AccountStep';
import { DEFAULT_NETWORK, energySettings } from './catalog';
import {
  clearRegistration,
  DRAFT_STEP,
  fresh,
  panelsFor,
  previewModules,
  readRegistration,
  stepsFor,
  writeRegistration,
  withAnswer,
  type Registration,
  type StepContext,
  type StepKey,
} from './state';
import { BusesStep, CalendarStep, EnergyStep, LocationStep, LookStep, ModulesStep, NewsStep } from './steps';

/**
 * Interactive registration (`/registreeru`): the wall is built first, one question at a time, beside a live preview
 * of it with real data; the account comes last. Started from a screen's setup link, the draft is linked to that screen
 * (the real wall changes along) and the flow ends as the setup does: email check, pairing, orientation.
 */
export default function RegisterPage() {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const from = (location.state as { from?: string } | null)?.from ?? null;
  const [start] = useState(() => begin(from));
  const [reg, setReg] = useState<Registration | null>(start.reg);
  const [failed, setFailed] = useState<'expired' | 'error' | null>(null);
  const creating = useRef(false);
  // Set while the account is being created: the new session must not send this page to the dashboard.
  const registering = useRef(false);

  useEffect(() => {
    if (reg) writeRegistration(reg);
  }, [reg]);

  useEffect(() => {
    if (reg || creating.current || user) return;
    creating.current = true;
    const create = start.origin === 'device' ? setupApi.draft() : draftApi.create();
    create
      .then((draft) => {
        const setup = readSetupContext();
        if (start.origin === 'device' && setup) writeSetupContext({ ...setup, draft });
        setReg(fresh(draft, start.origin, start.origin === 'device' ? (setup?.path ?? null) : null));
      })
      .catch((error: unknown) => setFailed(error instanceof ApiError && error.code === 'SETUP_EXPIRED' ? 'expired' : 'error'));
  }, [reg, start, user]);

  const onExpired = useCallback(() => setFailed('expired'), []);
  const onRegistered = useCallback(
    (email: string) => {
      setReg((before) => (before ? { ...before, account: { email } } : before));
      // The setup code may already have been used by automatic pairing.
      if (start.origin === 'device') {
        const setup = readSetupContext();
        if (setup) writeSetupContext({ ...setup, registeredEmail: email });
        clearRegistration();
        navigate(setup?.path ?? '/', { replace: true });
      }
    },
    [navigate, start.origin],
  );

  if (reg?.account && reg.origin === 'web') return <Finished email={reg.account.email} />;
  if (user && !registering.current) return <Navigate to="/" replace />;
  if (failed) return <StartFailed kind={failed} />;
  if (!reg) {
    return (
      <div className="py-10" role="status" aria-busy="true">
        <SkeletonLines count={6} />
      </div>
    );
  }
  return <Wizard reg={reg} setReg={setReg} onExpired={onExpired} registering={registering} onRegistered={onRegistered} />;
}

/**
 * Where this registration comes from: a screen's setup (its draft is in the setup context, or one is created for it)
 * or the website; an unfinished registration of the same kind resumes. One whose account exists is not resumed: the
 * new account is signed in, and a signed-in visitor goes to the dashboard.
 */
function begin(from: string | null): { origin: Registration['origin']; reg: Registration | null } {
  const saved = readRegistration();
  const resumable = saved && !saved.account ? saved : null;
  const setup = readSetupContext();
  const fromSetup = setup !== null && (from === setup.path || (setup.draft !== null && resumable?.draft.draftId === setup.draft.draftId));
  if (fromSetup) {
    if (setup.draft && resumable?.draft.draftId === setup.draft.draftId) return { origin: 'device', reg: resumable };
    return { origin: 'device', reg: setup.draft ? fresh(setup.draft, 'device', setup.path) : null };
  }
  return { origin: 'web', reg: resumable?.origin === 'web' ? resumable : null };
}

function StartFailed({ kind }: { kind: 'expired' | 'error' }) {
  const { t } = useI18n();
  return (
    <div className="mx-auto max-w-xl py-10" role="alert">
      <h1 className="font-serif text-3xl font-semibold">{kind === 'expired' ? t.setupPhone.expiredTitle : t.register.startFailed}</h1>
      <p className="mt-2 text-muted">{kind === 'expired' ? t.setupPhone.expiredLead : t.register.startFailedLead}</p>
      {kind === 'expired' ? (
        <Link to="/alusta" className="button mt-6">
          {t.setupPhone.enterCode}
        </Link>
      ) : (
        <button type="button" className="button mt-6" onClick={() => window.location.reload()}>
          {t.onboarding.retry}
        </button>
      )}
    </div>
  );
}

type SaveState = { pending: number; failed: { retry: () => void } | null };

type WizardProps = {
  reg: Registration;
  setReg: Dispatch<SetStateAction<Registration | null>>;
  onExpired: () => void;
  registering: MutableRefObject<boolean>;
  onRegistered: (email: string) => void;
};

function Wizard({ reg, setReg, onExpired, registering, onRegistered }: WizardProps) {
  const { t, lang } = useI18n();
  const r = t.register;
  const client = useQueryClient();
  const current = useRef(reg);
  current.current = reg;
  const [saving, setSaving] = useState<SaveState>({ pending: 0, failed: null });
  const [night, setNight] = useState(false);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const direction = useRef<1 | -1>(1);

  const update = useCallback<StepContext['update']>(
    (patch) => setReg((before) => (before ? { ...before, ...(typeof patch === 'function' ? patch(before) : patch) } : before)),
    [setReg],
  );

  /** A draft that expired (24 h) is replaced on the website: the saved answers go to a new draft. */
  const replace = useCallback(async () => {
    const before = current.current;
    if (before.origin === 'device') {
      onExpired();
      throw new Error('expired');
    }
    const draft = await draftApi.create();
    let revision = 0;
    for (const [step, body] of replayBodies(before, lang)) revision = (await draftApi.step(draft, step, body)).revision;
    update((latest) => ({
      draft,
      revision,
      started: [],
      // A tested calendar link is not kept in the browser: it is asked again.
      answers: withAnswer(latest.answers, 'calendar', null),
      calendarName: null,
    }));
    return draft;
  }, [lang, onExpired, update]);

  const save = useCallback<StepContext['save']>(
    (step, body) => {
      const attempt = async (draft: Draft) => {
        const result = await draftApi.step(draft, step, body);
        update((latest) => ({ revision: Math.max(latest.revision, result.revision) }));
      };
      const run = async () => {
        try {
          await attempt(current.current.draft);
        } catch (error) {
          if (!(error instanceof ApiError && error.code === 'DRAFT_NOT_FOUND')) throw error;
          await attempt(await replace());
        }
      };
      setSaving((state) => ({ pending: state.pending + 1, failed: null }));
      const task = queue.current.then(run, run);
      queue.current = task.catch(() => undefined);
      return task.then(
        () => setSaving((state) => ({ ...state, pending: state.pending - 1 })),
        (error: unknown) => {
          setSaving((state) => ({ pending: state.pending - 1, failed: { retry: () => void save(step, body) } }));
          throw error;
        },
      );
    },
    [replace, update],
  );

  /** The funnel's "started": in the same queue (so it never overtakes an answer), but a failure is not shown. */
  const track = useCallback((step: DraftStep) => {
    const run = () => draftApi.step(current.current.draft, step, { action: 'started' });
    queue.current = queue.current.then(run, run).catch(() => undefined);
  }, []);

  const saveDisplay = useCallback<StepContext['saveDisplay']>(
    (patch = {}) => {
      const next = { ...current.current, ...patch };
      return save('display', displayBody(next, lang));
    },
    [lang, save],
  );

  const preview = useQuery({
    queryKey: ['draft-preview', reg.draft.draftId, reg.layout, reg.revision],
    queryFn: ({ signal }) => draftApi.preview(reg.draft, reg.layout, signal),
    placeholderData: keepPreviousData,
    // Departures and prices move on by themselves.
    refetchInterval: 60_000,
    retry: (count, error) => !(error instanceof ApiError && error.status === 404) && count < 2,
  });
  const refreshPreview = useCallback(() => void client.invalidateQueries({ queryKey: ['draft-preview', reg.draft.draftId] }), [client, reg.draft.draftId]);

  const steps = stepsFor(reg.modules);
  const index = Math.max(0, steps.indexOf(reg.step));
  const step = steps[index] ?? 'location';
  const draftStep = DRAFT_STEP[step];

  // The funnel counts a step once when it is first shown.
  useEffect(() => {
    if (!draftStep || reg.answers[step] || reg.started.includes(step)) return;
    update((latest) => ({ started: [...latest.started, step] }));
    track(draftStep);
  }, [draftStep, reg.answers, reg.started, step, track, update]);

  const go = (to: number) => {
    const target = steps[to];
    if (!target) return;
    direction.current = to > index ? 1 : -1;
    setNight(false);
    update({ step: target });
  };
  const skip = () => {
    if (draftStep) save(draftStep, { action: 'skipped' }).catch(() => undefined);
    update((latest) => ({ answers: withAnswer(latest.answers, step, 'skipped'), ...cleared(step) }));
    go(index + 1);
  };

  const context: StepContext = { reg, update, save, saveDisplay, preview: preview.data, refreshPreview };
  const options: PreviewOptions = {
    modules: previewModules(reg),
    clockStyle: reg.clockStyle,
    theme: reg.theme,
    night,
    onReorder:
      step === 'modules'
        ? (from, to) => {
            const modules = move(reg.modules, from, to);
            update({ modules });
            saveDisplay({ modules }).catch(() => undefined);
          }
        : undefined,
  };
  const canContinue = ready(step, reg);

  return (
    <div className="grid gap-6 py-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-12 lg:py-10">
      <div className="order-2 min-w-0 lg:order-1">
        <Progress step={step} />
        <StepTransition stepKey={step} direction={direction.current}>
          {step === 'location' && <LocationStep {...context} />}
          {step === 'modules' && <ModulesStep {...context} />}
          {step === 'buses' && <BusesStep {...context} />}
          {step === 'calendar' && <CalendarStep {...context} />}
          {step === 'energy' && <EnergyStep {...context} />}
          {step === 'news' && <NewsStep {...context} />}
          {step === 'look' && <LookStep {...context} night={night} onNight={setNight} />}
          {step === 'account' && <AccountStep reg={reg} registering={registering} renew={replace} onRegistered={onRegistered} />}
        </StepTransition>
        {/* Always in reach: the bar stays at the bottom of the window while a long question scrolls. */}
        <nav
          aria-label={r.navigation}
          className="sticky bottom-0 z-10 -mx-4 mt-8 flex flex-wrap items-center gap-3 border-t border-rule bg-paper px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0"
        >
          {index > 0 && (
            <button type="button" className="button-quiet h-11" onClick={() => go(index - 1)}>
              {t.onboarding.back}
            </button>
          )}
          <SaveStatus state={saving} />
          {step !== 'account' && (
            <div className="ml-auto flex flex-wrap gap-3">
              <button type="button" className="button-quiet h-11" onClick={skip}>
                {t.onboarding.skipStep}
              </button>
              <button type="button" className="button" disabled={!canContinue} onClick={() => go(index + 1)}>
                {t.onboarding.next}
              </button>
            </div>
          )}
        </nav>
      </div>
      <div className="order-1 min-w-0 lg:order-2">
        <PreviewPane reg={reg} preview={preview.data} failed={preview.isError && !preview.data} options={options} onRotate={() => update({ layout: reg.layout === 'portrait' ? 'landscape' : 'portrait' })} />
      </div>
    </div>
  );
}

/** Whether "Edasi" makes sense yet; "Jäta vahele" is always there. */
function ready(step: StepKey, reg: Registration): boolean {
  if (step === 'location') return reg.cityId !== null;
  if (step === 'modules') return reg.modules.length > 0;
  if (step === 'buses') return reg.favourites.length > 0;
  if (step === 'calendar') return reg.answers.calendar === 'done';
  return true;
}

/** A skipped step clears its answers on the server; the same happens here. */
function cleared(step: StepKey): Partial<Registration> {
  if (step === 'location') return { cityId: null };
  if (step === 'buses') return { favourites: [] };
  if (step === 'calendar') return { calendarName: null };
  if (step === 'energy') return { network: null, consumption: null };
  if (step === 'news') return { categories: [], regionBalance: 50 };
  return {};
}

const move = <T,>(list: T[], from: number, to: number): T[] => {
  const next = [...list];
  const [item] = next.splice(from, 1);
  if (item !== undefined) next.splice(to, 0, item);
  return next;
};

export const displayBody = (reg: Pick<Registration, 'theme' | 'modules' | 'answers'>, language: 'et' | 'en'): StepBody => ({
  action: 'completed',
  data: { theme: reg.theme, language, ...(reg.answers.modules === 'done' ? { panels: panelsFor(reg.modules) } : {}) },
});

/** The answers a new draft needs to show the same wall (a calendar is tested again; news waits for the account). */
function replayBodies(reg: Registration, language: 'et' | 'en'): [DraftStep, StepBody][] {
  const bodies: [DraftStep, StepBody][] = [];
  if (reg.cityId) bodies.push(['location', { action: 'completed', data: { cityId: reg.cityId } }]);
  if (reg.answers.modules === 'done' || reg.theme !== 'system') bodies.push(['display', displayBody(reg, language)]);
  if (reg.favourites.length > 0) bodies.push(['transport', { action: 'completed', data: { favourites: reg.favourites } }]);
  if (reg.answers.energy === 'done') bodies.push(['energy', { action: 'completed', data: energySettings(reg.network ?? DEFAULT_NETWORK, reg.consumption) }]);
  return bodies;
}

/**
 * Four stages that never change in number: the place, the views (with one question per chosen module inside it),
 * the look and the account. Choosing modules adds questions to the second stage, not steps to the count.
 */
const STAGES = ['location', 'modules', 'look', 'account'] as const satisfies readonly StepKey[];
const stageOf = (step: StepKey): number => (step === 'location' ? 0 : step === 'look' ? 2 : step === 'account' ? 3 : 1);

function Progress({ step }: { step: StepKey }) {
  const { t } = useI18n();
  const names = t.register.stepNames;
  const stage = stageOf(step);
  const name = stage === 1 && step !== 'modules' ? `${names.modules} · ${names[step]}` : names[STAGES[stage] ?? step];
  return (
    <div className="mb-6">
      <p className="text-sm text-muted">{t.onboarding.stepLabel(stage + 1, STAGES.length, name)}</p>
      <div
        role="progressbar"
        aria-label={t.register.progress}
        aria-valuemin={1}
        aria-valuemax={STAGES.length}
        aria-valuenow={stage + 1}
        aria-valuetext={t.onboarding.stepLabel(stage + 1, STAGES.length, name)}
        className="mt-2 grid grid-cols-4 gap-1"
      >
        {STAGES.map((key, index) => (
          <span key={key} className={`h-1 rounded-full transition-colors duration-base ${index <= stage ? 'bg-ink' : 'bg-rule'}`} />
        ))}
      </div>
    </div>
  );
}

/** Each question slides in from the side it comes from (280 ms); with reduced motion it simply appears. */
function StepTransition({ stepKey, direction, children }: { stepKey: string; direction: 1 | -1; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  // Only a change of step animates, including on StrictMode's second effect pass.
  const shownKey = useRef<string | null>(null);
  useLayoutEffect(() => {
    const before = shownKey.current;
    shownKey.current = stepKey;
    if (before === stepKey) return undefined;
    const element = box.current;
    if (!element) return undefined;
    // Every question starts at the top of the page, and its heading takes focus: it is announced and Tab starts there.
    window.scrollTo({ top: 0, behavior: 'instant' });
    element.querySelector('h1')?.focus({ preventScroll: true });
    if (before === null || reduced || typeof element.animate !== 'function') return undefined;
    const animation = element.animate(
      [
        { opacity: 0, transform: `translateX(${direction * distance.max}px)` },
        { opacity: 1, transform: 'none' },
      ],
      { duration: duration.base, easing: easing.standard },
    );
    return () => animation.cancel();
  }, [stepKey, direction, reduced]);
  return (
    <div ref={box} key={stepKey}>
      {children}
    </div>
  );
}

function SaveStatus({ state }: { state: SaveState }) {
  const { t } = useI18n();
  if (state.failed) {
    return (
      <p role="alert" className="flex items-center gap-2 text-sm text-dear">
        {t.onboarding.saveFailed}
        <button type="button" className="underline" onClick={state.failed.retry}>
          {t.onboarding.retry}
        </button>
      </p>
    );
  }
  return (
    <p role="status" className="text-sm text-muted">
      {state.pending > 0 ? t.onboarding.saving : ''}
    </p>
  );
}

const CANVAS = { portrait: { width: 720, height: 1280 }, landscape: { width: 1280, height: 720 } } as const;
const BEZEL = 6;

/**
 * The live preview: the wall these answers make, from the draft's real data, scaled into the space beside the
 * questions (above them on a phone). Portrait first; the button turns it. From a screen's setup the phone shows a
 * smaller mirror and points at the screen itself.
 */
function PreviewPane({
  reg,
  preview,
  failed,
  options,
  onRotate,
}: {
  reg: Registration;
  preview: DraftPreview | undefined;
  failed: boolean;
  options: PreviewOptions;
  onRotate: () => void;
}) {
  const { t } = useI18n();
  const r = t.register;
  const mirror = reg.origin === 'device';
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const element = box.current;
    if (!element) return undefined;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setSize({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const canvas = CANVAS[reg.layout];
  const scale = size.width > BEZEL * 2 ? Math.min((size.width - BEZEL * 2) / canvas.width, (size.height - BEZEL * 2) / canvas.height) : 0;
  const shown = preview ? { ...preview, layout: reg.layout } : null;
  // Portrait fills a height; landscape takes the width and only the height it needs.
  const space = mirror
    ? reg.layout === 'portrait'
      ? 'h-40 sm:h-56 lg:h-[min(70vh,44rem)]'
      : 'aspect-[1292/732] max-h-40 sm:max-h-56 lg:max-h-[min(70vh,44rem)]'
    : reg.layout === 'portrait'
      ? 'h-[42vh] min-h-56 lg:h-[min(78vh,50rem)]'
      : 'aspect-[1292/732] max-h-[42vh] lg:max-h-[min(78vh,50rem)]';

  return (
    <section aria-label={r.previewTitle} className="lg:sticky lg:top-6">
      <div className="mb-2 flex items-center justify-between gap-3">
        <p className="text-sm text-muted">{mirror ? r.lookAtScreen : r.previewNote}</p>
        <button type="button" className="button-quiet h-9 shrink-0" onClick={onRotate}>
          <RotateCw aria-hidden="true" className="size-4" />
          {reg.layout === 'portrait' ? r.showLandscape : r.showPortrait}
        </button>
      </div>
      <div ref={box} className={space}>
        {scale > 0 && (
          // The screen's bezel is black in both themes; the hairline shows its edge on a dark page.
          <div
            className="mx-auto border-black bg-black ring-1 ring-rule"
            style={{ borderWidth: BEZEL, width: canvas.width * scale + BEZEL * 2, height: canvas.height * scale + BEZEL * 2 }}
          >
            <div className="overflow-hidden" style={{ width: canvas.width * scale, height: canvas.height * scale }}>
              {shown ? (
                <div style={{ width: canvas.width, height: canvas.height, transform: `scale(${scale})`, transformOrigin: 'top left' }}>
                  <WallPreview preview={shown} options={options} />
                </div>
              ) : (
                <div className="flex h-full items-center justify-center bg-paper p-4 text-center text-sm text-muted" role={failed ? 'alert' : 'status'}>
                  {failed ? t.onboarding.previewUnavailable : r.previewLoading}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
