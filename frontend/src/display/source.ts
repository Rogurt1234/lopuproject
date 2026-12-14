import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef } from 'react';
import { createHommikStream, postApiV1DevicesByIdNowShowing } from '@hommik/api-client';
import { hommik } from '../api/client';
import type { Agenda, DeviceEvent, DeviceEventType } from '../api/deviceTypes';
import { api } from '../api/endpoints';
import type { DeviceFeed } from '../api/types';
import type { LocalStatus } from './local/agent';

const FEED_REFRESH_MS = 5 * 60_000;
const AGENDA_REFRESH_MS = 15 * 60_000;
const EVENTS_FLUSH_MS = 10_000;
const STREAM_FRAMES = ['device.feed.updated', 'device.settings', 'device.paired', 'device.unpaired', 'device.agenda.updated'] as const;

/** What the dashboard draws from: the device's feed and agenda, and on the Pi the agent's local status. */
export type DashboardData = {
  deviceId: string;
  onDevice: boolean;
  feed: DeviceFeed | undefined;
  feedError: unknown;
  status: LocalStatus | null;
  agenda: Agenda | null;
};

/**
 * Feed and agenda of one paired display. On the Pi the agent proxies `/api/v1` with the device credential; in an
 * owner's browser the same reads go out with the account's session.
 */
export function useDeviceData(deviceId: string, onDevice: boolean, status: LocalStatus | null): DashboardData {
  const client = useQueryClient();
  const feed = useQuery({
    queryKey: ['device-feed', deviceId],
    queryFn: () => api.deviceFeed(deviceId),
    refetchInterval: FEED_REFRESH_MS,
    // The last usable feed stays on screen while a refresh is pending or fails (offline).
    placeholderData: (previous) => previous,
  });
  const agenda = useQuery({
    queryKey: ['device-agenda', deviceId],
    // On the device, its permitted calendars; in an owner's browser preview, the owner's agenda.
    queryFn: () => (onDevice ? api.deviceAgenda(deviceId) : api.myAgenda(2)),
    refetchInterval: AGENDA_REFRESH_MS,
    retry: false,
  });

  // Device-scoped stream frames (through the agent): replace the playlist, settings or agenda now.
  useEffect(() => {
    if (!onDevice) return undefined;
    const stream = createHommikStream(hommik, {
      onResync: () => client.invalidateQueries({ queryKey: ['device-feed', deviceId] }),
    });
    const refresh = (name: (typeof STREAM_FRAMES)[number]) => () => {
      if (name === 'device.agenda.updated') {
        client.removeQueries({ queryKey: ['device-agenda', deviceId] });
        void client.invalidateQueries({ queryKey: ['device-agenda', deviceId] });
        return;
      }
      if (name === 'device.unpaired' || name === 'device.paired') void client.invalidateQueries({ queryKey: ['local-status'] });
      void client.invalidateQueries({ queryKey: ['device-feed', deviceId] });
    };
    const offs = STREAM_FRAMES.map((name) => stream.subscribe(name, refresh(name)));
    return () => {
      offs.forEach((off) => off());
      stream.close();
    };
  }, [client, deviceId, onDevice]);

  return { deviceId, onDevice, feed: feed.data, feedError: feed.error, status, agenda: agenda.data ?? null };
}

export type OwnerDevice = { state: 'loading' } | { state: 'signed-out' } | { state: 'no-device' } | { state: 'ready'; deviceId: string };

/** In a browser (no agent): the signed-in owner's display, `?device=<id>` or the first paired one. */
export function useOwnerDevice(enabled: boolean, wanted: string | null): OwnerDevice {
  const me = useQuery({ queryKey: ['display-me'], queryFn: api.me, enabled, retry: false });
  const signedIn = me.isSuccess;
  const devices = useQuery({ queryKey: ['my-devices'], queryFn: api.myDevices, enabled: enabled && signedIn });
  if (me.isPending || (signedIn && devices.isPending)) return { state: 'loading' };
  if (!signedIn) return { state: 'signed-out' };
  const owned = devices.data?.devices.filter((device) => device.paired) ?? [];
  const device = owned.find((item) => item.id === wanted) ?? owned[0];
  return device ? { state: 'ready', deviceId: device.id } : { state: 'no-device' };
}

/**
 * Engagement events, batched every ten seconds. Each interaction gets one id, reused on retries, so
 * the backend never counts it twice. Only the device itself may send them (through the agent).
 */
export function useDeviceEvents(deviceId: string | null, enabled: boolean) {
  const queue = useRef<DeviceEvent[]>([]);
  useEffect(() => {
    if (!enabled || !deviceId) return undefined;
    const flush = () => {
      const batch = queue.current.slice(0, 100);
      if (batch.length === 0) return;
      api
        .deviceEvents(deviceId, batch)
        .then(() => {
          queue.current = queue.current.filter((event) => !batch.includes(event));
        })
        .catch(() => undefined);
    };
    const timer = setInterval(flush, EVENTS_FLUSH_MS);
    return () => {
      clearInterval(timer);
      flush();
    };
  }, [deviceId, enabled]);

  return useCallback(
    (type: DeviceEventType, sceneId: string, extra: { articleId?: string; durationMs?: number } = {}) => {
      if (!enabled) return;
      queue.current.push({ id: crypto.randomUUID(), type, sceneId, occurredAt: new Date().toISOString(), ...extra });
      if (queue.current.length > 500) queue.current = queue.current.slice(-500);
    },
    [enabled],
  );
}

/**
 * "Praegu ekraanil" for the phone remote: each scene that comes on screen, sent by the device itself (through the
 * agent). A failure is not retried; the next scene reports again.
 */
export function useNowShowing(deviceId: string | null, enabled: boolean) {
  return useCallback(
    (sceneId: string) => {
      if (!enabled || !deviceId) return;
      postApiV1DevicesByIdNowShowing(hommik, { params: { path: { id: deviceId } }, body: { sceneId } }).catch(() => undefined);
    },
    [deviceId, enabled],
  );
}
