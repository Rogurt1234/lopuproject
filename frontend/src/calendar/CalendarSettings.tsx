import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { calendarApi, type CalendarConnection, type WallPrivacy } from '../api/calendars';
import { household } from '../api/household';
import { SkeletonLines } from '../components/Skeleton';
import { useI18n } from '../i18n/I18nProvider';
import { Toggle } from '../remote/controls';
import { CalendarConnect, Details, TestedList, type CalendarDraft, type TestOutcome } from './CalendarConnect';

const LIST_KEY = ['calendar-connections'] as const;

/** The wall gets a calendar unless it is hidden there. */
const onDevices = (privacy: WallPrivacy) => privacy !== 'hidden';

/**
 * /seaded/kalender: the account's calendars. Each has its name, colour, household sharing and what the wall shows
 * (all details, title only — the default —, only "busy", or hidden); one that needs renewing offers "Ühenda uuesti".
 * A new one is added by link or Google (CalendarConnect).
 */
export function CalendarSettings({ result }: { result: 'connected' | 'cancelled' | 'failed' | null }) {
  const { t } = useI18n();
  const c = t.calendar;
  const client = useQueryClient();
  const list = useQuery({ queryKey: LIST_KEY, queryFn: calendarApi.list });
  const homes = useQuery({ queryKey: ['my-households'], queryFn: household.mine });
  const [adding, setAdding] = useState<{ replaces: CalendarConnection | null } | null>(null);
  // The test reads a saved, enabled connection, so a link being tested is saved off the wall first and hidden from the
  // list until "Salvesta" (or removed by "Loobu").
  const pending = useRef<{ id: string; url: string } | null>(null);
  const refresh = () => client.invalidateQueries({ queryKey: LIST_KEY });
  const home = homes.data?.households[0] ?? null;

  const test = async (draft: CalendarDraft): Promise<TestOutcome> => {
    if (pending.current && pending.current.url !== draft.url) {
      await calendarApi.remove(pending.current.id).catch(() => undefined);
      pending.current = null;
    }
    if (!pending.current) {
      const created = await calendarApi.create({
        source: 'ics',
        url: draft.url,
        name: draft.name.trim() || c.defaultName,
        color: draft.color,
        householdId: null,
        displayOnDevices: false,
        wallPrivacy: draft.wallPrivacy,
        enabled: true,
      });
      if (created.kind !== 'connected') throw new Error('unexpected authorization');
      pending.current = { id: created.connection.id, url: draft.url };
    }
    const outcome = await calendarApi.test(pending.current.id);
    return { available: outcome.available, items: outcome.items.map((item) => ({ id: item.id, title: item.title, from: item.from, allDay: item.allDay })) };
  };
  const save = async (draft: CalendarDraft) => {
    if (!pending.current) return;
    await calendarApi.update(pending.current.id, {
      name: draft.name.trim() || c.defaultName,
      color: draft.color,
      wallPrivacy: draft.wallPrivacy,
      displayOnDevices: onDevices(draft.wallPrivacy),
      enabled: true,
    });
    if (adding?.replaces) await calendarApi.remove(adding.replaces.id).catch(() => undefined);
    pending.current = null;
    setAdding(null);
    await refresh();
  };
  const cancel = async () => {
    if (pending.current) await calendarApi.remove(pending.current.id).catch(() => undefined);
    pending.current = null;
    setAdding(null);
    await refresh();
  };
  const google = async (draft: Omit<CalendarDraft, 'url'>) => {
    const started = await calendarApi.create({
      source: 'google',
      name: draft.name.trim() || 'Google',
      color: draft.color,
      householdId: null,
      displayOnDevices: onDevices(draft.wallPrivacy),
      wallPrivacy: draft.wallPrivacy,
      enabled: true,
    });
    if (started.kind === 'authorization') window.location.assign(started.authorizationUrl);
    else await refresh();
  };

  const googleAvailable = Boolean(list.data?.providers.find((provider) => provider.id === 'google' && provider.available && provider.creationEnabled));
  const connections = (list.data?.connections ?? []).filter((connection) => connection.id !== pending.current?.id);
  return (
    <div className="max-w-2xl space-y-8">
      {result && (
        <p role="status" className={`border-l-4 p-3 ${result === 'connected' ? 'border-cheap bg-sunken' : 'border-dear bg-sunken'}`}>
          {c.oauthResult[result]}
        </p>
      )}
      {list.isPending ? (
        <SkeletonLines count={4} />
      ) : connections.length === 0 ? (
        <p className="text-muted">{c.none}</p>
      ) : (
        <ul className="divide-y divide-rule border-y border-rule">
          {connections.map((connection) => (
            <li key={connection.id} className="py-5">
              <CalendarRow connection={connection} homeId={home?.id ?? null} homeName={home?.name ?? null} onReconnect={() => setAdding({ replaces: connection })} onChanged={refresh} />
            </li>
          ))}
        </ul>
      )}
      {adding ? (
        <section aria-labelledby="add-calendar" className="border-t border-rule pt-5">
          <h2 id="add-calendar" className="mb-4 font-serif text-2xl font-semibold">
            {adding.replaces ? c.reconnectTitle(adding.replaces.name) : c.addTitle}
          </h2>
          <CalendarConnect googleAvailable={googleAvailable} onTest={test} onSave={save} onGoogle={google} onCancel={() => void cancel()} />
        </section>
      ) : (
        <button type="button" className="button" onClick={() => setAdding({ replaces: null })}>
          {c.add}
        </button>
      )}
    </div>
  );
}

