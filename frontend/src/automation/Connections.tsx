import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useId, useState, type FormEvent } from 'react';
import { ApiError } from '../api/client';
import { api } from '../api/endpoints';
import { smarthome, type DiscoveredHomeDevice, type HomeAction, type HomeEntity, type HomeIntegration } from '../api/smarthome';
import { useI18n } from '../i18n/I18nProvider';

export const autoKeys = {
  integrations: ['smarthome', 'integrations'] as const,
  ha: ['smarthome', 'ha'] as const,
  haEntities: ['smarthome', 'ha', 'entities'] as const,
  shelly: (id: string) => ['smarthome', 'shelly', id] as const,
  rules: ['smarthome', 'rules'] as const,
  schedule: (id: string) => ['smarthome', 'schedule', id] as const,
  savings: ['smarthome', 'savings'] as const,
};

export function useAutoError() {
  const { t } = useI18n();
  return (error: unknown) => {
    if (!(error instanceof ApiError)) return t.state.networkError;
    const known: Partial<Record<string, string>> = t.automation.errors;
    const sentence = known[error.code];
    if (sentence) return sentence;
    if (error.status === 429) return t.state.rateLimited;
    if (error.status === 400 || error.status === 409 || error.status === 422) return error.message;
    if (error.status === 503) return t.automation.notConfigured;
    return t.state.unavailable;
  };
}

const FINAL: HomeAction['status'][] = ['succeeded', 'failed', 'expired'];

/** Follows one queued home action until it finishes (the Pi bridge has 45 s to report). */
export function useActionWatch(onDone: (action: HomeAction) => void) {
  const [action, setAction] = useState<HomeAction | null>(null);
  const poll = useQuery({
    queryKey: ['smarthome', 'action', action?.id],
    queryFn: () => smarthome.action(action?.id ?? ''),
    enabled: Boolean(action && !FINAL.includes(action.status)),
    refetchInterval: 1500,
  });
  const latest = poll.data?.action ?? action;
  useEffect(() => {
    if (latest && action && FINAL.includes(latest.status) && !FINAL.includes(action.status)) {
      setAction(latest);
      onDone(latest);
    }
  }, [latest, action, onDone]);
  return { action: latest, watch: setAction };
}

/** Home Assistant (public HTTPS or through your Pi) and Shelly plugs found by the Pi on the home network. */
export function Connections() {
  const { t } = useI18n();
  const id = useId();
  const integrations = useQuery({ queryKey: autoKeys.integrations, queryFn: smarthome.integrations });
  const ha = useQuery({ queryKey: autoKeys.ha, queryFn: smarthome.homeAssistant });
  const devices = useQuery({ queryKey: ['my-devices'], queryFn: api.myDevices });
  const shellies = integrations.data?.integrations.filter((entry) => entry.kind === 'shelly') ?? [];
  const pis = devices.data?.devices ?? [];

  return (
    <section aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className="border-b border-rule pb-2 font-serif text-2xl font-semibold">
        {t.automation.connections}
      </h2>
      <div className="grid gap-10 py-4 lg:grid-cols-2">
        <HomeAssistant
          key={ha.data?.integration?.id ?? (ha.isSuccess ? 'none' : 'loading')}
          current={ha.data?.integration ?? null}
          configured={ha.data?.reason !== 'ENCRYPTION_NOT_CONFIGURED'}
          pis={pis}
        />
        <Shelly items={shellies} pis={pis} />
      </div>
    </section>
  );
}

function Status({ integration }: { integration: HomeIntegration }) {
  const { t, fmt } = useI18n();
  return (
    <p className="text-sm">
      <span className={integration.connected ? 'text-cheap' : 'text-dear'}>
        {integration.connected ? t.automation.connected : t.automation.notConnected}
      </span>
      <span className="text-muted">
        {' · '}
        {integration.automationReady ? t.automation.ready : t.automation.notReady}
        {integration.lastSuccessAt && ` · ${t.automation.lastSeen(fmt.stamp(integration.lastSuccessAt))}`}
      </span>
      {integration.lastError && <span className="block text-xs text-dear">{integration.lastError}</span>}
    </p>
  );
}

type Pi = { id: string; name: string };

