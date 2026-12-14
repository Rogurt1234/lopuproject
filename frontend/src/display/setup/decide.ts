import type { LocalStatus, SetupState } from '../local/agent';

/** Everything the wall can show; `blank` is the instant before the agent has answered. */
export type Screen =
  | { kind: 'blank' }
  | { kind: 'starting' }
  | { kind: 'wifi'; hotspot: NonNullable<SetupState['hotspot']>; error: SetupState['error']; kept: boolean }
  | { kind: 'reconnecting' }
  | { kind: 'connecting' }
  | { kind: 'pair'; claimLink: SetupState['claimLink'] }
  | { kind: 'phone' }
  | { kind: 'preview'; preview: NonNullable<SetupState['draftPreview']>['data'] }
  | { kind: 'ready' }
  | { kind: 'dashboard'; deviceId: string; reconnecting: boolean }
  | { kind: 'message'; text: 'loading' | 'signed-out' | 'no-device' };

/** The Pi's state machine, from the agent's setup snapshot and the phone's progress. */
export function deviceScreen(status: LocalStatus | null, setup: SetupState | null, phone: { opened: boolean }, ready: boolean): Screen {
  const deviceId = status?.deviceId ?? null;
  if (!setup) return status?.paired && deviceId ? { kind: 'dashboard', deviceId, reconnecting: false } : { kind: 'starting' };
  switch (setup.state) {
    case 'first_boot':
      return { kind: 'starting' };
    case 'wifi_setup':
      if (setup.hotspot) return { kind: 'wifi', hotspot: setup.hotspot, error: setup.error, kept: setup.paired };
      return setup.paired ? { kind: 'reconnecting' } : { kind: 'starting' };
    case 'connecting':
      return { kind: 'connecting' };
    case 'online_unclaimed':
      if (setup.draftPreview) return { kind: 'preview', preview: setup.draftPreview.data };
      return phone.opened ? { kind: 'phone' } : { kind: 'pair', claimLink: setup.claimLink };
    case 'claimed':
      if (ready) return { kind: 'ready' };
      if (!deviceId) return { kind: 'starting' };
      return { kind: 'dashboard', deviceId, reconnecting: setup.network === 'none' };
  }
}
