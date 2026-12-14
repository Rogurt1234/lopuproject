import { ArrowUpRight } from 'lucide-react';
import { useLayoutEffect, useRef, type CSSProperties, type MouseEvent, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { ErrorBoundary, PanelCrash } from '../components/ErrorBoundary';
import { useI18n } from '../i18n/I18nProvider';
import { morphOpen, registerCard } from './morph';
import { MODULE_IDS, type ModuleId } from './modules';

type Props = {
  id: ModuleId;
  title: string;
  /** The detail view's route. */
  to: string;
  /** Controls beside the title (a day toggle). */
  actions?: ReactNode;
  /** A short note beside the title (a stop name, "Uuendatud 21:56"). */
  meta?: ReactNode;
  className?: string;
  bodyClassName?: string;
  children: ReactNode;
};

const INTERACTIVE = 'a, button, input, select, textarea, label, [role="button"], [role="radio"], [role="tab"], [data-no-open]';

/**
 * One module of the overview: a bordered card whose body fills the space it is given (it pages or rotates instead of
 * scrolling). A click anywhere that is not a control opens the module's detail view, morphing the card into it.
 */
export function useOpenDetail() {
  const navigate = useNavigate();
  return (id: ModuleId, to: string) => morphOpen(id, to, () => navigate(to, { state: { fromModule: id } }));
}

export function ModuleCard({ id, title, to, actions, meta, className = '', bodyClassName = '', children }: Props) {
  const { t } = useI18n();
  const ref = useRef<HTMLElement>(null);
  const open = useOpenDetail();
  useLayoutEffect(() => {
    registerCard(id, ref.current);
    return () => registerCard(id, null);
  }, [id]);
  const headingId = `module-${id}`;
  const onClick = (event: MouseEvent) => {
    const target = event.target as HTMLElement;
    if (target.closest(INTERACTIVE) || window.getSelection()?.toString()) return;
    open(id, to);
  };
  return (
    <section
      ref={ref}
      aria-labelledby={headingId}
      style={{ '--dashboard-delay': `${MODULE_IDS.indexOf(id) * 10}ms` } as CSSProperties}
      onClick={onClick}
      className={`card group/card flex min-h-0 min-w-0 cursor-pointer flex-col overflow-hidden transition-colors hover:border-rule-strong ${className}`}
    >
      <header className="flex min-h-11 shrink-0 items-center justify-between gap-3 px-4 pt-2">
        <h2 id={headingId} className="flex min-w-0 items-baseline gap-2">
          <a
            href={to}
            onClick={(event) => {
              if (event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
              event.preventDefault();
              open(id, to);
            }}
            aria-label={t.overview.open(title)}
            className="inline-flex items-center gap-1 rounded-sm font-serif text-lg font-semibold leading-tight hover:underline"
          >
            {title}
            <ArrowUpRight aria-hidden="true" className="size-4 text-faint transition-colors group-hover/card:text-ink" />
          </a>
          {meta && <span className="truncate text-xs text-muted">{meta}</span>}
        </h2>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </header>
      <div className={`relative min-h-0 flex-1 px-4 pb-4 pt-1 ${bodyClassName}`}>
        <ErrorBoundary fallback={(reset) => <PanelCrash onRetry={reset} />}>{children}</ErrorBoundary>
      </div>
    </section>
  );
}
