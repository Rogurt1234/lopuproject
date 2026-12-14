import type {
  Language,
  DashboardResponse,
  MapPreset,
  PanelId,
  PreferenceSections,
} from '../api/types';
import { readStorage, removeStorage, writeStorage } from '../lib/storage';

/** The questionnaire for an account made before interactive registration; /alusta is now the screen setup code. */
export const ONBOARDING_PATH = '/tere';
export const SETTINGS_PATH = '/seaded';

/** Screen steps in order. Transport is a v6 step too, but its panel is not built yet, so it is never offered. */
export const SCREEN_STEPS = ['location', 'features', 'news', 'energy', 'markets', 'map', 'notifications', 'display'] as const;
export type ScreenStep = (typeof SCREEN_STEPS)[number];

/** Steps that exist only while their panel is enabled (contract: disabled panels skip their step). */
const NEEDS_PANEL: Partial<Record<ScreenStep, PanelId>> = { energy: 'electricity', markets: 'markets', map: 'map' };

export function applicableSteps(enabled: PanelId[]): ScreenStep[] {
  return SCREEN_STEPS.filter((step) => {
    const panel = NEEDS_PANEL[step];
    return !panel || enabled.includes(panel);
  });
}

export const isScreenStep = (value: string | null | undefined): value is ScreenStep =>
  SCREEN_STEPS.some((step) => step === value);

/** Each step edits exactly one section of the preferences document. */
/* ---------- Guest working copy ---------- */

/**
 * Guests have no endpoint that returns their saved document (`/me/preferences` needs an account),
 * so the copy returned by each step save is kept in this browser. Before the first save it is
 * built from `/dashboard` and the account defaults.
 */
const DRAFT_KEY = 'hommik.onboarding.draft';
const STEP_KEY = 'hommik.onboarding.step';

const isSections = (value: unknown): value is PreferenceSections =>
  typeof value === 'object' &&
  value !== null &&
  ['location', 'features', 'news', 'energy', 'markets', 'map', 'notifications', 'display'].every((key) => key in value);

export const readGuestDraft = () => readStorage(DRAFT_KEY, (value) => (isSections(value) ? value : null));
export const writeGuestDraft = (sections: PreferenceSections) => writeStorage(DRAFT_KEY, sections);
export const clearGuestDraft = () => removeStorage(DRAFT_KEY);

/** The step the reader was on, so a reload resumes there even though saving marks a step as done. */
export const readResumeStep = () => readStorage(STEP_KEY, (value) => (typeof value === 'string' && isScreenStep(value) ? value : null));
export const writeResumeStep = (step: ScreenStep | 'done') => writeStorage(STEP_KEY, step);
export const clearResumeStep = () => removeStorage(STEP_KEY);

export function contractDefaults(
  dashboard: DashboardResponse,
  baltic: MapPreset | undefined,
  language: Language,
): PreferenceSections {
  return {
    location: {
      cityId: dashboard.city.id,
      lat: dashboard.city.lat,
      lon: dashboard.city.lon,
      timezone: 'Europe/Tallinn',
      useGeolocation: false,
      homeAddress: null,
      addressStorageConsent: false,
    },
    features: { enabled: dashboard.layout, hidden: [] },
    news: {
      regionBalance: 50,
      categories: [],
      sources: dashboard.sources,
      languages: ['et', 'en'],
      mutedKeywords: [],
      mutedSources: [],
      mutedCategories: [],
    },
    energy: {
      operator: 'elektrilevi',
      package: 'vork-2',
      fuseAmps: 25,
      phaseCount: 3,
      contract: 'spot',
      sellerMarginCentsKwh: 0,
      fixedPriceCentsKwh: null,
      monthlyConsumptionKwh: null,
      showVat: true,
      paysForElectricity: true,
    },
    markets: { watchlist: dashboard.watchlist, presets: [], showCrypto: false, showCommodities: false, baseCurrency: 'EUR' },
    map: {
      layers: ['news-events', 'earthquakes', 'natural'],
      regionsOfInterest: ['baltic'],
      defaultView: { bbox: baltic?.bbox ?? [9, 53, 32, 66], zoom: baltic?.zoom ?? 4 },
    },
    transport: { favouriteStops: [] },
    notifications: {
      emailEnabled: false,
      electricityBelowCents: null,
      electricityAboveCents: null,
      breakingMinImportance: null,
      quietHours: { from: '23:00', to: '07:00' },
      digest: { enabled: false, time: '07:00', channel: 'in-app' },
    },
    display: { language, theme: 'system', density: 'comfortable', reducedMotion: 'system', narrationVoice: null },
  };
}

/** Only the sections, never the server's flat compatibility projections. */
export function sectionsOf(document: PreferenceSections): PreferenceSections {
  const { location, features, news, energy, markets, map, transport, notifications, display } = document;
  return { location, features, news, energy, markets, map, transport, notifications, display };
}
