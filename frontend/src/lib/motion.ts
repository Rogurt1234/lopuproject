import { useEffect, useState } from 'react';

const QUERY = '(prefers-reduced-motion: reduce)';
const KEY = 'hommik.motion';

/** The display setting: follow the system, always reduce ('on'), or allow motion ('off'). */
export type MotionChoice = 'system' | 'on' | 'off';

const isChoice = (value: unknown): value is MotionChoice => value === 'system' || value === 'on' || value === 'off';

export function readMotionChoice(): MotionChoice {
  try {
    const raw = window.localStorage.getItem(KEY);
    return isChoice(raw) ? raw : 'system';
  } catch {
    return 'system';
  }
}

/** Applies the choice as `data-motion` on <html>; CSS and useReducedMotion both read it. */
export function applyMotionChoice(choice: MotionChoice, remember = true): void {
  const root = document.documentElement;
  if (choice === 'on') root.dataset.motion = 'reduce';
  else if (choice === 'off') root.dataset.motion = 'full';
  else delete root.dataset.motion;
  if (!remember) return;
  try {
    window.localStorage.setItem(KEY, choice);
  } catch {
    // The choice still applies for this visit.
  }
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false;
  const forced = document.documentElement.dataset.motion;
  if (forced === 'reduce') return true;
  if (forced === 'full') return false;
  return window.matchMedia(QUERY).matches;
}

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(prefersReducedMotion);
  useEffect(() => {
    const media = window.matchMedia(QUERY);
    const update = () => setReduced(prefersReducedMotion());
    media.addEventListener('change', update);
    const observer = new MutationObserver(update);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-motion'] });
    return () => {
      media.removeEventListener('change', update);
      observer.disconnect();
    };
  }, []);
  return reduced;
}

export function useDocumentVisible(): boolean {
  const [visible, setVisible] = useState(() => typeof document === 'undefined' || !document.hidden);
  useEffect(() => {
    const onChange = () => setVisible(!document.hidden);
    document.addEventListener('visibilitychange', onChange);
    return () => document.removeEventListener('visibilitychange', onChange);
  }, []);
  return visible;
}
