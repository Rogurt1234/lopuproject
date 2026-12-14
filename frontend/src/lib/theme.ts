import { useCallback, useEffect, useSyncExternalStore } from "react";
import { prefersReducedMotion } from "./motion";

export type Theme = "system" | "light" | "dark";
/** Same key and plain-string format as the pre-paint script in index.html (which prevents a flash of the wrong theme). */
const KEY = "hommik.theme";
export const THEMES: Theme[] = ["light", "dark", "system"];
const FADE_MS = 200;

function readTheme(): Theme {
  try {
    const raw = window.localStorage.getItem(KEY);
    return THEMES.find((theme) => theme === raw) ?? "system";
  } catch {
    return "system";
  }
}

// One shared value, so the header menu and the display settings always agree.
let current: Theme = typeof window === "undefined" ? "system" : readTheme();
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

const media = () => window.matchMedia("(prefers-color-scheme: dark)");
const resolve = (theme: Theme) =>
  theme === "dark" || (theme === "system" && media().matches);
let transition: ReturnType<Document["startViewTransition"]> | null = null;
let destination: boolean | null = null;

/** Puts the class (and the browser chrome colour) on <html>; with `fade`, the colours cross-fade in 200 ms. */
function paint(dark: boolean, fade: boolean): void {
  const root = document.documentElement;
  if (transition && destination === dark) return;
  transition?.skipTransition();
  transition = null;
  destination = null;
  if (root.classList.contains("dark") === dark) return;
  const swap = () => {
    root.classList.toggle("dark", dark);
    document
      .querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')
      .forEach((meta) => {
        meta.content = dark ? "#111110" : "#f9f9f8";
      });
  };
  if (!fade || prefersReducedMotion()) {
    swap();
    return;
  }
  // The whole page cross-fades between its two snapshots (opacity only); older browsers fade the colours instead.
  if (typeof document.startViewTransition === "function") {
    destination = dark;
    const next = document.startViewTransition(() => {
      if (transition === next) swap();
    });
    transition = next;
    const settle = () => {
      if (transition !== next) return;
      transition = null;
      destination = null;
    };
    void next.finished.then(settle, settle);
    return;
  }
  root.classList.add("theme-fade");
  swap();
  window.setTimeout(() => root.classList.remove("theme-fade"), FADE_MS + 50);
}

export function setTheme(next: Theme): void {
  current = next;
  try {
    window.localStorage.setItem(KEY, next);
  } catch {
    // Unavailable storage only means the choice is not remembered.
  }
  paint(resolve(next), true);
  listeners.forEach((listener) => listener());
}

export function useTheme() {
  const theme = useSyncExternalStore(subscribe, () => current);

  // Following the system: a change there (sunset on a phone) fades too.
  useEffect(() => {
    const query = media();
    const apply = () => paint(resolve(current), true);
    query.addEventListener("change", apply);
    return () => query.removeEventListener("change", apply);
  }, []);

  const cycle = useCallback(
    () =>
      setTheme(
        THEMES[(THEMES.indexOf(current) + 1) % THEMES.length] ?? "system",
      ),
    [],
  );

  return { theme, cycle, setTheme };
}

/** Whether the page is drawn dark right now (the setting resolved against the system). */
export function useResolvedDark(): boolean {
  return useSyncExternalStore(
    (listener) => {
      const observer = new MutationObserver(listener);
      observer.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ["class"],
      });
      return () => observer.disconnect();
    },
    () => document.documentElement.classList.contains("dark"),
  );
}
