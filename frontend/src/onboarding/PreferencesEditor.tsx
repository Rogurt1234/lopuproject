import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { ApiError } from '../api/client';
import { api } from '../api/endpoints';
import { keys, useCatalog, useCities } from '../api/queries';
import { PANEL_IDS, type OnboardingState, type PreferenceSections, type SectionId, type StepResponse } from '../api/types';
import { useAuth } from '../auth/AuthProvider';
import { applyMotionChoice } from '../lib/motion';
import { setTheme } from '../lib/theme';
import { usePrefs } from '../prefs/PrefsProvider';
import { contractDefaults, readGuestDraft, sectionsOf, writeGuestDraft } from './model';

const SAVE_DELAY_MS = 400;
const PREFERENCES = ['preferences'] as const;

type SaveState = { status: 'idle' | 'saving' | 'saved' | 'error'; message: string | null; section: SectionId | null };

type Editor = {
  sections: PreferenceSections | null;
  loadError: unknown;
  save: SaveState;
  /** Applies a change at once and saves that section shortly after. */
  change: <S extends SectionId>(section: S, patch: Partial<PreferenceSections[S]>) => void;
  /** Saves now (for "Edasi") and resolves with the server's onboarding state, or null on failure. */
  flush: (section: SectionId) => Promise<OnboardingState | null>;
  retry: () => void;
};

const EditorContext = createContext<Editor | null>(null);

/**
 * One editor for the preferences document, shared by /alusta and /seaded. Signed in, the document
 * comes from `/me/preferences`; as a guest, from this browser (see model.ts). Every change is saved
 * through `PUT /onboarding/steps/:section`, which after onboarding is an ordinary settings edit.
 */
/** Queries whose prices depend on the saved energy package. */
const ELECTRICITY_KEYS = ['electricity', 'electricity-window', 'electricity-forecast', 'preview', 'catalog'];

