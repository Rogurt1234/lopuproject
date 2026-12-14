import { X } from 'lucide-react';
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import type { WorldEvent } from '../api/types';
import { useI18n } from '../i18n/I18nProvider';
import { useStreamFrame } from '../stream/StreamProvider';

export type JustInItem = { event: WorldEvent; origin: 'stream' | 'click'; key: number };

type JustIn = {
  item: JustInItem | null;
  show: (event: WorldEvent, origin: JustInItem['origin']) => void;
  dismiss: () => void;
};

const JustInContext = createContext<JustIn | null>(null);

export const WORLD_PATH = '/maailm';
export const EVENT_PARAM = 'sundmus';

export function JustInProvider({ children }: { children: ReactNode }) {
  const [item, setItem] = useState<JustInItem | null>(null);
  const show = useCallback(
    (event: WorldEvent, origin: JustInItem['origin']) => setItem({ event, origin, key: Date.now() }),
    [],
  );
  const dismiss = useCallback(() => setItem(null), []);
  useStreamFrame('event.breaking', (frame) => show(frame.event, 'stream'));
  const value = useMemo(() => ({ item, show, dismiss }), [item, show, dismiss]);
  return <JustInContext.Provider value={value}>{children}</JustInContext.Provider>;
}

export function useJustIn(): JustIn {
  const value = useContext(JustInContext);
  if (!value) throw new Error('useJustIn must be used inside JustInProvider');
  return value;
}

/** Thin red bar under the masthead: a breaking event (from the stream) or the event just opened. */
export function JustInBar() {
  const { t } = useI18n();
  const { item, dismiss } = useJustIn();
  const location = useLocation();
  // The bar announces breaking news from the stream only; opening an event is not news.
  if (!item || item.origin !== 'stream' || !item.event.isBreaking) return null;
  const onWorld = location.pathname === WORLD_PATH;
  // A zero-height sticky rail: the bar lies over the top of the page instead of pushing it down.
  return (
    <div className="sticky top-0 z-40 h-0">
    <div
      key={item.key}
      role={item.origin === 'stream' ? 'alert' : 'status'}
      aria-label={t.world.justInLabel}
      className="just-in border-b border-breaking bg-breaking text-on-breaking"
    >
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-1.5 text-sm sm:px-6 lg:px-8">
        <span className="shrink-0 font-semibold tracking-wide">{t.world.justIn}</span>
        <span aria-hidden="true" className="h-3 w-px shrink-0 bg-current opacity-60" />
        <p className="min-w-0 flex-1 truncate font-serif text-[15px]" title={item.event.title}>
          {item.event.title}
        </p>
        {!onWorld && (
          <Link
            to={`${WORLD_PATH}?${EVENT_PARAM}=${encodeURIComponent(item.event.id)}`}
            className="shrink-0 font-medium underline underline-offset-2"
          >
            {t.world.viewOnGlobe}
          </Link>
        )}
        <button type="button" onClick={dismiss} aria-label={t.world.dismiss} className="-mr-1 shrink-0 p-1">
          <X aria-hidden="true" className="size-4" />
        </button>
      </div>
    </div>
    </div>
  );
}
