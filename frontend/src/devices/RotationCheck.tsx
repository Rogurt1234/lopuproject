import { useMutation, useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { deviceApi, type Rotation, type RotationTrial } from '../api/devices';
import { useI18n } from '../i18n/I18nProvider';

const DEGREES = [0, 90, 180, 270] as const;
/** The screen applies a trial within a few seconds; after this the phone says it is not answering. */
const APPLY_WAIT_MS = 12_000;
const POLL_MS = 1000;

type Native = Rotation['orientation'];
type Phase = 'ask' | 'choose' | 'trying' | 'confirm' | 'no-response' | 'reverted';

/** 0° and 180° keep the panel's own shape; 90° and 270° turn it. */
const orientationOf = (native: Native, degrees: Rotation['rotationDegrees']): Native =>
  degrees % 180 === 0 ? native : native === 'portrait' ? 'landscape' : 'portrait';

/**
 * "Is the picture the right way up?" A wrong answer offers the four rotations; each is a trial on the screen (contract
 * v41) that the screen undoes by itself after 15 seconds unless it is confirmed here, so a screen turned the wrong way
 * never stays that way. Used after claiming a screen and in its full settings.
 */
export function RotationCheck({ deviceId, native, current, onDone, askFirst = true }: { deviceId: string; native: Native; current: Rotation; onDone: () => void; askFirst?: boolean }) {
  const { t } = useI18n();
  const r = t.setupPhone;
  const [phase, setPhase] = useState<Phase>(askFirst ? 'ask' : 'choose');
  const [trial, setTrial] = useState<RotationTrial | null>(null);
  const [startedAt, setStartedAt] = useState(0);
  const now = useSecond(phase === 'confirm' || phase === 'trying');

  const start = useMutation({
    mutationFn: (rotation: Rotation) => deviceApi.update(deviceId, { rotation }),
    onSuccess: (result) => {
      if (!result.rotationTrial) {
        // Already this way: nothing to try.
        onDone();
        return;
      }
      setTrial(result.rotationTrial);
      setStartedAt(Date.now());
      setPhase(result.rotationTrial.applied ? 'confirm' : 'trying');
    },
  });
  const watching = (phase === 'trying' || phase === 'confirm') && trial !== null;
  const detail = useQuery({ queryKey: ['device-detail', deviceId, 'rotation'], queryFn: () => deviceApi.get(deviceId), enabled: watching, refetchInterval: POLL_MS, gcTime: 0 });
  const live = detail.data?.rotationTrial ?? null;

  // Follow the trial on the server: applied (ask to keep it), gone (the screen turned back), or no answer at all.
  useEffect(() => {
    // Only readings taken after this trial started count (an earlier trial's reading may still be cached).
    if (!watching || !trial || !detail.data || detail.dataUpdatedAt < startedAt) return;
    if (!live || live.id !== trial.id) {
      setPhase('reverted');
      return;
    }
    if (phase === 'trying' && live.applied) {
      setTrial(live);
      setPhase('confirm');
    }
  }, [watching, trial, detail.data, detail.dataUpdatedAt, startedAt, live, phase]);
  useEffect(() => {
    if (phase === 'trying' && now - startedAt > APPLY_WAIT_MS) setPhase('no-response');
    if (phase === 'confirm' && trial && now > Date.parse(trial.expiresAt)) setPhase('reverted');
  }, [now, phase, startedAt, trial]);

  const confirm = useMutation({
    mutationFn: () => deviceApi.confirmRotation(deviceId, trial?.id ?? ''),
    onSuccess: onDone,
    onError: () => setPhase('reverted'),
  });

  if (phase === 'ask') {
    return (
      <section aria-labelledby="rotation-title" className="space-y-4">
        <h2 id="rotation-title" className="font-serif text-2xl font-semibold">
          {r.orientationTitle}
        </h2>
        <p className="text-muted">{r.orientationLead}</p>
        <div className="flex flex-wrap gap-3">
          <button type="button" className="button" onClick={onDone}>
            {r.yes}
          </button>
          <button type="button" className="button-quiet h-11" onClick={() => setPhase('choose')}>
            {r.no}
          </button>
        </div>
      </section>
    );
  }

  if (phase === 'trying' || phase === 'confirm') {
    const seconds = trial ? Math.max(0, Math.ceil((Date.parse(trial.expiresAt) - now) / 1000)) : 0;
    return (
      <section aria-labelledby="rotation-title" className="space-y-4" aria-live="polite">
        <h2 id="rotation-title" className="font-serif text-2xl font-semibold">
          {phase === 'trying' ? r.trialWaiting : r.trialQuestion}
        </h2>
        {phase === 'confirm' && (
          <>
            <p className="text-muted">{r.trialRevertsIn(seconds)}</p>
            <div className="flex flex-wrap gap-3">
              <button type="button" className="button" disabled={confirm.isPending} onClick={() => confirm.mutate()}>
                {r.keep}
              </button>
              <button type="button" className="button-quiet h-11" onClick={() => setPhase('choose')}>
                {r.tryAnother}
              </button>
            </div>
          </>
        )}
      </section>
    );
  }

  return (
    <section aria-labelledby="rotation-title" className="space-y-4">
      <h2 id="rotation-title" className="font-serif text-2xl font-semibold">
        {r.rotateTitle}
      </h2>
      {phase === 'no-response' && (
        <p role="alert" className="text-dear">
          {r.noResponse}
        </p>
      )}
      {phase === 'reverted' && <p role="status">{r.reverted}</p>}
      {start.isError && (
        <p role="alert" className="text-dear">
          {r.noResponse}
        </p>
      )}
      <div role="group" aria-label={r.rotateTitle} className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {DEGREES.map((degrees) => {
          const orientation = orientationOf(native, degrees);
          const selected = degrees === current.rotationDegrees;
          return (
            <button
              key={degrees}
              type="button"
              className="flex min-h-24 flex-col items-center justify-center gap-2 border border-rule p-3 text-sm hover:border-ink aria-pressed:border-ink"
              aria-pressed={selected}
              disabled={start.isPending}
              onClick={() => start.mutate({ orientation, rotationDegrees: degrees })}
            >
              <RotationIcon degrees={degrees} native={native} />
              <span>{r.rotations[degrees]}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

/** The screen's outline turned by `degrees`, with a mark on the edge that becomes the top. */
function RotationIcon({ degrees, native }: { degrees: Rotation['rotationDegrees']; native: Native }) {
  const [width, height] = native === 'portrait' ? [18, 30] : [30, 18];
  return (
    <svg aria-hidden="true" viewBox="-20 -20 40 40" className="size-10">
      <g transform={`rotate(${degrees})`}>
        <rect x={-width / 2} y={-height / 2} width={width} height={height} fill="none" stroke="currentColor" strokeWidth="2" />
        <rect x={-width / 2 + 3} y={-height / 2 + 3} width={width - 6} height="4" fill="currentColor" />
      </g>
    </svg>
  );
}

/** Date.now(), refreshed every second while `active`. */
function useSecond(active: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return undefined;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [active]);
  return now;
}