export function PreferencesEditorProvider({ children }: { children: ReactNode }) {
  const { user, ready } = useAuth();
  const client = useQueryClient();
  const { update: updateAppPrefs, language } = usePrefs();
  const cities = useCities();
  const mapCatalog = useCatalog('map', api.mapCatalog);

  const remote = useQuery({ queryKey: PREFERENCES, queryFn: api.preferencesDocument, enabled: ready && Boolean(user) });
  const dashboard = useQuery({ queryKey: keys.dashboard, queryFn: api.dashboard, enabled: ready && !user });

  const [local, setLocal] = useState<PreferenceSections | null>(null);
  const [save, setSave] = useState<SaveState>({ status: 'idle', message: null, section: null });
  const latest = useRef<PreferenceSections | null>(null);
  const edits = useRef(new Map<SectionId, number>());
  const timers = useRef(new Map<SectionId, ReturnType<typeof setTimeout>>());
  const inflight = useRef(new Map<SectionId, Promise<StepResponse | null>>());

  // Seed the working copy once its source is known.
  useEffect(() => {
    if (local || !ready) return;
    if (user) {
      if (remote.data) setLocal(sectionsOf(remote.data));
      return;
    }
    const draft = readGuestDraft();
    if (draft) setLocal(draft);
    else if (dashboard.data && mapCatalog.isFetched) {
      const baltic = mapCatalog.data?.presets.find((preset) => preset.id === 'baltic');
      setLocal(contractDefaults(dashboard.data, baltic, language));
    }
  }, [local, ready, user, remote.data, dashboard.data, mapCatalog.isFetched, mapCatalog.data, language]);

  latest.current = local;

  /** Mirrors a saved document into the rest of the app (dashboard, header, panels). */
  const syncApp = useCallback(
    (response: StepResponse) => {
      if (user) {
        client.setQueryData(PREFERENCES, response.preferences);
      } else {
        const sections = sectionsOf(response.preferences);
        writeGuestDraft(sections);
        const city = cities.data?.cities.find((item) => item.id === sections.location.cityId);
        updateAppPrefs({
          ...(city ? { city } : {}),
          sources: sections.news.sources,
          watchlist: sections.markets.watchlist,
          layout: sections.features.enabled.filter((id) => PANEL_IDS.includes(id)),
          language: sections.display.language,
        });
      }
      client.setQueryData(keys.onboarding, response.onboarding);
    },
    [user, client, cities.data, updateAppPrefs],
  );

  const send = useCallback(
    (section: SectionId): Promise<StepResponse | null> => {
      const current = latest.current;
      if (!current) return Promise.resolve(null);
      const edit = edits.current.get(section) ?? 0;
      setSave({ status: 'saving', message: null, section });
      const request = api
        .saveStep(section, current[section])
        .then((response) => {
          // A newer edit of this section is already on its way: keep the newer local value.
          if ((edits.current.get(section) ?? 0) === edit) {
            setLocal((value) => (value ? { ...value, [section]: response.preferences[section] } : value));
          }
          syncApp(response);
          // Final prices depend on the package: every electricity view refetches for the new one.
          if (section === 'energy') {
            for (const key of ELECTRICITY_KEYS) void client.invalidateQueries({ queryKey: [key] });
          }
          setSave({ status: 'saved', message: null, section });
          return response;
        })
        .catch((error: unknown) => {
          const message = error instanceof ApiError && error.status === 400 ? error.message : null;
          setSave({ status: 'error', message, section });
          return null;
        })
        .finally(() => {
          if (inflight.current.get(section) === request) inflight.current.delete(section);
        });
      inflight.current.set(section, request);
      return request;
    },
    [syncApp, client],
  );

  const change = useCallback(
    <S extends SectionId>(section: S, patch: Partial<PreferenceSections[S]>) => {
      setLocal((value) => {
        if (!value) return value;
        const next = { ...value, [section]: { ...value[section], ...patch } };
        latest.current = next;
        return next;
      });
      edits.current.set(section, (edits.current.get(section) ?? 0) + 1);
      // Display choices take effect immediately, before the save completes.
      if (section === 'display') {
        const display = patch as Partial<PreferenceSections['display']>;
        if (display.theme) setTheme(display.theme);
        if (display.reducedMotion) applyMotionChoice(display.reducedMotion);
        if (display.language) updateAppPrefs({ language: display.language });
      }
      clearTimeout(timers.current.get(section));
      timers.current.set(
        section,
        setTimeout(() => {
          timers.current.delete(section);
          void send(section);
        }, SAVE_DELAY_MS),
      );
    },
    [send, updateAppPrefs],
  );

  const flush = useCallback(
    async (section: SectionId) => {
      // "Edasi" always saves: the PUT is idempotent and is also what marks the step as done.
      clearTimeout(timers.current.get(section));
      timers.current.delete(section);
      await inflight.current.get(section);
      const response = await send(section);
      return response?.onboarding ?? null;
    },
    [send],
  );

  const retry = useCallback(() => {
    if (save.section) void send(save.section);
  }, [save.section, send]);

  // Unsaved edits are sent when the editor goes away (navigation, "Lõpeta hiljem").
  useEffect(() => {
    const pending = timers.current;
    return () => {
      pending.forEach((timer, section) => {
        clearTimeout(timer);
        void send(section);
      });
      pending.clear();
    };
  }, [send]);

  const value = useMemo<Editor>(
    () => ({
      sections: local,
      loadError: user ? remote.error : dashboard.error,
      save,
      change,
      flush,
      retry,
    }),
    [local, user, remote.error, dashboard.error, save, change, flush, retry],
  );

  return <EditorContext.Provider value={value}>{children}</EditorContext.Provider>;
}

export function usePreferencesEditor(): Editor {
  const value = useContext(EditorContext);
  if (!value) throw new Error('usePreferencesEditor must be used inside PreferencesEditorProvider');
  return value;
}
