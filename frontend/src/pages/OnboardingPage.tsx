import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api/endpoints';
import { keys } from '../api/queries';
import { isPanelId, type FinishResponse, type User } from '../api/types';
import { ErrorNote } from '../components/QueryView';
import { SkeletonLines } from '../components/Skeleton';
import { useI18n } from '../i18n/I18nProvider';
import {
  applicableSteps,
  clearGuestDraft,
  clearResumeStep,
  isScreenStep,
  readResumeStep,
  SETTINGS_PATH,
  writeResumeStep,
  type ScreenStep,
} from '../onboarding/model';
import { PreferencesEditorProvider, usePreferencesEditor } from '../onboarding/PreferencesEditor';
import { DashboardPreview } from '../onboarding/Preview';
import { PreviewProvider } from '../onboarding/PreviewProvider';
import { DisplayStep } from '../onboarding/steps/DisplayStep';
import { EnergyStep } from '../onboarding/steps/EnergyStep';
import { FeaturesStep } from '../onboarding/steps/FeaturesStep';
import { LocationStep } from '../onboarding/steps/LocationStep';
import { MapStep } from '../onboarding/steps/MapStep';
import { MarketsStep } from '../onboarding/steps/MarketsStep';
import { NewsStep } from '../onboarding/steps/NewsStep';
import { NotificationsStep } from '../onboarding/steps/NotificationsStep';
import { Summary } from '../onboarding/Summary';

type Step = ScreenStep | 'done';
const STEP_PARAM = 'samm';

export default function OnboardingPage() {
  return (
    <PreferencesEditorProvider>
      <PreviewProvider>
        <Flow />
      </PreviewProvider>
    </PreferencesEditorProvider>
  );
}

