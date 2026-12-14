import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { deviceApi, type DeviceCommand, type DeviceDetail } from '../api/devices';
import { useI18n } from '../i18n/I18nProvider';
import { Block, Segmented } from '../remote/controls';
import { RotationCheck } from './RotationCheck';

const POLL_MS = 1000;
/** A command the screen has not acknowledged expires after 30 seconds (contract v41). */
const GIVE_UP_MS = 35_000;

type Detail = DeviceDetail;
type CommandStatus = 'idle' | 'sending' | 'sent' | 'done' | 'no-response' | 'failed';

/** The settings that only the owner and household reach (signed in): the screen itself, the QR code, removal. */
export default function DeviceExtras({ deviceId, onUnpaired }: { deviceId: string; onUnpaired: () => void }) {
  const detail = useQuery({ queryKey: ['device-detail', deviceId], queryFn: () => deviceApi.get(deviceId) });
  if (!detail.data) return null;
  return (
    <>
      <ScreenBlock detail={detail.data} />
      <QrBlock detail={detail.data} />
      <DangerBlock deviceId={deviceId} onUnpaired={onUnpaired} />
    </>
  );
}

function useDevicePatch(deviceId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: Parameters<typeof deviceApi.update>[1]) => deviceApi.update(deviceId, body),
    onSuccess: () => void client.invalidateQueries({ queryKey: ['device-detail', deviceId] }),
  });
}

/** Sends one command and follows it: sent → done, or "Ekraan ei vasta" when the screen never answers. */
function useCommand(deviceId: string) {
  const [status, setStatus] = useState<CommandStatus>('idle');
  const [actionId, setActionId] = useState<string | null>(null);
  const [sentAt, setSentAt] = useState(0);
  const send = useMutation({
    mutationFn: ({ command, confirmationId }: { command: DeviceCommand; confirmationId?: string }) => deviceApi.command(deviceId, command, confirmationId),
  });
  const state = useQuery({
    queryKey: ['device-command', deviceId, actionId],
    queryFn: () => deviceApi.commandState(deviceId, actionId ?? ''),
    enabled: actionId !== null && status === 'sent',
    refetchInterval: POLL_MS,
    gcTime: 0,
  });
  const current = state.data?.action.status;
  if (status === 'sent' && current === 'completed') setStatus('done');
  if (status === 'sent' && (current === 'timed_out' || (Date.now() - sentAt > GIVE_UP_MS && current !== 'completed'))) setStatus('no-response');
  if (status === 'sent' && current === 'failed') setStatus('failed');
  return {
    status,
    /** Resolves with a factory-reset confirmation when the server asks for one, otherwise follows the action. */
    run: async (command: DeviceCommand, confirmationId?: string) => {
      setStatus('sending');
      try {
        const result = await send.mutateAsync({ command, confirmationId });
        if ('confirmation' in result) {
          setStatus('idle');
          return result.confirmation;
        }
        setActionId(result.action.id);
        setSentAt(Date.now());
        setStatus(result.action.status === 'completed' ? 'done' : 'sent');
      } catch {
        setStatus('failed');
      }
      return null;
    },
  };
}

function CommandStatusLine({ status, done }: { status: CommandStatus; done: string }) {
  const { t } = useI18n();
  const d = t.deviceSettings;
  if (status === 'idle') return null;
  const text = status === 'sending' || status === 'sent' ? d.sent : status === 'done' ? done : status === 'no-response' ? d.noResponse : d.failed;
  return (
    <p role="status" className={`text-sm ${status === 'no-response' || status === 'failed' ? 'text-dear' : 'text-muted'}`}>
      {text}
    </p>
  );
}

function CommandRow({ deviceId, command, label, done, hint }: { deviceId: string; command: DeviceCommand; label: string; done: string; hint?: string }) {
  const { status, run } = useCommand(deviceId);
  return (
    <div className="space-y-1">
      <button type="button" className="button-quiet h-11" disabled={status === 'sending' || status === 'sent'} onClick={() => void run(command)}>
        {label}
      </button>
      {hint && status === 'idle' && <p className="text-sm text-muted">{hint}</p>}
      <CommandStatusLine status={status} done={done} />
    </div>
  );
}

