import { useSyncExternalStore } from 'react';

/** Chrome's install prompt (not in the DOM typings). */
type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };

let deferred: InstallPromptEvent | null = null;
let installed = false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

/**
 * Keeps Chrome's install prompt for later (it fires once, early). Called at app start; the setup finish screen offers
 * "Lisa avakuvale" with it. iPhone Safari has no prompt: there the button explains the Share menu instead.
 */
export function listenForInstall(): void {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferred = event as InstallPromptEvent;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    installed = true;
    notify();
  });
}

export type InstallState = 'prompt' | 'ios' | 'installed' | 'unavailable';

function snapshot(): InstallState {
  const standalone =
    window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  if (installed || standalone) return 'installed';
  if (deferred) return 'prompt';
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  return ios ? 'ios' : 'unavailable';
}

export function useInstall(): { state: InstallState; install: () => Promise<void> } {
  const state = useSyncExternalStore((listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }, snapshot);
  return {
    state,
    install: async () => {
      const prompt = deferred;
      if (!prompt) return;
      await prompt.prompt();
      const choice = await prompt.userChoice;
      deferred = null;
      if (choice.outcome === 'accepted') installed = true;
      notify();
    },
  };
}
