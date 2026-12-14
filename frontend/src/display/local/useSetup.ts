import { createHommikStream } from '@hommik/api-client';
import { useEffect, useState } from 'react';
import { hommik } from '../../api/client';
import { agent, type SetupState } from './agent';

const POLL_MS = 5000;
/** A phone that opened the setup link and then went quiet has given up; the claim lock is released after 15 minutes. */
const PHONE_QUIET_MS = 15 * 60_000;

const isSetupState = (value: unknown): value is SetupState =>
  typeof value === 'object' && value !== null && 'state' in value && 'paired' in value && 'network' in value;

/**
 * The agent's setup snapshot: the `setup.state` event stream (sent at once and on every change), with polling as the
 * fallback when the stream is refused (an older agent, or too many open streams).
 */
export function useSetupState(enabled: boolean): SetupState | null {
  const [state, setState] = useState<SetupState | null>(null);
  useEffect(() => {
    if (!enabled) return undefined;
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const poll = () => {
      agent
        .setupState()
        .then((next) => {
          if (alive && isSetupState(next)) setState(next);
        })
        .catch(() => undefined)
        .finally(() => {
          if (alive) timer = setTimeout(poll, POLL_MS);
        });
    };
    if (typeof EventSource !== 'function') {
      poll();
      return () => {
        alive = false;
        clearTimeout(timer);
      };
    }
    const source = new EventSource('/local/setup/events');
    source.addEventListener('setup.state', (event) => {
      try {
        const next: unknown = JSON.parse((event as MessageEvent<string>).data);
        if (isSetupState(next)) setState(next);
      } catch {
        // A malformed frame is skipped; the next state change sends the whole snapshot again.
      }
    });
    source.onerror = () => {
      // The browser retries a dropped stream by itself; a refused one (closed) falls back to polling.
      if (source.readyState === EventSource.CLOSED && alive && timer === undefined) poll();
    };
    return () => {
      alive = false;
      clearTimeout(timer);
      source.close();
    };
  }, [enabled]);
  return state;
}

export type PhoneProgress = { opened: boolean; claimed: boolean };

/**
 * The phone's progress from the device stream (through the agent): `setup.opened` when someone opened the setup link,
 * `setup.progress` with `claimed` when the account took the display. Draft previews arrive in the local setup state.
 */
export function usePhoneProgress(enabled: boolean): PhoneProgress {
  const [progress, setProgress] = useState<PhoneProgress & { at: number }>({ opened: false, claimed: false, at: 0 });
  useEffect(() => {
    if (!enabled) return undefined;
    const stream = createHommikStream(hommik);
    const touch = (claimed: boolean) => setProgress((before) => ({ opened: true, claimed: before.claimed || claimed, at: Date.now() }));
    const offOpened = stream.subscribe('setup.opened', () => touch(false));
    const offProgress = stream.subscribe('setup.progress', (frame) => touch(frame.step === 'claimed'));
    return () => {
      offOpened();
      offProgress();
      stream.close();
    };
  }, [enabled]);

  // The setup link's lock ends after 15 quiet minutes; the screen then offers its code again.
  useEffect(() => {
    if (!progress.opened || progress.claimed) return undefined;
    const timer = setTimeout(() => setProgress({ opened: false, claimed: false, at: 0 }), PHONE_QUIET_MS - (Date.now() - progress.at));
    return () => clearTimeout(timer);
  }, [progress]);

  return { opened: progress.opened, claimed: progress.claimed };
}
