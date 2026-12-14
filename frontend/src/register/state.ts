import type { ClockSettings } from '../clock/Clock';
import type { PanelId } from '../api/types';
import type { DraftPreview, PreviewModule } from '../preview/WallPreview';
import type { StopFavourite } from '../stops/api';
import type { Draft, DraftStep, StepBody } from './api';
import type { CityId, Network } from './catalog';

export const MODULES: PreviewModule[] = ['clock', 'weather', 'news', 'electricity', 'buses', 'calendar', 'markets'];
export type StepKey = 'location' | 'modules' | 'buses' | 'calendar' | 'energy' | 'news' | 'look' | 'account';
export type Theme = 'light' | 'dark' | 'system';

/** Which registration step saves which part of the draft (the modules step saves the display's panels). */
export const DRAFT_STEP: Partial<Record<StepKey, DraftStep>> = {
  location: 'location',
  modules: 'display',
  buses: 'transport',
  calendar: 'calendar',
  energy: 'energy',
  news: 'news',
};

/** Dashboard panels selected during registration. The clock lives in the page header. */
const PANEL: Partial<Record<PreviewModule, PanelId>> = {
  weather: 'weather',
  news: 'news',
  electricity: 'electricity',
  buses: 'transport',
  calendar: 'calendar',
  markets: 'markets',
};
export const panelsFor = (modules: PreviewModule[]): PanelId[] => modules.flatMap((module) => (PANEL[module] ? [PANEL[module]] : []));

export type Registration = {
  draft: Draft;
  /** Started on a screen's setup link (Part 3): the account ends with that screen paired. */
  origin: 'web' | 'device';
  /** The screen's setup page to return to after the account is created. */
  setupPath: string | null;
  step: StepKey;
  /** Answered or skipped steps; a step without an entry has not been answered yet. */
  answers: Partial<Record<StepKey, 'done' | 'skipped'>>;
  /** Draft steps already reported as started (the funnel counts each once). */
  started: StepKey[];
  /** The draft revision the preview shows. */
  revision: number;
  cityId: CityId | null;
  modules: PreviewModule[];
  favourites: StopFavourite[];
  calendarName: string | null;
  network: Network | null;
  consumption: number | null;
  categories: string[];
  regionBalance: number;
  clockStyle: ClockSettings['style'];
  theme: Theme;
  layout: 'portrait' | 'landscape';
  /** Set once the account exists: the email to verify. */
  account: { email: string } | null;
};

/** What every question gets from the page. */
export type StepContext = {
  reg: Registration;
  update: (patch: Partial<Registration> | ((reg: Registration) => Partial<Registration>)) => void;
  /** Saves one draft step (requests run one at a time); resolves when it is saved, and the preview follows. */
  save: (step: DraftStep, body: StepBody) => Promise<void>;
  /** The display step as the answers stand: theme, language and (once the modules are chosen) the panels. */
  saveDisplay: (patch?: Partial<Pick<Registration, 'theme' | 'modules' | 'answers'>>) => Promise<void>;
  preview: DraftPreview | undefined;
  refreshPreview: () => void;
};

/** An answer recorded (or removed, with null) without touching the others. */
export function withAnswer(answers: Registration['answers'], step: StepKey, value: 'done' | 'skipped' | null): Registration['answers'] {
  const next = { ...answers };
  if (value) next[step] = value;
  else delete next[step];
  return next;
}

/** The steps for the chosen modules, in order: a module that is not chosen has no question. */
export function stepsFor(modules: PreviewModule[]): StepKey[] {
  const steps: StepKey[] = ['location', 'modules'];
  if (modules.includes('buses')) steps.push('buses');
  if (modules.includes('calendar')) steps.push('calendar');
  if (modules.includes('electricity')) steps.push('energy');
  if (modules.includes('news')) steps.push('news');
  steps.push('look', 'account');
  return steps;
}

/**
 * What the preview shows so far: the clock from the start, the weather once the city is answered, then the chosen
 * modules (each in its real state, an empty one included).
 */
export function previewModules(reg: Pick<Registration, 'answers' | 'modules'>): PreviewModule[] {
  if (!reg.answers.location) return ['clock'];
  if (!reg.answers.modules) return ['clock', 'weather'];
  return reg.modules;
}

export const fresh = (draft: Draft, origin: Registration['origin'], setupPath: string | null): Registration => ({
  draft,
  origin,
  setupPath,
  step: 'location',
  answers: {},
  started: [],
  revision: 0,
  cityId: null,
  modules: ['clock', 'weather'],
  favourites: [],
  calendarName: null,
  network: null,
  consumption: null,
  categories: [],
  regionBalance: 50,
  clockStyle: 'splitflap',
  theme: 'system',
  layout: 'portrait',
  account: null,
});

const KEY = 'hommik.registration';
const isRegistration = (value: unknown): value is Registration =>
  typeof value === 'object' && value !== null && 'draft' in value && 'answers' in value && 'modules' in value && 'step' in value;

/** Autosave and resume: the answers in this browser (the draft itself lives 24 hours on the server). */
export function readRegistration(): Registration | null {
  try {
    const raw = window.localStorage.getItem(KEY);
    const value: unknown = raw ? JSON.parse(raw) : null;
    return isRegistration(value) ? value : null;
  } catch {
    return null;
  }
}

export function writeRegistration(value: Registration): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(value));
  } catch {
    // Without storage the answers live in this page only.
  }
}

export function clearRegistration(): void {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    // Nothing stored.
  }
}
