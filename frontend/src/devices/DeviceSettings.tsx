import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { lazy, Suspense, useCallback, useEffect, useId, useState } from 'react';
import { deviceApi } from '../api/devices';
import { SkeletonLines } from '../components/Skeleton';
import { useI18n } from '../i18n/I18nProvider';
import type { ProfilePatch } from '../remote/api';
import { useCatalogs } from '../remote/catalogs';
import { Block } from '../remote/controls';
import { ProfileEditor } from '../remote/ProfileEditor';
import { accountSource } from '../stops/api';
import { useOwnerPlace } from '../stops/useOwnerPlace';
import { ApiError } from '../api/client';

const DeviceExtras = lazy(() => import('./DeviceExtras'));
/** A device that is not (or no longer) this account's. */
const isGone = (error: unknown) => error instanceof ApiError && (error.status === 404 || error.code === 'DEVICE_NOT_FOUND');
const SAVED_MS = 6000;

/**
 * /seaded/seadmed/:id: everything the QR remote offers, plus the screen itself (orientation trial, Wi-Fi, identify,
 * restart), who may change it by scanning, its change history with restore, and unpair / factory reset. For the
 * owner and household, signed in. Every profile change is a partial `PATCH /me/devices/:id`.
 */
export function DeviceSettings({ deviceId, onGone }: { deviceId: string; onGone: () => void }) {
  const { t } = useI18n();
  const d = t.deviceSettings;
  const client = useQueryClient();
  const detail = useQuery({ queryKey: ['device-detail', deviceId], queryFn: () => deviceApi.get(deviceId) });
  const place = useOwnerPlace();
  const catalogs = useCatalogs(true, detail.data?.profile.transport.favourites.map((favourite) => favourite.stopId) ?? []);
  const [saved, setSaved] = useState(0);
  const save = useMutation({
    mutationFn: (profile: ProfilePatch) => deviceApi.update(deviceId, { profile }),
    onSuccess: () => {
      setSaved(Date.now());
      void client.invalidateQueries({ queryKey: ['device-detail', deviceId] });
    },
  });
  const change = useCallback((patch: ProfilePatch) => save.mutate(patch), [save]);
  useEffect(() => {
    if (!saved) return undefined;
    const timer = setTimeout(() => setSaved(0), SAVED_MS);
    return () => clearTimeout(timer);
  }, [saved]);

  if (detail.isError && isGone(detail.error)) {
    return <p className="py-8 text-muted">{d.gone}</p>;
  }
  if (!detail.data) {
    return (
      <div className="py-8" role="status" aria-busy="true">
        <SkeletonLines count={8} />
      </div>
    );
  }
  const device = detail.data.device;
  return (
    <div className="max-w-xl pb-24">
      <NameBlock deviceId={deviceId} name={device.name} room={device.room} online={!device.offline} />
      <ProfileEditor profile={detail.data.profile} catalogs={catalogs} onChange={change} stops={{ source: accountSource, ...place }} />
      <Suspense fallback={<SkeletonLines count={4} />}>
        <DeviceExtras deviceId={deviceId} onUnpaired={onGone} />
      </Suspense>
      {(saved > 0 || save.isError) && (
        <div role="status" aria-live="polite" className="fixed inset-x-3 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-20 mx-auto max-w-xl bg-ink px-4 py-3 text-paper md:bottom-6">
          <p className="font-medium">{save.isError ? t.remote.failed : d.saved}</p>
          {!save.isError && <p className="text-sm opacity-80">{t.remote.atNextSwitch}</p>}
        </div>
      )}
    </div>
  );
}

function NameBlock({ deviceId, name, room, online }: { deviceId: string; name: string; room: string | null; online: boolean }) {
  const { t } = useI18n();
  const d = t.deviceSettings;
  const id = useId();
  const client = useQueryClient();
  const [draft, setDraft] = useState({ name, room: room ?? '' });
  const save = useMutation({
    mutationFn: () => deviceApi.update(deviceId, { name: draft.name.trim() || name, room: draft.room.trim() || null }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ['device-detail', deviceId] });
      void client.invalidateQueries({ queryKey: ['my-devices'] });
    },
  });
  const changed = draft.name !== name || draft.room !== (room ?? '');
  return (
    <Block title={name} aside={<span className={`text-sm ${online ? 'text-cheap' : 'text-muted'}`}>{online ? t.devices.online : t.devices.offline}</span>}>
      <form
        className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
        onSubmit={(event) => {
          event.preventDefault();
          save.mutate();
        }}
      >
        <div>
          <label htmlFor={`${id}-name`} className="mb-1 block text-sm font-medium">
            {t.devices.name}
          </label>
          <input id={`${id}-name`} className="field" value={draft.name} maxLength={60} onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
        </div>
        <div>
          <label htmlFor={`${id}-room`} className="mb-1 block text-sm font-medium">
            {t.devices.room}
          </label>
          <input id={`${id}-room`} className="field" value={draft.room} maxLength={60} onChange={(event) => setDraft({ ...draft, room: event.target.value })} />
        </div>
        <button type="submit" className="button" disabled={!changed || save.isPending}>
          {d.saveName}
        </button>
      </form>
    </Block>
  );
}
