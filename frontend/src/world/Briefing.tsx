import { ArrowLeft, Pause, Play, RotateCcw, SkipBack, SkipForward, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useBriefing } from '../api/queries';
import type { BriefingStep, WorldEvent } from '../api/types';
import { QueryView } from '../components/QueryView';
import { SkeletonLines } from '../components/Skeleton';
import { useI18n } from '../i18n/I18nProvider';
import { useReducedMotion } from '../lib/motion';
import type { CameraTarget } from './Globe';
import { HostedAudio, useBriefingAudio } from './HostedAudio';
import { useNarrator } from './useNarrator';
import { Link } from 'react-router-dom';

const RATES = [0.8, 1, 1.25, 1.5] as const;
/** Matches the globe's fly-in, so the first caption lands when the camera does. */
export const FLY_IN_MS = 2500;
const STEP_MS = 1600;
const PAUSE_BETWEEN_MS = 700;

function readingTime(step: BriefingStep, rate: number): number {
  return Math.min(14_000, Math.max(3_800, step.text.length * 55)) / rate;
}

type Props = {
  event: WorldEvent;
  listening: boolean;
  onListeningChange: (listening: boolean) => void;
  onCamera: (target: CameraTarget) => void;
  onClose: () => void;
};

export function Briefing({ event, listening, onListeningChange, onCamera, onClose }: Props) {
  const { t, lang, fmt } = useI18n();
  const briefing = useBriefing(event.id, lang);
  const narrator = useNarrator(lang);
  // No Estonian voice: narrate the English briefing of the same event; captions stay in Estonian.
  const narrationLanguage = narrator.voiceLanguage ?? lang;
  const fallback = useBriefing(listening && narrationLanguage !== lang ? event.id : undefined, narrationLanguage);
  const reducedMotion = useReducedMotion();
  const hosted = useBriefingAudio(event.id);
  // Browser speech in Estonian needs the server's permission (fallback.available); other languages do not.
  const browserVoiceAllowed = narrationLanguage !== 'et' || hosted.data?.fallback.available === true;

  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [finished, setFinished] = useState(false);
  const [muted, setMuted] = useState(false);
  const [rate, setRate] = useState<number>(1);

  const steps = briefing.data?.steps ?? [];
  const step = steps[index];
  const total = steps.length;

  // Camera follows the step: the first move is the long fly-in to the event.
  useEffect(() => {
    if (!step) return;
    const focus = step.focus ?? { lat: event.location.lat, lon: event.location.lon, zoom: 3.2 };
    onCamera({ ...focus, duration: index === 0 ? FLY_IN_MS : STEP_MS, key: `${event.id}:${index}` });
    // onCamera is a stable setter from the page; a new step is what moves the camera.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [event.id, index, Boolean(step)]);

  const spoken = useMemo(() => {
    if (!step) return [];
    if (narrationLanguage === lang) return step.sentences.map((sentence) => sentence.text);
    const other = fallback.data?.steps;
    const match = other?.[index]?.kind === step.kind ? other[index] : other?.find((item) => item.kind === step.kind);
    return match ? match.sentences.map((sentence) => sentence.text) : [];
  }, [step, index, narrationLanguage, lang, fallback.data]);

  // Playback: narration paces the steps when listening, otherwise reading time does.
  useEffect(() => {
    if (!step || !playing) {
      narrator.stop();
      return undefined;
    }
    let timer: ReturnType<typeof setTimeout> | undefined;
    const advance = () => {
      if (index + 1 < total) setIndex(index + 1);
      else {
        setPlaying(false);
        setFinished(true);
      }
    };
    const lead = index === 0 && !reducedMotion ? FLY_IN_MS : 0;
    const voice =
      listening && !muted && browserVoiceAllowed && narrator.supported && narrator.voiceLanguage !== null && spoken.length > 0;
    timer = setTimeout(() => {
      if (voice) narrator.speak(spoken, rate, () => (timer = setTimeout(advance, PAUSE_BETWEEN_MS)));
      else timer = setTimeout(advance, readingTime(step, rate));
    }, lead);
    return () => {
      clearTimeout(timer);
      narrator.stop();
    };
    // narrator functions are stable per voice; listing them would restart speech on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, index, total, playing, listening, muted, rate, spoken, reducedMotion, narrator.voiceLanguage, browserVoiceAllowed]);

  const goTo = (next: number) => {
    setFinished(false);
    setIndex(Math.max(0, Math.min(total - 1, next)));
  };
  const listen = () => {
    onListeningChange(true);
    setMuted(false);
    setPlaying(true);
    if (finished) {
      setFinished(false);
      setIndex(0);
    }
  };
  const restart = () => {
    setFinished(false);
    setIndex(0);
    setPlaying(true);
  };

  const activeIds = new Set(step?.articleIds ?? []);
  const outlets = uniqueOutlets(event);

  return (
    <section aria-labelledby="briefing-title" className="flex min-w-0 flex-col">
      <div className="flex items-baseline justify-between gap-3 border-b border-rule pb-2">
        <h2 id="briefing-title" className="font-serif text-lg font-semibold leading-tight">
          {t.world.briefing}
        </h2>
        <button type="button" onClick={onClose} className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
          <ArrowLeft aria-hidden="true" className="size-4" />
          {t.world.all}
        </button>
      </div>
      <h3 className="mt-3 font-serif text-2xl font-semibold leading-tight">{event.title}</h3>
      <p className="mt-1 text-sm text-muted">
        {event.location.name} · {t.world.outlets(event.outletCount)} · {t.world.importance(event.importance)} ·{' '}
        {t.world.firstReport(fmt.stamp(event.startedAt))}
      </p>
      {event.countries[0] && (
        <p className="mt-1 text-sm">
          <Link to={`/riik/${event.countries[0].iso2}`} className="text-accent underline">
            {t.world.countryPage(event.location.name)}
          </Link>
        </p>
      )}

      <QueryView query={briefing} skeleton={<SkeletonLines count={4} />}>
        {() =>
          step ? (
            <>
              <div className="mt-4 border-y border-rule py-4" aria-live="polite" aria-atomic="true">
                <p className="text-xs text-muted">
                  <span className="font-medium text-ink">{t.world.stepKinds[step.kind]}</span> ·{' '}
                  {t.world.stepOf(index + 1, total)}
                </p>
                <p key={`${event.id}-${index}`} className="slide-in mt-2 font-serif text-lg leading-snug">
                  {step.text}
                </p>
                {finished && <p className="mt-2 text-sm text-muted">{t.world.finished}</p>}
              </div>
              <StepDots total={total} index={index} onPick={goTo} />
              <Controls
                listening={listening}
                playing={playing}
                muted={muted}
                rate={rate}
                finished={finished}
                canPrevious={index > 0}
                canNext={index + 1 < total}
                onListen={listen}
                onTogglePlay={() => (finished ? restart() : setPlaying((value) => !value))}
                onPrevious={() => goTo(index - 1)}
                onNext={() => goTo(index + 1)}
                onToggleMute={() => setMuted((value) => !value)}
                onRate={setRate}
              />
              {listening && !narrator.supported && <p className="mt-2 text-xs text-muted">{t.world.noSpeech}</p>}
              {listening && narrator.supported && lang === 'et' && narrator.voiceLanguage === 'en' && (
                <p className="mt-2 text-xs text-muted">{t.world.noEstonianVoice}</p>
              )}
            </>
          ) : null
        }
      </QueryView>

      <HostedAudio audio={hosted.data} />

      <h4 className="mt-6 font-serif text-base font-semibold">{t.world.sourcesTitle}</h4>
      <ul className="mt-2 divide-y divide-rule border-y border-rule">
        {event.articles.map((article) => {
          const lit = activeIds.has(article.id);
          return (
            <li
              key={article.id}
              data-lit={lit}
              className="border-l-2 border-transparent py-2 pl-3 data-[lit=true]:border-accent"
            >
              <p className="text-xs text-muted">
                <span className={lit ? 'font-medium text-ink' : ''}>{article.sourceName}</span>
              </p>
              <a
                href={article.url}
                target="_blank"
                rel="noreferrer"
                className={`text-sm leading-snug hover:underline ${lit ? 'text-ink' : 'text-muted'}`}
              >
                {article.title}
              </a>
            </li>
          );
        })}
      </ul>

      {finished && (
        <div className="slide-in mt-4">
          <p className="text-sm font-medium">{t.world.readSource}</p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {outlets.map((article) => (
              <li key={article.source}>
                <a href={article.url} target="_blank" rel="noreferrer" className="button-quiet">
                  {article.sourceName} <span aria-hidden="true">→</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="mt-4 text-xs text-muted">{t.world.extractive}</p>
    </section>
  );
}

function uniqueOutlets(event: WorldEvent) {
  const seen = new Set<string>();
  return event.articles.filter((article) => !seen.has(article.source) && seen.add(article.source));
}

function StepDots({ total, index, onPick }: { total: number; index: number; onPick: (index: number) => void }) {
  const { t } = useI18n();
  return (
    <ol className="mt-3 flex gap-1" aria-label={t.world.stepOf(index + 1, total)}>
      {Array.from({ length: total }, (_, item) => (
        <li key={item} className="flex-1">
          <button
            type="button"
            onClick={() => onPick(item)}
            aria-label={t.world.stepOf(item + 1, total)}
            aria-current={item === index ? 'step' : undefined}
            className={`block h-1.5 w-full ${item <= index ? 'bg-ink' : 'bg-rule'} hover:bg-muted`}
          />
        </li>
      ))}
    </ol>
  );
}

type ControlsProps = {
  listening: boolean;
  playing: boolean;
  muted: boolean;
  rate: number;
  finished: boolean;
  canPrevious: boolean;
  canNext: boolean;
  onListen: () => void;
  onTogglePlay: () => void;
  onPrevious: () => void;
  onNext: () => void;
  onToggleMute: () => void;
  onRate: (rate: number) => void;
};

function Controls(props: ControlsProps) {
  const { t, fmt } = useI18n();
  const PlayIcon = props.finished ? RotateCcw : props.playing ? Pause : Play;
  const playLabel = props.finished ? t.world.restart : props.playing ? t.world.pause : t.world.resume;
  return (
    <div className="mt-4 flex flex-wrap items-center gap-2">
      {!props.listening && (
        <button type="button" className="button" onClick={props.onListen} title={t.world.listenHint}>
          <Volume2 aria-hidden="true" className="size-4" />
          {t.world.listen}
        </button>
      )}
      <button type="button" className="button-quiet" onClick={props.onPrevious} disabled={!props.canPrevious} aria-label={t.world.previous}>
        <SkipBack aria-hidden="true" className="size-4" />
      </button>
      <button type="button" className="button-quiet" onClick={props.onTogglePlay} aria-label={playLabel}>
        <PlayIcon aria-hidden="true" className="size-4" />
      </button>
      <button type="button" className="button-quiet" onClick={props.onNext} disabled={!props.canNext} aria-label={t.world.next}>
        <SkipForward aria-hidden="true" className="size-4" />
      </button>
      {props.listening && (
        <>
          <button
            type="button"
            className="button-quiet"
            onClick={props.onToggleMute}
            aria-pressed={props.muted}
            aria-label={props.muted ? t.world.unmute : t.world.mute}
          >
            {props.muted ? <VolumeX aria-hidden="true" className="size-4" /> : <Volume2 aria-hidden="true" className="size-4" />}
          </button>
          <label className="ml-auto flex items-center gap-2 text-sm text-muted">
            {t.world.speed}
            <select
              value={props.rate}
              onChange={(event) => props.onRate(Number(event.target.value))}
              className="h-8 border border-rule bg-paper px-2 text-ink"
            >
              {RATES.map((rate) => (
                <option key={rate} value={rate}>
                  {fmt.number(rate, 0, 2)}×
                </option>
              ))}
            </select>
          </label>
        </>
      )}
    </div>
  );
}
