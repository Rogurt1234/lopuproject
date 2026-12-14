import type { components } from './setup.generated';
import type { FrameMetrics } from '../../stage/frames';

/**
 * The Raspberry Pi agent, on the same origin as /ekraan. It answers /local/* itself and proxies /api/v1 with the
 * device credential, which the browser never sees. Off the device these calls fail and the display treats the agent
 * as absent.
 *
 * The setup routes (`/local/setup/*`) are typed from the agent's own OpenAPI (`device/openapi.setup.json`, generated
 * into setup.generated.ts by `npm run generate:local`). The other local routes are not in any OpenAPI yet (backend
 * request 19); their few types below follow device/agent/server.mjs.
 */
async function local<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const response = await fetch(path, {
    method: init.method ?? 'GET',
    credentials: 'same-origin',
    headers: init.body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  if (!response.ok || !response.headers.get('content-type')?.includes('json')) throw new Error(`agent ${response.status}`);
  return (await response.json()) as T;
}

export type SetupState = components['schemas']['SetupState'];
export type SetupError = NonNullable<SetupState['error']>;

/** The agent's local status (served next to /ekraan, not under /api/v1). */
export type LocalStatus = {
  deviceId: string | null;
  online: boolean;
  offline: boolean;
  paired: boolean;
  statusText_et: string;
  statusText_en: string;
  lastDataAt: string | null;
  lastSuccessAt?: string | null;
  /** The Pi's clock has been checked against its time service; the wall clock stays hidden until then. */
  timeSynced?: boolean;
  /** Positive: the device clock is ahead of the server. */
  clockOffsetMs?: number | null;
};
export type DeviceInfo = {
  serial: string;
  agentVersion: string;
  appVersion: string;
  osVersion: string;
  ip: string | null;
  uptimeSec: number;
  cpuTempC: number | null;
  screen: { widthPx: number; heightPx: number; diagonalInch: number | null } | null;
  touchAvailable: boolean;
};
export type Brightness = { brightness: number; backend: 'dsi' | 'ddc' | 'software'; supported: boolean };

export const agent = {
  status: () => local<LocalStatus>('/local/status'),
  setupState: () => local<SetupState>('/local/setup/state'),
  brightness: () => local<Brightness>('/local/brightness'),
  setBrightness: (brightness: number) => local<Brightness>('/local/brightness', { method: 'PUT', body: { brightness } }),
  deviceInfo: () => local<DeviceInfo>('/local/device-info'),
  heartbeat: (appVersion: string, touchResponsive: boolean, metrics: Partial<FrameMetrics> = {}) =>
    local<{ accepted: boolean }>('/local/heartbeat', { method: 'POST', body: { touchResponsive, appVersion, ...metrics } }),
};

/** Agent status, or null when the page is not served by the agent. */
export async function agentStatus(): Promise<LocalStatus | null> {
  try {
    const status = await agent.status();
    return typeof status === 'object' && status !== null && 'paired' in status ? status : null;
  } catch {
    return null;
  }
}
