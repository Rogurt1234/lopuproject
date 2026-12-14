import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Lock } from 'lucide-react';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ApiError } from '../api/client';
import { useI18n } from '../i18n/I18nProvider';
import { accountSource, remoteSource } from '../stops/api';
import { remoteApi, type DisplayProfile, type ProfilePatch, type RemoteState } from './api';
import { useCatalogs } from './catalogs';
import { Block } from './controls';
import { ProfileEditor } from './ProfileEditor';

const DeviceExtras = lazy(() => import('../devices/DeviceExtras'));
const TOAST_MS = 8000;

type Toast = { kind: 'changed' | 'undone' | 'failed' | 'conflict'; at: number };

/** Deep enough for the profile: nested objects merge one level down, lists are replaced. */
function merge(profile: DisplayProfile, patch: ProfilePatch): DisplayProfile {
  const next: Record<string, unknown> = { ...profile };
  for (const [key, value] of Object.entries(patch)) {
    const before = next[key];
    next[key] =
      value && typeof value === 'object' && !Array.isArray(value) && before && typeof before === 'object' && !Array.isArray(before)
        ? { ...(before as object), ...(value as object) }
        : value;
  }
  return next as DisplayProfile;
}

export default function RemotePanel({ state, token }: { state: RemoteState; token: string }) {
  const { t } = useI18n();
  const r = t.remote;
  const client = useQueryClient();
  const [profile, setProfile] = useState(state.profile);
  const [toast, setToast] = useState<Toast | null>(null);
  const confirmed = useRef(state.profile);
  const queue = useRef(Promise.resolve());
  const full = state.rights === 'full';

  // A newer profile from the server (another phone, the owner) replaces this one when no change of ours is pending.
  const pending = useRef(0);
  useEffect(() => {
    confirmed.current = state.profile;
    if (pending.current === 0) setProfile(state.profile);
  }, [state.profile]);

  const change = useCallback(
    (patch: ProfilePatch) => {
      setProfile((current) => merge(current, patch));
      pending.current += 1;
      // One change at a time, in order, so a fast second tap never races the first.
      queue.current = queue.current.then(async () => {
        try {
          const result = await remoteApi.change(state.deviceId, patch);
          confirmed.current = result.profile;
          setToast({ kind: 'changed', at: Date.now() });
        } catch (error) {
          const conflict = error instanceof ApiError && error.code === 'REMOTE_CHANGE_CONFLICT';
          setToast({ kind: conflict ? 'conflict' : 'failed', at: Date.now() });
          if (error instanceof ApiError && (error.status === 401 || error.status === 403)) void client.invalidateQueries({ queryKey: ['remote-state'] });
        } finally {
          pending.current -= 1;
          if (pending.current === 0) {
            setProfile(confirmed.current);
            void client.invalidateQueries({ queryKey: ['remote-state', state.deviceId] });
          }
        }
      });
    },
    [client, state.deviceId],
  );

  const undo = useMutation({
    mutationFn: () => remoteApi.undo(state.deviceId),
    onSuccess: (result) => {
      confirmed.current = result.profile;
      setProfile(result.profile);
      setToast({ kind: 'undone', at: Date.now() });
    },
    onError: () => setToast({ kind: 'failed', at: Date.now() }),
  });

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  const catalogs = useCatalogs(full, profile.transport.favourites.map((favourite) => favourite.stopId));
  // A scan without an account searches stops only, centred on the chosen ones, with no home or walking rings.
  const stops = useMemo(() => ({ source: full ? accountSource : remoteSource(state.deviceId), start: null, home: null }), [full, state.deviceId]);

  return (
    <>
      <header className="py-5">
        <h1 className="font-serif text-3xl font-semibold leading-tight tracking-tight">{r.title(state.name)}</h1>
        {!full && <ValidFor expiresAt={state.expiresAt} />}
      </header>
      {state.attention.length > 0 && (
        <ul className="mb-4 space-y-2">
          {state.attention.map((item) => (
            <li key={item.id} role="alert" className="border-l-4 border-dear bg-sunken px-3 py-2">
              {item.fixPath && full ? (
                <a href={item.fixPath} className="underline">
                  {item.title}
                </a>
              ) : (
                item.title
              )}
            </li>
          ))}
        </ul>
      )}
      <NowShowing items={state.nowShowing} />
      <ProfileEditor profile={profile} catalogs={catalogs} onChange={change} stops={stops} />
      {full ? (
        <>
          <Suspense fallback={null}>
            <DeviceExtras deviceId={state.deviceId} onUnpaired={() => window.location.assign('/seaded/seadmed')} />
          </Suspense>
          <Block title={r.fullTitle}>
            <a href={`/seaded/seadmed/${state.deviceId}`} className="button">
              {r.fullSettings}
            </a>
          </Block>
        </>
      ) : (
        <Block title={r.lockedTitle} aside={<Lock aria-hidden="true" className="size-5 text-muted" />}>
          <p>{r.lockedLead}</p>
          <a href={`/login?next=${encodeURIComponent(`/r/${token}`)}`} className="button">
            {r.signIn}
          </a>
        </Block>
      )}
      {toast && <ToastBar toast={toast} onUndo={() => undo.mutate()} undoing={undo.isPending} />}
    </>
  );
}

/** "Link kehtib veel 24 min": the scan-only session ends after 30 idle minutes. */
function ValidFor({ expiresAt }: { expiresAt: string }) {
  const { t } = useI18n();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);
  const minutes = Math.max(0, Math.ceil((Date.parse(expiresAt) - now) / 60_000));
  return <p className="mt-1 text-sm text-muted">{t.remote.validFor(minutes)}</p>;
}

/** The last five scenes the wall showed; a tap opens the full story, timetable or prices on the phone. */
function NowShowing({ items }: { items: RemoteState['nowShowing'] }) {
  const { t, fmt } = useI18n();
  const r = t.remote;
  if (items.length === 0) return null;
  return (
    <Block title={r.nowTitle}>
      <ul className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2">
        {items.slice(0, 5).map((item) => (
          <li key={`${item.sceneId}-${item.shownAt}`} className="w-60 shrink-0 snap-start border border-rule p-3">
            <p className="text-xs text-muted">{fmt.time(item.shownAt)}</p>
            <p className="mt-1 line-clamp-3 font-serif text-lg font-semibold leading-snug">{item.title}</p>
            {item.phoneUrl && (
              <a href={item.phoneUrl} className="mt-2 inline-flex min-h-11 items-center text-accent underline">
                {r.readOnPhone}
              </a>
            )}
          </li>
        ))}
      </ul>
    </Block>
  );
}

function ToastBar({ toast, onUndo, undoing }: { toast: Toast; onUndo: () => void; undoing: boolean }) {
  const { t } = useI18n();
  const r = t.remote;
  return (
    <div role="status" aria-live="polite" className="fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-20 mx-auto flex max-w-xl items-center gap-3 bg-ink px-4 py-3 text-paper">
      <div className="min-w-0 flex-1">
        <p className="font-medium">{toast.kind === 'changed' ? r.changed : toast.kind === 'undone' ? r.undone : toast.kind === 'conflict' ? r.conflict : r.failed}</p>
        {(toast.kind === 'changed' || toast.kind === 'undone') && <p className="text-sm opacity-80">{r.atNextSwitch}</p>}
      </div>
      {toast.kind === 'changed' && (
        <button type="button" className="min-h-11 shrink-0 px-2 font-medium underline" disabled={undoing} onClick={onUndo}>
          {r.undo}
        </button>
      )}
    </div>
  );
}

