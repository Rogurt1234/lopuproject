import { flushSync } from "react-dom";
import { prefersReducedMotion } from "../lib/motion";

/**
 * The module ↔ detail morph (View Transitions API): the clicked module and the detail panel share one transition
 * name, `module`, but never at the same moment, so the browser morphs one box into the other (~300 ms) and back on
 * close. Without the API, or with reduced motion, the panel uses its own short fade instead.
 */
const cards = new Map<string, HTMLElement>();
const NAME = "module";
let active: ReturnType<Document["startViewTransition"]> | null = null;

export function registerCard(id: string, element: HTMLElement | null): void {
  if (element) cards.set(id, element);
  else cards.delete(id);
}

export function focusCard(id: string): void {
  cards.get(id)?.querySelector("a")?.focus({ preventScroll: true });
}

export const canMorph = () =>
  typeof document !== "undefined" &&
  typeof document.startViewTransition === "function" &&
  !prefersReducedMotion();

/** Resolves after the website has rendered the new pathname. */
let pathWaiter: { path: string; resolve: () => void } | null = null;
export function routeCommitted(pathname: string): void {
  if (pathWaiter && pathWaiter.path === pathname) {
    pathWaiter.resolve();
    pathWaiter = null;
  }
}
const waitForPath = (path: string) =>
  new Promise<void>((resolve) => {
    const waiter = {
      path,
      resolve: () => {
        window.clearTimeout(timeout);
        if (pathWaiter === waiter) pathWaiter = null;
        resolve();
      },
    };
    const timeout = window.setTimeout(waiter.resolve, 500);
    pathWaiter?.resolve();
    pathWaiter = waiter;
  });

function run(
  update: () => Promise<void> | void,
  shared = true,
): ReturnType<Document["startViewTransition"]> {
  const root = document.documentElement;
  active?.skipTransition();
  root.classList.toggle("vt-morph", shared);
  const transition = document.startViewTransition(update);
  active = transition;
  const settle = () => {
    if (active !== transition) return;
    active = null;
    root.classList.remove("vt-morph");
  };
  void transition.finished.then(settle, settle);
  return transition;
}

const pathOf = (to: string) => to.split(/[?#]/)[0] ?? to;

export function transitionPage(to: string, navigate: () => void): void {
  const path = pathOf(to);
  if (!canMorph() || window.location.pathname === path) {
    navigate();
    return;
  }
  run(async () => {
    const committed = waitForPath(path);
    flushSync(navigate);
    await committed;
  }, false);
}

/**
 * Opens a module's detail view (a route change to `to`), morphing the module into the panel. Navigation runs in a
 * React transition, so the new snapshot waits until the route has committed.
 */
export function morphOpen(id: string, to: string, navigate: () => void): void {
  const card = cards.get(id);
  if (!canMorph() || !card) {
    navigate();
    return;
  }
  card.style.viewTransitionName = NAME;
  run(async () => {
    card.style.viewTransitionName = "";
    const committed = waitForPath(pathOf(to));
    flushSync(navigate);
    await committed;
  });
}

/** Closes the detail view (back to `path`), morphing the panel back into its module. */
export function morphClose(
  id: string,
  path: string,
  navigate: () => void,
): boolean {
  const card = cards.get(id);
  if (!canMorph() || !card) return false;
  const transition = run(async () => {
    const committed = waitForPath(path);
    flushSync(navigate);
    await committed;
    card.style.viewTransitionName = NAME;
  });
  // The name is only needed for the snapshot: cleared once the morph is done.
  const clear = () => {
    card.style.viewTransitionName = "";
  };
  void transition.finished.then(clear, clear);
  return true;
}
