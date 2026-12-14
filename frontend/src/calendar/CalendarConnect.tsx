import { Copy, Globe, Settings } from 'lucide-react';
import { useId, useState, type ReactNode } from 'react';
import type { WallPrivacy } from '../api/calendars';
import { useI18n } from '../i18n/I18nProvider';

export const CALENDAR_COLOURS = ['#0072CE', '#2E7D4F', '#B3541E', '#7A4FA0', '#A8323E', '#5C6B73'] as const;
export const WALL_PRIVACY: WallPrivacy[] = ['full', 'title_only', 'busy_only', 'hidden'];

export type CalendarDraft = { url: string; name: string; color: string; wallPrivacy: WallPrivacy };
export type TestedEvent = { id: string; title: string; from: string; allDay: boolean };
export type TestOutcome = { items: TestedEvent[]; available: boolean };

type Props = {
  googleAvailable: boolean;
  /** Reads the link without keeping it: the next five events (account: a disabled connection; registration: the draft test). */
  onTest: (draft: CalendarDraft) => Promise<TestOutcome>;
  onSave: (draft: CalendarDraft) => Promise<void>;
  onGoogle?: (draft: Omit<CalendarDraft, 'url'>) => Promise<void>;
  onCancel?: () => void;
  /** The colour choice; registration has none (the draft keeps no colour, the account picks one). */
  withColour?: boolean;
};

type Check = { kind: 'empty' | 'scheme' | 'webpage' | 'looks-right' | 'unknown' };

/** Instant check of a pasted link: the scheme, and whether it is a calendar page rather than its iCal address. */
export function checkLink(raw: string): Check {
  const value = raw.trim();
  if (!value) return { kind: 'empty' };
  if (!/^(https|webcal):\/\//i.test(value)) return { kind: 'scheme' };
  if (/calendar\.google\.com\/calendar\/(embed|u\/\d+\/r|r)\b/i.test(value) && !/\.ics(\?|$)/i.test(value)) return { kind: 'webpage' };
  if (/\.ics(\?|$)/i.test(value) || /\/ical\//i.test(value)) return { kind: 'looks-right' };
  return { kind: 'unknown' };
}

/**
 * Adding a calendar: the secret iCal link (the default: it always works) with a three-step guide, an instant check,
 * "Testi" showing the next five events before anything is saved, and how to keep the link private; or Google, when
 * the server offers it. Used by the calendar settings and by registration.
 */
export function CalendarConnect({ googleAvailable, onTest, onSave, onGoogle, onCancel, withColour = true }: Props) {
  const { t } = useI18n();
  const c = t.calendar;
  const id = useId();
  const [path, setPath] = useState<'link' | 'google'>('link');
  const [draft, setDraft] = useState<CalendarDraft>({ url: '', name: c.defaultName, color: CALENDAR_COLOURS[0], wallPrivacy: 'title_only' });
  const [tested, setTested] = useState<{ url: string; outcome: TestOutcome } | null>(null);
  const [busy, setBusy] = useState<'test' | 'save' | 'google' | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const check = checkLink(draft.url);
  const testedThis = tested && tested.url === draft.url.trim() ? tested.outcome : null;

  const run = async (kind: 'test' | 'save' | 'google', work: () => Promise<void>) => {
    setBusy(kind);
    setFailure(null);
    try {
      await work();
    } catch {
      setFailure(kind === 'test' ? c.testFailed : c.saveFailed);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-5">
      <div role="radiogroup" aria-label={c.howTitle} className="grid gap-2 sm:grid-cols-2">
        <PathTile selected={path === 'link'} onSelect={() => setPath('link')} title={c.linkTitle} note={c.linkNote} />
        {googleAvailable && <PathTile selected={path === 'google'} onSelect={() => setPath('google')} title={c.googleTitle} note={c.googleNote} />}
      </div>

      {path === 'link' && (
        <>
          <ol className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(100%,13rem),1fr))]">
            <Step number={1} icon={<Globe aria-hidden="true" className="size-6" />} text={c.step1} />
            <Step number={2} icon={<Settings aria-hidden="true" className="size-6" />} text={c.step2} />
            <Step number={3} icon={<Copy aria-hidden="true" className="size-6" />} text={c.step3} />
          </ol>
          <div>
            <label htmlFor={`${id}-url`} className="mb-1 block font-medium">
              {c.urlLabel}
            </label>
            <input
              id={`${id}-url`}
              className="field font-mono text-sm"
              value={draft.url}
              inputMode="url"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              placeholder={c.urlPlaceholder}
              aria-invalid={check.kind === 'scheme' || check.kind === 'webpage' || undefined}
              aria-describedby={`${id}-check`}
              onChange={(event) => setDraft({ ...draft, url: event.target.value })}
            />
            <p id={`${id}-check`} className={`mt-1 text-sm ${check.kind === 'scheme' || check.kind === 'webpage' ? 'text-dear' : 'text-muted'}`}>
              {check.kind === 'scheme' ? c.checkScheme : check.kind === 'webpage' ? c.checkWebpage : check.kind === 'looks-right' ? c.checkOk : c.private}
            </p>
          </div>
        </>
      )}

      <Details draft={draft} onChange={setDraft} withColour={withColour} />

      {path === 'link' ? (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="button-quiet h-11"
              disabled={busy !== null || check.kind === 'empty' || check.kind === 'scheme' || check.kind === 'webpage'}
              onClick={() => void run('test', async () => setTested({ url: draft.url.trim(), outcome: await onTest({ ...draft, url: draft.url.trim() }) }))}
            >
              {busy === 'test' ? c.testing : c.test}
            </button>
            <button
              type="button"
              className="button"
              disabled={busy !== null || !testedThis?.available}
              onClick={() => void run('save', () => onSave({ ...draft, url: draft.url.trim() }))}
            >
              {c.save}
            </button>
            {onCancel && (
              <button type="button" className="button-quiet h-11" onClick={onCancel}>
                {t.devices.cancel}
              </button>
            )}
          </div>
          {testedThis && <TestedList outcome={testedThis} />}
          <p className="text-sm text-muted">{c.privacyNote}</p>
        </div>
      ) : (
        <button type="button" className="button" disabled={busy !== null || !onGoogle} onClick={() => void run('google', async () => onGoogle?.(draft))}>
          {c.googleContinue}
        </button>
      )}
      {failure && (
        <p role="alert" className="text-sm text-dear">
          {failure}
        </p>
      )}
    </div>
  );
}