function PiSelect({
  value,
  onChange,
  pis,
  label,
}: {
  value: string;
  onChange: (value: string) => void;
  pis: Pi[];
  label: string;
}) {
  const { t } = useI18n();
  return (
    <label className="text-sm">
      <span className="mb-1 block font-medium">{label}</span>
      <select className="field" value={value} onChange={(event) => onChange(event.target.value)} required>
        <option value="">{pis.length === 0 ? t.automation.noPi : t.automation.choosePi}</option>
        {pis.map((pi) => (
          <option key={pi.id} value={pi.id}>
            {pi.name}
          </option>
        ))}
      </select>
    </label>
  );
}

function HomeAssistant({ current, configured, pis }: { current: HomeIntegration | null; configured: boolean; pis: Pi[] }) {
  const { t } = useI18n();
  const client = useQueryClient();
  const errorText = useAutoError();
  const [url, setUrl] = useState(current?.url ?? '');
  const [token, setToken] = useState('');
  const [transport, setTransport] = useState<'public' | 'agent'>(current?.transport ?? 'public');
  const [deviceId, setDeviceId] = useState(current?.deviceId ?? '');
  const refresh = () => client.invalidateQueries({ queryKey: ['smarthome'] });
  const { action, watch } = useActionWatch(() => void refresh());
  const save = useMutation({
    mutationFn: () =>
      smarthome.connectHomeAssistant({
        url: url.trim(),
        transport,
        ...(token ? { token } : {}),
        ...(transport === 'agent' ? { deviceId } : {}),
      }),
    onSuccess: (result) => {
      setToken('');
      watch(result.action);
      void refresh();
    },
  });
  const remove = useMutation({ mutationFn: smarthome.removeHomeAssistant, onSuccess: () => void refresh() });
  const bare = (value: string) => value.trim().replace(/\/+$/, '');
  const needsToken = !current || bare(current.url) !== bare(url);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate();
  };

  return (
    <div>
      <h3 className="font-serif text-xl font-semibold">Home Assistant</h3>
      {current ? (
        <Status integration={current} />
      ) : (
        <p className="text-sm text-muted">{configured ? t.automation.haLead : t.automation.notConfigured}</p>
      )}
      <form onSubmit={submit} className="mt-3 space-y-3">
        <fieldset>
          <legend className="mb-1 text-sm font-medium">{t.automation.reach}</legend>
          <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
            {(['public', 'agent'] as const).map((value) => (
              <label key={value} className="flex items-center gap-2">
                <input
                  type="radio"
                  className="accent-[rgb(var(--accent))]"
                  checked={transport === value}
                  onChange={() => setTransport(value)}
                />
                {value === 'public' ? t.automation.public : t.automation.viaPi}
              </label>
            ))}
          </div>
        </fieldset>
        {transport === 'agent' && <PiSelect value={deviceId} onChange={setDeviceId} pis={pis} label={t.automation.bridge} />}
        <label className="block text-sm">
          <span className="mb-1 block font-medium">{t.automation.haUrl}</span>
          <input
            type="url"
            inputMode="url"
            className="field"
            value={url}
            required
            onChange={(event) => setUrl(event.target.value)}
          />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block font-medium">{t.automation.token}</span>
          <input
            type="password"
            autoComplete="off"
            className="field"
            value={token}
            required={needsToken}
            placeholder={needsToken ? '' : t.automation.tokenKept}
            onChange={(event) => setToken(event.target.value)}
          />
          <span className="mt-1 block text-xs text-muted">{t.automation.tokenNote}</span>
        </label>
        <div className="flex flex-wrap gap-2">
          <button
            type="submit"
            className="button"
            disabled={save.isPending || !configured || (transport === 'agent' && !deviceId)}
          >
            {current ? t.automation.save : t.automation.connect}
          </button>
          {current && (
            <button type="button" className="button-quiet" onClick={() => remove.mutate()}>
              {t.automation.disconnect}
            </button>
          )}
        </div>
      </form>
      <ActionLine action={action} />
      {(save.error ?? remove.error) && (
        <p role="alert" className="mt-2 text-sm text-dear">
          {errorText(save.error ?? remove.error)}
        </p>
      )}
    </div>
  );
}

