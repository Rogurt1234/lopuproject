import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Language } from '../api/types';
import { et, type Messages } from './et';
import { createFormatters, type Formatters } from './format';

type I18n = { lang: Language; t: Messages; fmt: Formatters };

const I18nContext = createContext<I18n | null>(null);

/** Estonian ships with the app; English loads only for readers who choose it. */
const loaders: Record<Exclude<Language, 'et'>, () => Promise<Messages>> = {
  en: () => import('./en').then((module) => module.en),
};
const loaded: Partial<Record<Language, Messages>> = { et };

export function I18nProvider({ lang, children }: { lang: Language; children: ReactNode }) {
  const [, setVersion] = useState(0);
  const dictionary = loaded[lang];

  useEffect(() => {
    if (lang === 'et' || loaded[lang]) return;
    let alive = true;
    void loaders[lang]().then((messages) => {
      loaded[lang] = messages;
      if (alive) setVersion((value) => value + 1);
    });
    return () => {
      alive = false;
    };
  }, [lang]);

  // Until the chosen language arrives (a moment, once), keep showing the page in Estonian.
  const active: Language = dictionary ? lang : 'et';
  const value = useMemo<I18n>(() => {
    const t = loaded[active] ?? et;
    return { lang: active, t, fmt: createFormatters(t.locale) };
  }, [active]);

  useEffect(() => {
    document.documentElement.lang = active;
  }, [active]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18n {
  const value = useContext(I18nContext);
  if (!value) throw new Error('useI18n must be used inside I18nProvider');
  return value;
}