function ScreenBlock({ detail }: { detail: Detail }) {
  const { t } = useI18n();
  const d = t.deviceSettings;
  const deviceId = detail.device.id;
  const patch = useDevicePatch(deviceId);
  const [rotating, setRotating] = useState(false);
  const settings = detail.device.displaySettings;
  const native = settings.screenSize.widthPx >= settings.screenSize.heightPx ? 'landscape' : 'portrait';
  // The panel's own shape: a stored rotation of 90° or 270° turned it.
  const panel = settings.rotationDegrees % 180 === 0 ? native : native === 'portrait' ? 'landscape' : 'portrait';
  return (
    <Block title={d.screenTitle}>
      <Segmented
        label={t.devices.performance}
        value={settings.performance}
        options={(['auto', 'full', 'lite'] as const).map((value) => ({ value, label: d.performances[value] }))}
        onChange={(performance) => patch.mutate({ performance })}
      />
      <div className="space-y-2">
        <p className="text-sm font-medium">{d.orientation}</p>
        <p className="text-sm text-muted">{d.orientationNow(t.devices.orientations[settings.orientation], settings.rotationDegrees)}</p>
        {rotating ? (
          <RotationCheck
            deviceId={deviceId}
            native={panel}
            current={{ orientation: settings.orientation, rotationDegrees: settings.rotationDegrees }}
            askFirst={false}
            onDone={() => {
              setRotating(false);
              patch.reset();
            }}
          />
        ) : (
          <button type="button" className="button-quiet h-11" onClick={() => setRotating(true)}>
            {d.rotate}
          </button>
        )}
      </div>
      <CommandRow deviceId={deviceId} command="identify" label={d.identify} done={d.identified} hint={d.identifyHint} />
      <CommandRow deviceId={deviceId} command="wifi-setup" label={d.wifi} done={d.wifiDone} hint={d.wifiHint} />
      <CommandRow deviceId={deviceId} command="restart" label={d.restart} done={d.restarted} />
    </Block>
  );
}

const FIELD_KEYS = ['scenes', 'sceneOrder', 'dayBrightness', 'nightMode', 'speed', 'news', 'markets', 'transport', 'weather', 'clockStyle', 'theme'] as const;
type FieldKey = (typeof FIELD_KEYS)[number];
const isField = (value: string): value is FieldKey => (FIELD_KEYS as readonly string[]).includes(value);

function QrBlock({ detail }: { detail: Detail }) {
  const { t, fmt } = useI18n();
  const d = t.deviceSettings;
  const client = useQueryClient();
  const deviceId = detail.device.id;
  const patch = useDevicePatch(deviceId);
  const remote = detail.remote;
  const restore = useMutation({
    mutationFn: (changeId: string) => deviceApi.restore(deviceId, changeId),
    onSuccess: () => void client.invalidateQueries({ queryKey: ['device-detail', deviceId] }),
  });
  const fieldName = (field: string) => {
    const key = field.split('.')[0] ?? field;
    return isField(key) ? d.fields[key] : field;
  };
  const scans = remote.scansByDay.reduce((sum, day) => sum + day.count, 0);
  return (
    <Block title={d.qrTitle}>
      <Segmented
        label={d.whoCanChange}
        value={remote.mode}
        options={(['everyone_view', 'household_only', 'locked_24h'] as const).map((value) => ({ value, label: d.modes[value] }))}
        onChange={(accessMode) => patch.mutate({ accessMode })}
      />
      {remote.mode === 'locked_24h' && remote.lockedUntil && <p className="text-sm text-muted">{d.lockedUntil(fmt.stamp(remote.lockedUntil))}</p>}
      <Segmented
        label={d.notifyTitle}
        value={remote.notifications}
        options={(['off', 'daily', 'every_change'] as const).map((value) => ({ value, label: d.notify[value] }))}
        onChange={(qrNotifications) => patch.mutate({ qrNotifications })}
      />
      <p className="text-sm text-muted">{d.stats(scans, remote.qrChangeCount)}</p>
      <div>
        <h3 className="mb-2 text-sm font-medium">{d.history}</h3>
        {remote.history.length === 0 ? (
          <p className="text-sm text-muted">{d.historyEmpty}</p>
        ) : (
          <ul className="divide-y divide-rule border-y border-rule">
            {remote.history.map((change) => (
              <li key={change.id} className="flex min-h-12 items-center gap-3 py-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate">{change.fields.map(fieldName).join(', ') || d.fields.unknown}</p>
                  <p className="text-xs text-muted">
                    {fmt.stamp(change.changedAt)} · {d.sources[change.source]}
                  </p>
                </div>
                <button type="button" className="button-quiet h-11 shrink-0" disabled={restore.isPending} onClick={() => restore.mutate(change.id)}>
                  {d.restore}
                </button>
              </li>
            ))}
          </ul>
        )}
        {restore.isSuccess && (
          <p role="status" className="mt-2 text-sm text-muted">
            {d.restored}
          </p>
        )}
        {restore.isError && (
          <p role="alert" className="mt-2 text-sm text-dear">
            {d.failed}
          </p>
        )}
      </div>
    </Block>
  );
}

