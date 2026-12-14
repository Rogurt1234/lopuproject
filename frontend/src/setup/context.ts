/**
 * What the phone remembers while it sets up a screen, for this tab only (sessionStorage): the setup page to come back
 * to after signing in, the name and room chosen on the landing page, and the registration draft linked to the
 * screen. Nothing here is a credential the server does not already bind to this phone's setup cookie.
 */
export type SetupContext = {
  /** The page to return to, e.g. `/seo/<token>` or `/alusta?kood=K7Q-4MP`. */
  path: string;
  name: string;
  room: string | null;
  draft: { draftId: string; draftToken: string } | null;
  details?: SetupDetails;
  registeredEmail?: string;
};

const KEY = 'hommik.setup';

const isContext = (value: unknown): value is SetupContext =>
  typeof value === 'object' && value !== null && 'path' in value && typeof (value as SetupContext).path === 'string';

export function readSetupContext(): SetupContext | null {
  try {
    const raw = window.sessionStorage.getItem(KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    return isContext(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function writeSetupContext(context: SetupContext): void {
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify(context));
  } catch {
    // Without storage the flow still works in this page; only the return after signing in starts over.
  }
}

export function clearSetupContext(): void {
  try {
    window.sessionStorage.removeItem(KEY);
  } catch {
    // Nothing stored.
  }
}

/** `?konto=1` marks the return from signing in to an existing account: the setup goes straight to claiming. */
export const withAccountFlag = (path: string) => `${path}${path.includes('?') ? '&' : '?'}konto=1`;
import type { SetupDetails } from '../api/devices';

