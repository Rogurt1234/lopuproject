import { useQuery } from '@tanstack/react-query';
import { useId, useState, type FormEvent } from 'react';
import {
  household,
  type Carrier,
  type HouseholdNote,
  type HouseholdReminder,
  type HouseholdSpace,
  type ParcelBookmark,
  type Repeat,
} from '../api/household';
import { DateField } from '../components/DateField';
import { useI18n } from '../i18n/I18nProvider';
import { homeKeys, useHomeWrite } from './common';

const TIME_ZONE = 'Europe/Tallinn';

/** Today's date in Tallinn as YYYY-MM-DD. */
function todayKey() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE }).format(new Date());
}

function Alert({ text }: { text: string | null }) {
  if (!text) return null;
  return (
    <p role="alert" className="mt-2 text-sm text-dear">
      {text}
    </p>
  );
}

/** Notes on the fridge door: pinned ones first; pinning puts a note on the wall displays' household scene. */
export function Notes({ space, householdId }: { space: HouseholdSpace; householdId: string }) {
  const { t, fmt } = useI18n();
  const id = useId();
  const keys = [homeKeys.space(householdId)];
  const [text, setText] = useState('');
  const add = useHomeWrite((value: string) => household.addNote(householdId, value), keys);
  const pin = useHomeWrite((note: HouseholdNote) => household.updateNote(householdId, note, { pinned: !note.pinned }), keys, {
    householdId,
    apply: (current, note) => ({
      ...current,
      notes: current.notes.map((entry) => (entry.id === note.id ? { ...entry, pinned: !note.pinned } : entry)),
    }),
  });
  const remove = useHomeWrite((note: HouseholdNote) => household.deleteNote(householdId, note.id), keys);
  const notes = [...space.notes].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (text.trim() && (await add.run(text.trim()))) setText('');
  };

  return (
    <section aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className="border-b border-rule pb-2 font-serif text-2xl font-semibold">
        {t.home.notes}
      </h2>
      {notes.length === 0 && <p className="py-3 text-sm text-muted">{t.home.noNotes}</p>}
      <ul className="divide-y divide-rule">
        {notes.map((note) => (
          <li key={note.id} className="py-3">
            <p className="whitespace-pre-line break-words">
              {note.pinned && <span className="mr-2 text-xs font-semibold text-accent">{t.home.pinned}</span>}
              {note.text}
            </p>
            <p className="mt-1 flex flex-wrap gap-x-4 text-xs text-muted">
              <span>{fmt.stamp(note.updatedAt)}</span>
              <button type="button" className="underline-offset-2 hover:underline" onClick={() => void pin.run(note)}>
                {note.pinned ? t.home.unpin : t.home.pin}
              </button>
              <button type="button" className="underline-offset-2 hover:underline" onClick={() => void remove.run(note)}>
                {t.home.remove}
              </button>
            </p>
          </li>
        ))}
      </ul>
      <form onSubmit={(event) => void submit(event)} className="mt-3 space-y-2 border-t border-rule pt-3">
        <label htmlFor={`${id}-text`} className="block text-sm font-medium">
          {t.home.newNote}
        </label>
        <textarea
          id={`${id}-text`}
          className="field min-h-20"
          value={text}
          maxLength={1000}
          onChange={(event) => setText(event.target.value)}
        />
        <button type="submit" className="button-quiet" disabled={add.busy || !text.trim()}>
          {t.home.add}
        </button>
      </form>
      <Alert text={add.error ?? pin.error ?? remove.error} />
    </section>
  );
}