function PathTile({ selected, onSelect, title, note }: { selected: boolean; onSelect: () => void; title: string; note: string }) {
  return (
    <button type="button" role="radio" aria-checked={selected} className="min-h-16 border border-rule p-3 text-left aria-checked:border-ink aria-checked:bg-sunken" onClick={onSelect}>
      <span className="block font-medium">{title}</span>
      <span className="block text-sm text-muted">{note}</span>
    </button>
  );
}

function Step({ number, icon, text }: { number: number; icon: ReactNode; text: string }) {
  return (
    <li className="flex gap-3 border border-rule p-3">
      <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center bg-sunken text-muted">
        {icon}
      </span>
      <span className="text-sm">
        <span className="font-serif text-lg tabular-nums text-accent">{number}. </span>
        {text}
      </span>
    </li>
  );
}

/** Name, colour and what the wall shows: shared by a new calendar and each saved one. */
export function Details({ draft, onChange, withColour = true }: { draft: Omit<CalendarDraft, 'url'>; onChange: (draft: CalendarDraft) => void; withColour?: boolean }) {
  const { t } = useI18n();
  const c = t.calendar;
  const id = useId();
  const set = (patch: Partial<CalendarDraft>) => onChange({ ...(draft as CalendarDraft), ...patch });
  return (
    <div className="space-y-4">
      <div>
        <label htmlFor={`${id}-name`} className="mb-1 block font-medium">
          {c.nameLabel}
        </label>
        <input id={`${id}-name`} className="field" maxLength={80} value={draft.name} onChange={(event) => set({ name: event.target.value })} />
      </div>
      {withColour && (
        <fieldset>
          <legend className="mb-1 font-medium">{c.colour}</legend>
          <div className="flex flex-wrap gap-2">
            {CALENDAR_COLOURS.map((colour, index) => (
              <label key={colour} className="flex size-11 cursor-pointer items-center justify-center has-[:checked]:outline has-[:checked]:outline-2 has-[:checked]:outline-ink">
                <input type="radio" name={`${id}-colour`} className="sr-only" checked={draft.color === colour} onChange={() => set({ color: colour })} aria-label={c.colours[index] ?? colour} />
                <span aria-hidden="true" className="size-7 rounded-full" style={{ background: colour }} />
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <fieldset>
        <legend className="mb-1 font-medium">{c.wallTitle}</legend>
        <div className="grid grid-cols-2 border border-rule sm:grid-cols-4" role="radiogroup" aria-label={c.wallTitle}>
          {WALL_PRIVACY.map((value) => (
            <button key={value} type="button" role="radio" aria-checked={draft.wallPrivacy === value} className="min-h-11 border-b border-l border-rule px-2 text-sm aria-checked:bg-ink aria-checked:text-paper sm:border-b-0" onClick={() => set({ wallPrivacy: value })}>
              {c.wall[value]}
            </button>
          ))}
        </div>
      </fieldset>
    </div>
  );
}

export function TestedList({ outcome }: { outcome: TestOutcome }) {
  const { t, fmt } = useI18n();
  const c = t.calendar;
  if (!outcome.available) return <p role="alert" className="text-sm text-dear">{c.testUnavailable}</p>;
  return (
    <div role="status" className="border-l-4 border-cheap bg-sunken p-3">
      <p className="font-medium">{outcome.items.length > 0 ? c.testOk : c.testEmpty}</p>
      {outcome.items.length > 0 && (
        <ul className="mt-2 space-y-1 text-sm">
          {outcome.items.slice(0, 5).map((item) => (
            <li key={item.id} className="flex gap-3">
              <span className="w-28 shrink-0 tabular-nums text-muted">{item.allDay ? `${fmt.calendarDate(item.from.slice(0, 10))}` : fmt.stamp(item.from)}</span>
              <span className="min-w-0 truncate">{item.title}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