function ActionLine({ action }: { action: HomeAction | null }) {
  const { t } = useI18n();
  if (!action) return null;
  return (
    <p
      role="status"
      className={`mt-2 text-sm ${action.status === 'failed' || action.status === 'expired' ? 'text-dear' : 'text-muted'}`}
    >
      {t.automation.actionStatus[action.status]}
      {action.error && ` · ${action.error}`}
    </p>
  );
}

function Shelly({ items, pis }: { items: HomeIntegration[]; pis: Pi[] }) {
  const { t } = useI18n();
  const client = useQueryClient();
  const errorText = useAutoError();
  const [deviceId, setDeviceId] = useState('');
  const [url, setUrl] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [found, setFound] = useState<DiscoveredHomeDevice[] | null>(null);
  const refresh = () => client.invalidateQueries({ queryKey: ['smarthome'] });
  const discovery = useActionWatch((done) => {
    const result = done.result;
    setFound(result && result.kind === 'discovery' && 'devices' in result ? result.devices : []);
  });
  const added = useActionWatch(() => void refresh());
  const discover = useMutation({
    mutationFn: () => smarthome.discoverShelly(deviceId),
    onSuccess: (result) => discovery.watch(result.action),
  });
  const add = useMutation({
    mutationFn: () => smarthome.addShelly({ deviceId, url: url.trim(), name: name.trim(), ...(password ? { password } : {}) }),
    onSuccess: (result) => {
      setUrl('');
      setName('');
      setPassword('');
      added.watch(result.action);
      void refresh();
    },
  });
  const remove = useMutation({ mutationFn: (id: string) => smarthome.removeShelly(id), onSuccess: () => void refresh() });
  const error = discover.error ?? add.error ?? remove.error;

  return (
    <div>
      <h3 className="font-serif text-xl font-semibold">Shelly</h3>
      <p className="text-sm text-muted">{t.automation.shellyLead}</p>
      <ul className="mt-2 divide-y divide-rule">
        {items.map((item) => (
          <li key={item.id} className="flex items-baseline gap-3 py-2">
            <span className="min-w-0 flex-1">
              {item.name}
              <Status integration={item} />
            </span>
            <button
              type="button"
              className="text-sm text-muted underline-offset-2 hover:underline"
              onClick={() => remove.mutate(item.id)}
            >
              {t.automation.disconnect}
            </button>
          </li>
        ))}
      </ul>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          add.mutate();
        }}
        className="mt-3 grid gap-3 sm:grid-cols-2"
      >
        <div className="sm:col-span-2">
          <PiSelect value={deviceId} onChange={setDeviceId} pis={pis} label={t.automation.bridge} />
          <button
            type="button"
            className="button-quiet mt-2"
            disabled={!deviceId || discover.isPending}
            onClick={() => discover.mutate()}
          >
            {t.automation.discover}
          </button>
          <ActionLine action={discovery.action} />
          {found && found.length === 0 && <p className="mt-1 text-sm text-muted">{t.automation.noneFound}</p>}
          {found && found.length > 0 && (
            <ul className="mt-2 text-sm">
              {found.map((device) => (
                <li key={device.url}>
                  <button
                    type="button"
                    className="underline-offset-2 hover:underline"
                    onClick={() => {
                      setUrl(device.url);
                      setName(device.name);
                    }}
                  >
                    {device.name}
                    <span className="text-muted"> · {device.model ?? device.url}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <label className="text-sm">
          <span className="mb-1 block font-medium">{t.automation.name}</span>
          <input className="field" value={name} required maxLength={100} onChange={(event) => setName(event.target.value)} />
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium">{t.automation.address}</span>
          <input className="field" value={url} required inputMode="url" onChange={(event) => setUrl(event.target.value)} />
        </label>
        <label className="text-sm sm:col-span-2">
          <span className="mb-1 block font-medium">{t.automation.password}</span>
          <input
            type="password"
            autoComplete="off"
            className="field"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>
        <div>
          <button type="submit" className="button-quiet" disabled={add.isPending || !deviceId || !url.trim() || !name.trim()}>
            {t.automation.addShelly}
          </button>
        </div>
      </form>
      <ActionLine action={added.action} />
      {error && (
        <p role="alert" className="mt-2 text-sm text-dear">
          {errorText(error)}
        </p>
      )}
    </div>
  );
}

/** All controllable loads and sensors, from Home Assistant and every Shelly. */
export function useEntities() {
  const integrations = useQuery({ queryKey: autoKeys.integrations, queryFn: smarthome.integrations });
  const list = integrations.data?.integrations ?? [];
  const haConnected = list.some((entry) => entry.kind === 'homeassistant');
  const ha = useQuery({
    queryKey: autoKeys.haEntities,
    queryFn: smarthome.haEntities,
    enabled: haConnected,
    refetchInterval: 60_000,
  });
  const shellyIds = list.filter((entry) => entry.kind === 'shelly').map((entry) => entry.id);
  const shellyQueries = useQuery({
    queryKey: ['smarthome', 'shelly', ...shellyIds],
    queryFn: () => Promise.all(shellyIds.map((id) => smarthome.shelly(id))),
    enabled: shellyIds.length > 0,
    refetchInterval: 60_000,
  });
  const entities: HomeEntity[] = [...(ha.data?.items ?? []), ...(shellyQueries.data?.flatMap((entry) => entry.items) ?? [])];
  return { integrations: list, entities, loading: integrations.isPending };
}

/** Switches and lights with on/off; sensors with their reading. Commands are confirmed by observed state. */
export function Loads() {
  const { t, fmt } = useI18n();
  const id = useId();
  const client = useQueryClient();
  const errorText = useAutoError();
  const { integrations, entities } = useEntities();
  const { action, watch } = useActionWatch(() => void client.invalidateQueries({ queryKey: ['smarthome'] }));
  const control = useMutation({
    mutationFn: (args: { entity: HomeEntity; on: boolean }) => {
      const body = {
        requestId: crypto.randomUUID(),
        entityId: args.entity.id,
        action: args.on ? ('on' as const) : ('off' as const),
      };
      const kind = integrations.find((entry) => entry.id === args.entity.integrationId)?.kind;
      return kind === 'shelly' ? smarthome.shellySwitch(args.entity.integrationId, body) : smarthome.haControl(body);
    },
    onSuccess: (result) => watch(result.action),
  });
  if (integrations.length === 0) return null;

  const reading = (entity: HomeEntity) => {
    if (entity.temperatureC !== null) return fmt.temp(entity.temperatureC);
    if (entity.humidityPct !== null) return `${fmt.number(entity.humidityPct)} %`;
    if (entity.powerW !== null) return `${fmt.number(entity.powerW)} W`;
    return entity.unit ? `${entity.state} ${entity.unit}` : entity.state;
  };

  return (
    <section aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className="border-b border-rule pb-2 font-serif text-2xl font-semibold">
        {t.automation.loads}
      </h2>
      {entities.length === 0 && <p className="py-3 text-sm text-muted">{t.automation.noLoads}</p>}
      <ul className="divide-y divide-rule">
        {entities.map((entity) => {
          const switchable = entity.domain === 'switch' || entity.domain === 'light';
          const on = entity.state === 'on';
          return (
            <li
              key={`${entity.integrationId}:${entity.id}`}
              className={`flex items-center gap-3 py-2 ${entity.available ? '' : 'text-muted'}`}
            >
              <span className="min-w-0 flex-1">
                {entity.name}
                <span className="block text-xs text-muted">
                  {t.automation.domain[entity.domain]}
                  {!entity.available && ` · ${t.automation.unavailable}`}
                  {entity.stale && ` · ${t.automation.stale}`}
                </span>
              </span>
              {switchable ? (
                <span className="flex items-center gap-2">
                  <span className="text-sm tabular-nums">{on ? t.automation.on : t.automation.off}</span>
                  <button
                    type="button"
                    className="button-quiet"
                    disabled={!entity.available || control.isPending}
                    onClick={() => control.mutate({ entity, on: !on })}
                  >
                    {on ? t.automation.turnOff : t.automation.turnOn}
                  </button>
                </span>
              ) : (
                <span className="text-sm tabular-nums">{reading(entity)}</span>
              )}
            </li>
          );
        })}
      </ul>
      <ActionLine action={action} />
      {control.error && (
        <p role="alert" className="mt-2 text-sm text-dear">
          {errorText(control.error)}
        </p>
      )}
    </section>
  );
}
