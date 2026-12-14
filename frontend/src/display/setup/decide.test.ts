import { describe, expect, it } from 'vitest';
import setupFixtures from '../../../../device/tests/setup.json';
import type { LocalStatus, SetupState } from '../local/agent';
import { deviceScreen } from './decide';

const fixtures = setupFixtures as Record<string, SetupState>;
const state = (name: string, patch: Partial<SetupState> = {}): SetupState => ({ ...(fixtures[name] as SetupState), ...patch });
const status = (paired: boolean, deviceId: string | null = 'wall-1'): LocalStatus => ({
  deviceId,
  online: true,
  offline: false,
  paired,
  statusText_et: '',
  statusText_en: '',
  lastDataAt: null,
});
const closed = { opened: false };

describe('which screen the Pi shows', () => {
  it('waits on the starting screen before the first snapshot unless already paired', () => {
    expect(deviceScreen(status(false), null, closed, false).kind).toBe('starting');
    expect(deviceScreen(status(true), null, closed, false)).toEqual({ kind: 'dashboard', deviceId: 'wall-1', reconnecting: false });
  });

  it('asks for Wi-Fi as step 1/2 while the hotspot is up, with the last error', () => {
    const screen = deviceScreen(status(false), state('error_wrong_password'), closed, false);
    expect(screen).toMatchObject({ kind: 'wifi', error: 'WRONG_PASSWORD', kept: false });
  });

  it('keeps the pairing when a paired screen lost its network: reconnecting, then the Wi-Fi code', () => {
    expect(deviceScreen(status(true), state('wifi_lost', { hotspot: null }), closed, false).kind).toBe('reconnecting');
    expect(deviceScreen(status(true), state('wifi_lost'), closed, false)).toMatchObject({ kind: 'wifi', kept: true });
  });

  it('shows the setup code until the phone opens it, then the phone note, then the live draft', () => {
    const unclaimed = state('online_unclaimed');
    expect(deviceScreen(status(false), unclaimed, closed, false).kind).toBe('pair');
    expect(deviceScreen(status(false), unclaimed, { opened: true }, false).kind).toBe('phone');
    expect(deviceScreen(status(false), state('draft_preview'), closed, false).kind).toBe('preview');
  });

  it('says "Valmis" right after the claim, then hands over to the dashboard', () => {
    expect(deviceScreen(status(true), state('claimed'), closed, true).kind).toBe('ready');
    expect(deviceScreen(status(true), state('claimed'), closed, false)).toEqual({ kind: 'dashboard', deviceId: 'wall-1', reconnecting: false });
  });

  it('keeps the dashboard with a reconnecting line while a claimed screen has no network', () => {
    expect(deviceScreen(status(true), state('claimed', { network: 'none' }), closed, false)).toMatchObject({ kind: 'dashboard', reconnecting: true });
  });
});
