import { ArrowRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { Freshness } from '../api/types';
import { ErrorBoundary, PanelCrash } from './ErrorBoundary';
import { StaleNote } from './StaleNote';

type Props = {
  id: string;
  title: string;
  /** Path of the panel's full page; turns the title into a link. */
  more?: string;
  /** Extra controls in the title row, such as a day toggle. */
  actions?: ReactNode;
  freshness?: Freshness;
  children: ReactNode;
};

export function PanelFrame({ id, title, more, actions, freshness, children }: Props) {
  const headingId = `${id}-heading`;
  return (
    <section aria-labelledby={headingId} className="flex h-full flex-col gap-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
        <h2 id={headingId} className="font-serif text-xl font-semibold leading-tight">
          {more ? (
            <Link to={more} className="group inline-flex items-baseline gap-1.5 hover:underline">
              {title}
              <ArrowRight aria-hidden="true" className="size-4 self-center text-muted group-hover:text-ink" />
            </Link>
          ) : (
            title
          )}
        </h2>
        {actions}
      </div>
      <div className="flex-1">
        <ErrorBoundary fallback={(reset) => <PanelCrash onRetry={reset} />}>{children}</ErrorBoundary>
      </div>
      {freshness && <StaleNote updatedAt={freshness.updatedAt} stale={freshness.stale} />}
    </section>
  );
}