function Flow() {
  const { t } = useI18n();
  const client = useQueryClient();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const editor = usePreferencesEditor();
  const state = useQuery({ queryKey: keys.onboarding, queryFn: api.onboarding, staleTime: Infinity });
  const leaving = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const [direction, setDirection] = useState<'forward' | 'back'>('forward');
  const [finishError, setFinishError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);

  const sections = editor.sections;
  const enabledKey = sections?.features.enabled.join(',');
  const steps = useMemo<Step[]>(
    () => (enabledKey === undefined ? [] : [...applicableSteps(enabledKey.split(',').filter(isPanelId)), 'done']),
    [enabledKey],
  );
  const raw = params.get(STEP_PARAM);
  const step: Step | null = raw === 'done' || isScreenStep(raw) ? raw : null;

  // Resume: the step in the URL, else the one this browser was on, else the server's next step.
  useEffect(() => {
    if (step || !state.data || !sections) return;
    const remembered = readResumeStep();
    const server = state.data.currentStep;
    const start = [remembered, server].find((candidate) => isScreenStep(candidate) && steps.includes(candidate)) ?? steps[0];
    if (start) setParams({ [STEP_PARAM]: start }, { replace: true });
  }, [step, state.data, sections, steps, setParams]);

  // A step that stopped applying (its view was turned off) moves on to the next one that does.
  useEffect(() => {
    if (!step || !sections || steps.includes(step)) return;
    const order: Step[] = ['location', 'features', 'news', 'energy', 'markets', 'map', 'notifications', 'display', 'done'];
    const next = order.slice(order.indexOf(step)).find((candidate) => steps.includes(candidate)) ?? 'done';
    setParams({ [STEP_PARAM]: next }, { replace: true });
  }, [step, sections, steps, setParams]);

  // Each step's heading takes focus, so keyboard and screen-reader users start at the top of it.
  const ready = Boolean(sections && state.data);
  useEffect(() => {
    heading.current?.focus();
  }, [step, ready]);

  if (state.isError) {
    return (
      <div className="py-10">
        <ErrorNote error={state.error} onRetry={() => state.refetch()} />
      </div>
    );
  }
  // Finished or skipped earlier: onboarding is never shown again; settings is where to edit.
  const status = state.data?.status;
  if ((status === 'completed' || status === 'skipped') && !leaving.current) return <Navigate to={SETTINGS_PATH} replace />;
  if (editor.loadError) {
    return (
      <div className="py-10">
        <p className="mb-3">{t.onboarding.loadFailed}</p>
        <ErrorNote error={editor.loadError} onRetry={() => window.location.reload()} />
      </div>
    );
  }
  if (!sections || !state.data || !step) {
    return (
      <div className="py-10" role="status" aria-busy="true">
        <SkeletonLines count={8} />
      </div>
    );
  }

  const index = Math.max(0, steps.indexOf(step));
  const screenSteps = steps.filter((item): item is ScreenStep => item !== 'done');
  const completed = new Set(state.data.completedSteps);

  const goTo = (next: Step, how: 'forward' | 'back') => {
    setDirection(how);
    if (next !== 'done') writeResumeStep(next);
    setParams({ [STEP_PARAM]: next });
  };
  const next = async () => {
    if (step === 'done') return;
    setBusy(true);
    const saved = await editor.flush(step);
    setBusy(false);
    if (!saved) return;
    const target = steps[index + 1];
    if (target) goTo(target, 'forward');
  };
  const skip = () => {
    const target = steps[index + 1];
    if (target) goTo(target, 'forward');
  };
  const back = () => {
    const target = steps[index - 1];
    if (target) goTo(target, 'back');
  };

  /** Completing or "Lõpeta hiljem" both end the flow for good and go to the dashboard. */
  const finish = async (how: 'complete' | 'skip') => {
    setBusy(true);
    setFinishError(false);
    leaving.current = true;
    try {
      const result: FinishResponse = how === 'complete' ? await api.completeOnboarding() : await api.skipOnboarding();
      client.setQueryData(keys.onboarding, result.onboarding);
      client.setQueryData<User | null>(['me'], (user) => (user ? { ...user, onboardingStatus: result.onboarding.status } : user));
      clearResumeStep();
      clearGuestDraft();
      navigate(result.redirectTo, { replace: true });
    } catch {
      leaving.current = false;
      setFinishError(true);
      setBusy(false);
    }
  };

  const title = t.onboarding.steps[step];
  const position =
    step === 'done' ? title : t.onboarding.stepLabel(index + 1, screenSteps.length, t.onboarding.stepsShort[step]);

  return (
    <div className="grid grid-cols-1 gap-x-10 gap-y-6 py-6 lg:grid-cols-[minmax(0,55fr)_minmax(0,45fr)]">
      <div className="min-w-0">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <p className="text-sm font-medium" aria-live="polite">
            {position}
          </p>
          <button type="button" className="text-sm text-muted underline-offset-2 hover:text-ink hover:underline" onClick={() => void finish('skip')} disabled={busy}>
            {t.onboarding.finishLater}
          </button>
        </div>
        <StepIndicator
          steps={steps}
          current={index}
          reachable={(item, at) => at < index || (item !== 'done' && completed.has(item))}
          onPick={(item, at) => goTo(item, at < index ? 'back' : 'forward')}
        />

        <section key={step} aria-labelledby="step-title" className={direction === 'forward' ? 'step-forward' : 'step-back'}>
          <h1 id="step-title" ref={heading} tabIndex={-1} className="mt-6 font-serif text-3xl font-semibold leading-tight tracking-tight outline-none">
            {title}
          </h1>
          {step !== 'done' && <p className="mt-1 max-w-prose text-muted">{t.onboarding[step].lead}</p>}
          {step === 'done' && <p className="mt-1 max-w-prose text-muted">{t.onboarding.done.lead}</p>}

          <div className="mt-6">
            {step === 'location' && <LocationStep />}
            {step === 'features' && <FeaturesStep />}
            {step === 'news' && <NewsStep />}
            {step === 'energy' && <EnergyStep onLeave={skip} />}
            {step === 'markets' && <MarketsStep />}
            {step === 'map' && <MapStep />}
            {step === 'notifications' && <NotificationsStep />}
            {step === 'display' && <DisplayStep />}
            {step === 'done' && <Summary sections={sections} steps={screenSteps} onEdit={(item) => goTo(item, 'back')} />}
          </div>
        </section>

        <SaveLine />

        <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-rule pt-4">
          {index > 0 && (
            <button type="button" className="button-quiet h-10" onClick={back} disabled={busy}>
              {t.onboarding.back}
            </button>
          )}
          {step === 'done' ? (
            <button type="button" className="button" onClick={() => void finish('complete')} disabled={busy}>
              {t.onboarding.done.open}
            </button>
          ) : (
            <>
              <button type="button" className="button" onClick={() => void next()} disabled={busy}>
                {t.onboarding.next}
              </button>
              <button type="button" className="text-sm text-muted underline underline-offset-2 hover:text-ink" onClick={skip}>
                {t.onboarding.skipStep}
              </button>
            </>
          )}
          <button type="button" className="button-quiet ml-auto h-10 lg:hidden" onClick={() => setSheetOpen(true)}>
            <Eye aria-hidden="true" className="size-4" />
            {t.onboarding.showPreview}
          </button>
        </div>
        {finishError && (
          <p role="alert" className="mt-3 text-sm text-dear">
            {t.onboarding.done.failed}
          </p>
        )}
      </div>

      <aside aria-labelledby="preview-title" className="hidden lg:block">
        <div className="sticky top-4">
          <PreviewHeading id="preview-title" />
          <DashboardPreview />
        </div>
      </aside>

      <BottomSheet open={sheetOpen} onClose={() => setSheetOpen(false)} label={t.onboarding.preview}>
        <PreviewHeading />
        <DashboardPreview />
      </BottomSheet>
    </div>
  );
}