/** Reminders that ring on the household's displays and in each member's inbox; due notices on top. */
export function Reminders({ space, householdId }: { space: HouseholdSpace; householdId: string }) {
  const { t, fmt } = useI18n();
  const id = useId();
  const keys = [homeKeys.space(householdId)];
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(todayKey);
  const [time, setTime] = useState('08:00');
  const [repeat, setRepeat] = useState<Repeat>('once');
  const add = useHomeWrite(
    () =>
      household.addReminder(householdId, title.trim(), {
        startDate: date,
        time,
        timezone: TIME_ZONE,
        repeat,
        // Weekly repeats on the start date's weekday (1 = Monday … 7 = Sunday); monthly on its day.
        weekdays: repeat === 'weekly' ? [((new Date(`${date}T12:00:00Z`).getUTCDay() + 6) % 7) + 1] : [],
        monthDay: repeat === 'monthly' ? Number(date.slice(8, 10)) : null,
      }),
    keys,
  );
  const toggle = useHomeWrite(
    (reminder: HouseholdReminder) => household.updateReminder(householdId, reminder, { enabled: !reminder.enabled }),
    keys,
    {
      householdId,
      apply: (current, reminder) => ({
        ...current,
        reminders: current.reminders.map((entry) =>
          entry.id === reminder.id ? { ...entry, enabled: !reminder.enabled } : entry,
        ),
      }),
    },
  );
  const remove = useHomeWrite((reminder: HouseholdReminder) => household.deleteReminder(householdId, reminder.id), keys);
  const read = useHomeWrite((noticeId: string) => household.readNotice(householdId, noticeId), keys);
  const due = space.notices.filter((notice) => !notice.readAt);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (title.trim() && (await add.run(undefined))) setTitle('');
  };

  return (
    <section aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className="border-b border-rule pb-2 font-serif text-2xl font-semibold">
        {t.home.reminders}
      </h2>
      {due.length > 0 && (
        <ul className="border-b border-rule py-2" aria-label={t.home.dueNow}>
          {due.map((notice) => (
            <li key={notice.id} className="flex items-baseline gap-3 border-l-2 border-accent py-1 pl-3">
              <span className="min-w-0 flex-1 font-medium">
                {notice.title}
                <span className="ml-2 text-sm font-normal text-muted tabular-nums">{fmt.stamp(notice.scheduledFor)}</span>
              </span>
              <button type="button" className="text-sm underline" onClick={() => void read.run(notice.id)}>
                {t.home.markDone}
              </button>
            </li>
          ))}
        </ul>
      )}
      {space.reminders.length === 0 && <p className="py-3 text-sm text-muted">{t.home.noReminders}</p>}
      <ul className="divide-y divide-rule">
        {space.reminders.map((reminder) => (
          <li key={reminder.id} className={`flex items-baseline gap-3 py-2 ${reminder.enabled ? '' : 'text-muted'}`}>
            <span className="min-w-0 flex-1">
              <span className="block">{reminder.title}</span>
              <span className="block text-xs text-muted tabular-nums">
                {t.home.repeat[reminder.schedule.repeat]} · {reminder.schedule.time}
                {reminder.enabled && reminder.nextAt && ` · ${t.home.next(fmt.stamp(reminder.nextAt))}`}
                {reminder.lastError && <span className="text-dear"> · {t.home.failed}</span>}
              </span>
            </span>
            <button
              type="button"
              className="text-sm underline-offset-2 hover:underline"
              aria-pressed={!reminder.enabled}
              onClick={() => void toggle.run(reminder)}
            >
              {reminder.enabled ? t.home.pause : t.home.resume}
            </button>
            <button
              type="button"
              className="text-sm text-muted hover:text-ink"
              aria-label={t.home.removeItem(reminder.title)}
              onClick={() => void remove.run(reminder)}
            >
              ×
            </button>
          </li>
        ))}
      </ul>
      <form onSubmit={(event) => void submit(event)} className="mt-3 grid gap-2 border-t border-rule pt-3 sm:grid-cols-2">
        <label className="text-sm sm:col-span-2">
          <span className="mb-1 block font-medium">{t.home.newReminder}</span>
          <input
            className="field"
            value={title}
            maxLength={100}
            placeholder={t.home.reminderPlaceholder}
            onChange={(event) => setTitle(event.target.value)}
          />
        </label>
        <DateField label={t.home.startDate} value={date} min={todayKey()} onChange={setDate} />
        <label className="text-sm">
          <span className="mb-1 block font-medium">{t.home.time}</span>
          <input
            type="time"
            className="field tabular-nums"
            value={time}
            required
            onChange={(event) => setTime(event.target.value)}
          />
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium">{t.home.repeatLabel}</span>
          <select className="field" value={repeat} onChange={(event) => setRepeat(event.target.value as Repeat)}>
            {(['once', 'daily', 'weekly', 'monthly'] as const).map((value) => (
              <option key={value} value={value}>
                {t.home.repeat[value]}
              </option>
            ))}
          </select>
        </label>
        <div className="flex items-end">
          <button type="submit" className="button" disabled={add.busy || !title.trim() || !time}>
            {t.home.add}
          </button>
        </div>
      </form>
      <Alert text={add.error ?? toggle.error ?? remove.error ?? read.error} />
    </section>
  );
}