/** Unpair (one confirmation) and factory reset (two: the server issues a 30-second confirmation first). */
function DangerBlock({ deviceId, onUnpaired }: { deviceId: string; onUnpaired: () => void }) {
  const { t } = useI18n();
  const d = t.deviceSettings;
  const unpair = useCommand(deviceId);
  const reset = useCommand(deviceId);
  const [asking, setAsking] = useState<'unpair' | 'reset' | null>(null);
  const [confirmation, setConfirmation] = useState<{ id: string; expiresAt: string } | null>(null);
  const gone = unpair.status === 'done' || reset.status === 'done';
  useEffect(() => {
    if (gone) onUnpaired();
  }, [gone, onUnpaired]);
  return (
    <Block title={d.dangerTitle}>
      <div className="space-y-2">
        {asking === 'unpair' ? (
          <div className="space-y-2 border border-dear p-3">
            <p>{d.unpairConfirm}</p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="button border-dear bg-dear"
                onClick={() => {
                  setAsking(null);
                  void unpair.run('unpair');
                }}
              >
                {d.unpairYes}
              </button>
              <button type="button" className="button-quiet h-11" onClick={() => setAsking(null)}>
                {t.devices.cancel}
              </button>
            </div>
          </div>
        ) : (
          <button type="button" className="button-quiet h-11" onClick={() => setAsking('unpair')}>
            {d.unpair}
          </button>
        )}
        <CommandStatusLine status={unpair.status} done={d.unpaired} />
      </div>
      <div className="space-y-2">
        {confirmation ? (
          <div className="space-y-2 border-2 border-dear p-3">
            <p className="font-medium">{d.resetSecond}</p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="button border-dear bg-dear"
                onClick={() => {
                  const id = confirmation.id;
                  setConfirmation(null);
                  void reset.run('factory-reset', id);
                }}
              >
                {d.resetFinal}
              </button>
              <button type="button" className="button-quiet h-11" onClick={() => setConfirmation(null)}>
                {t.devices.cancel}
              </button>
            </div>
          </div>
        ) : asking === 'reset' ? (
          <div className="space-y-2 border border-dear p-3">
            <p>{d.resetFirst}</p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="button border-dear bg-dear"
                onClick={async () => {
                  setAsking(null);
                  const asked = await reset.run('factory-reset');
                  if (asked) setConfirmation(asked);
                }}
              >
                {d.resetYes}
              </button>
              <button type="button" className="button-quiet h-11" onClick={() => setAsking(null)}>
                {t.devices.cancel}
              </button>
            </div>
          </div>
        ) : (
          <button type="button" className="button-quiet h-11 text-dear" onClick={() => setAsking('reset')}>
            {d.reset}
          </button>
        )}
        <CommandStatusLine status={reset.status} done={d.resetDone} />
      </div>
    </Block>
  );
}