function PreviewHeading({ id }: { id?: string }) {
  const { t } = useI18n();
  return (
    <div className="mb-3">
      <h2 id={id} className="font-serif text-lg font-semibold">
        {t.onboarding.preview}
      </h2>
      <p className="text-xs text-muted">{t.onboarding.previewNote}</p>
    </div>
  );
}

function StepIndicator({
  steps,
  current,
  reachable,
  onPick,
}: {
  steps: Step[];
  current: number;
  reachable: (step: Step, index: number) => boolean;
  onPick: (step: Step, index: number) => void;
}) {
  const { t } = useI18n();
  return (
    <nav aria-label={t.onboarding.progress} className="mt-2">
      <ol className="flex gap-1">
        {steps.map((step, index) => {
          const name = t.onboarding.stepsShort[step];
          const state = index < current ? 'past' : index === current ? 'current' : 'future';
          const bar = (
            <>
              <span
                aria-hidden="true"
                className={`block h-1 ${state === 'future' ? 'bg-rule' : 'bg-ink'} ${state === 'current' ? 'opacity-100' : state === 'past' ? 'opacity-60' : ''}`}
              />
              <span aria-hidden="true" className={`mt-1 hidden truncate text-[11px] md:block ${state === 'current' ? 'font-medium text-ink' : 'text-muted'}`}>
                {name}
              </span>
            </>
          );
          return (
            <li key={step} className="min-w-0 flex-1">
              {index !== current && reachable(step, index) ? (
                <button
                  type="button"
                  className="block w-full text-left hover:[&>span]:text-ink"
                  aria-label={t.onboarding.goToStep(name)}
                  onClick={() => onPick(step, index)}
                >
                  {bar}
                </button>
              ) : (
                <span className="block" aria-current={index === current ? 'step' : undefined}>
                  <span className="sr-only">{name}</span>
                  {bar}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function SaveLine() {
  const { t } = useI18n();
  const { save, retry } = usePreferencesEditor();
  return (
    <p aria-live="polite" className="mt-4 min-h-5 text-xs text-muted">
      {save.status === 'saving' && t.onboarding.saving}
      {save.status === 'saved' && t.onboarding.saved}
      {save.status === 'error' && (
        <span className="text-dear">
          {save.message ?? t.onboarding.saveFailed}{' '}
          <button type="button" className="underline" onClick={retry}>
            {t.onboarding.retry}
          </button>
        </span>
      )}
    </p>
  );
}

/** Native <dialog>: Esc closes it, focus is trapped inside and returns to the opener. */
function BottomSheet({ open, onClose, label, children }: { open: boolean; onClose: () => void; label: string; children: ReactNode }) {
  const { t } = useI18n();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      aria-label={label}
      onClose={onClose}
      className="sheet m-0 mt-auto max-h-[85vh] w-full max-w-none overflow-y-auto border-t border-rule bg-paper p-4 text-ink backdrop:bg-ink/40 lg:hidden"
    >
      <button type="button" onClick={onClose} aria-label={t.onboarding.closePreview} className="float-right -mr-1 -mt-1 p-2 text-muted hover:text-ink">
        <X aria-hidden="true" className="size-5" />
      </button>
      {open && children}
    </dialog>
  );
}