/**
 * Parcel bookmarks. Carriers offer no verified free status API, so these are honest links to the
 * carrier's own tracking page; nothing here pretends to know where a parcel is.
 */
export function Parcels({ householdId }: { householdId: string }) {
  const { t } = useI18n();
  const id = useId();
  const keys = [homeKeys.parcels, homeKeys.space(householdId)];
  const parcels = useQuery({ queryKey: homeKeys.parcels, queryFn: household.parcels });
  const carriers = useQuery({ queryKey: homeKeys.carriers, queryFn: household.carriers, staleTime: 24 * 3_600_000 });
  const [carrier, setCarrier] = useState<Carrier>('omniva');
  const [label, setLabel] = useState('');
  const [code, setCode] = useState('');
  const [share, setShare] = useState(true);
  const add = useHomeWrite(
    () => household.addParcel({ carrier, label: label.trim(), trackingCode: code.trim(), ...(share ? { householdId } : {}) }),
    keys,
  );
  const remove = useHomeWrite((parcel: ParcelBookmark) => household.deleteParcel(parcel.id), keys);
  const valid = label.trim().length > 0 && /^[A-Za-z0-9-]{6,64}$/.test(code.trim());

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (valid && (await add.run(undefined))) {
      setLabel('');
      setCode('');
    }
  };

  const items = parcels.data?.items ?? [];
  const carrierName = (value: Carrier) => carriers.data?.carriers.find((entry) => entry.id === value)?.name ?? value;

  return (
    <section aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className="border-b border-rule pb-2 font-serif text-2xl font-semibold">
        {t.home.parcels}
      </h2>
      <p className="mt-2 text-xs text-muted">{t.home.parcelsNote}</p>
      {parcels.isSuccess && items.length === 0 && <p className="py-3 text-sm text-muted">{t.home.noParcels}</p>}
      <ul className="divide-y divide-rule">
        {items.map((parcel) => (
          <li key={parcel.id} className="flex items-baseline gap-3 py-2">
            <span className="min-w-0 flex-1">
              <a href={parcel.trackingUrl} target="_blank" rel="noreferrer" className="hover:underline">
                {parcel.label}
              </a>
              <span className="block text-xs text-muted">
                {carrierName(parcel.carrier)} · <span className="font-mono">{parcel.trackingCode}</span>
                {parcel.householdId && ` · ${t.home.shared}`}
              </span>
            </span>
            <button
              type="button"
              className="text-sm text-muted hover:text-ink"
              aria-label={t.home.removeItem(parcel.label)}
              onClick={() => void remove.run(parcel)}
            >
              ×
            </button>
          </li>
        ))}
      </ul>
      <form onSubmit={(event) => void submit(event)} className="mt-3 grid gap-2 border-t border-rule pt-3 sm:grid-cols-2">
        <label className="text-sm">
          <span className="mb-1 block font-medium">{t.home.carrier}</span>
          <select className="field" value={carrier} onChange={(event) => setCarrier(event.target.value as Carrier)}>
            {(['omniva', 'dpd', 'smartposti'] as const).map((value) => (
              <option key={value} value={value}>
                {carrierName(value)}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium">{t.home.parcelLabel}</span>
          <input className="field" value={label} maxLength={100} onChange={(event) => setLabel(event.target.value)} />
        </label>
        <label className="text-sm sm:col-span-2">
          <span className="mb-1 block font-medium">{t.home.trackingCode}</span>
          <input
            className="field font-mono"
            value={code}
            maxLength={64}
            autoCapitalize="characters"
            spellCheck={false}
            aria-describedby={`${id}-code-hint`}
            onChange={(event) => setCode(event.target.value)}
          />
          <span id={`${id}-code-hint`} className="mt-1 block text-xs text-muted">
            {t.home.trackingHint}
          </span>
        </label>
        <label className="flex items-center gap-2 text-sm sm:col-span-2">
          <input
            type="checkbox"
            className="size-4 accent-[rgb(var(--accent))]"
            checked={share}
            onChange={(event) => setShare(event.target.checked)}
          />
          {t.home.shareParcel}
        </label>
        <div>
          <button type="submit" className="button-quiet" disabled={add.busy || !valid}>
            {t.home.add}
          </button>
        </div>
      </form>
      <Alert text={add.error ?? remove.error} />
    </section>
  );
}