function CalendarRow({
  connection,
  homeId,
  homeName,
  onReconnect,
  onChanged,
}: {
  connection: CalendarConnection;
  homeId: string | null;
  homeName: string | null;
  onReconnect: () => void;
  onChanged: () => Promise<unknown>;
}) {
  const { t, fmt } = useI18n();
  const c = t.calendar;
  const privacy = connection.wallPrivacy ?? 'title_only';
  const [draft, setDraft] = useState({ name: connection.name, color: connection.color, wallPrivacy: privacy });
  const [tested, setTested] = useState<TestOutcome | null>(null);
  const [confirm, setConfirm] = useState(false);
  const update = useMutation({ mutationFn: (body: Parameters<typeof calendarApi.update>[1]) => calendarApi.update(connection.id, body), onSuccess: () => void onChanged() });
  const test = useMutation({
    mutationFn: () => calendarApi.test(connection.id),
    onSuccess: (outcome) => setTested({ available: outcome.available, items: outcome.items.map((item) => ({ id: item.id, title: item.title, from: item.from, allDay: item.allDay })) }),
  });
  const remove = useMutation({ mutationFn: () => calendarApi.remove(connection.id), onSuccess: () => void onChanged() });
  const source = connection.kind === 'ics' ? [connection.sourceHost, connection.sourceHint].filter(Boolean).join(' · ') : connection.kind === 'google' ? 'Google' : 'Outlook';
  return (
    <div className="space-y-4">
      <div className="flex items-baseline gap-3">
        <span aria-hidden="true" className="size-3 shrink-0 rounded-full" style={{ background: connection.color }} />
        <div className="min-w-0 flex-1">
          <h3 className="font-medium">{connection.name}</h3>
          <p className="text-sm text-muted">
            {source}
            {connection.lastSuccessAt && <> · {c.lastRead(fmt.stamp(connection.lastSuccessAt))}</>}
          </p>
        </div>
      </div>
      {(connection.needsReconnect || !connection.connected) && (
        <div role="alert" className="flex flex-wrap items-center gap-3 border-l-4 border-dear bg-sunken p-3">
          <p className="min-w-0 flex-1">{c.needsReconnect}</p>
          <button type="button" className="button" onClick={onReconnect}>
            {c.reconnect}
          </button>
        </div>
      )}
      <Details
        draft={draft}
        onChange={(next) => {
          setDraft({ name: next.name, color: next.color, wallPrivacy: next.wallPrivacy });
          if (next.color !== draft.color) update.mutate({ color: next.color });
          if (next.wallPrivacy !== draft.wallPrivacy) update.mutate({ wallPrivacy: next.wallPrivacy, displayOnDevices: onDevices(next.wallPrivacy) });
        }}
      />
      {draft.name.trim() && draft.name !== connection.name && (
        <button type="button" className="button-quiet h-11" onClick={() => update.mutate({ name: draft.name.trim() })}>
          {c.saveName}
        </button>
      )}
      <div className="space-y-1">
        <Toggle label={c.enabled} checked={connection.enabled !== false} onChange={(enabled) => update.mutate({ enabled })} />
        {homeId && homeName && (
          <Toggle label={c.share(homeName)} checked={connection.householdId === homeId} onChange={(on) => update.mutate({ householdId: on ? homeId : null })} />
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="button-quiet h-11" disabled={test.isPending} onClick={() => test.mutate()}>
          {test.isPending ? c.testing : c.test}
        </button>
        {confirm ? (
          <>
            <button type="button" className="button h-11 border-dear bg-dear" disabled={remove.isPending} onClick={() => remove.mutate()}>
              {c.removeYes}
            </button>
            <button type="button" className="button-quiet h-11" onClick={() => setConfirm(false)}>
              {t.devices.cancel}
            </button>
          </>
        ) : (
          <button type="button" className="button-quiet h-11 text-dear" onClick={() => setConfirm(true)}>
            {c.remove}
          </button>
        )}
      </div>
      {confirm && <p className="text-sm text-muted">{c.removeNote}</p>}
      {tested && <TestedList outcome={tested} />}
      {(update.isError || test.isError || remove.isError) && (
        <p role="alert" className="text-sm text-dear">
          {c.saveFailed}
        </p>
      )}
    </div>
  );
}
