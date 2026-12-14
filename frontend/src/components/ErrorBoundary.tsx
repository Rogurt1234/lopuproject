import { Component, type ReactNode } from 'react';
import { useI18n } from '../i18n/I18nProvider';

type Props = { children: ReactNode; fallback: (reset: () => void) => ReactNode };
type State = { failed: boolean };

/**
 * Keeps a rendering failure inside its own page or panel; the rest of the app stays usable. Crash reports to the
 * server wait for `POST /client-errors` (not in the contract yet), so nothing is sent or logged here.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  reset = () => this.setState({ failed: false });

  render() {
    return this.state.failed ? this.props.fallback(this.reset) : this.props.children;
  }
}

/** A panel that failed to draw: one line and a retry, inside the panel's own frame. */
export function PanelCrash({ onRetry }: { onRetry: () => void }) {
  const { t } = useI18n();
  return (
    <div role="alert" className="flex flex-wrap items-center gap-x-3 gap-y-2 border-l-2 border-dear py-1 pl-3 text-sm">
      <p>{t.state.crashPanel}</p>
      <button type="button" className="button-quiet" onClick={onRetry}>
        {t.state.retry}
      </button>
    </div>
  );
}

/** A page that failed to draw or load (for example an old chunk after an update): retry, or reload the app. */
export function PageCrash({ onRetry }: { onRetry: () => void }) {
  const { t } = useI18n();
  return (
    <div role="alert" className="max-w-xl py-10">
      <p className="font-serif text-2xl font-semibold">{t.state.crashPage}</p>
      <div className="mt-4 flex flex-wrap gap-3">
        <button type="button" className="button" onClick={onRetry}>
          {t.state.retry}
        </button>
        <button type="button" className="button-quiet h-11" onClick={() => window.location.reload()}>
          {t.state.reload}
        </button>
      </div>
    </div>
  );
}
