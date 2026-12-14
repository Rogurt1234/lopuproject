import { ChevronRight, XIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Dialog as DialogPrimitive } from 'radix-ui';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { DialogOverlay, DialogPortal } from '../components/ui/dialog';
import { useI18n } from '../i18n/I18nProvider';
import { prefersReducedMotion } from '../lib/motion';
import { moduleOfPath, type ModuleId } from './modules';
import { focusCard, morphClose } from './morph';

/** How long the panel's own closing fade runs (no View Transitions): --m-fast. */
const CLOSE_MS = 160;

/**
 * A module's detail view over the overview: a large panel on desktops, a full-screen sheet on phones. It opens by
 * morphing out of its module (see morph.ts) and closes the same way; Esc, the close button, the backdrop and the
 * browser's back button all close it. The URL is the detail's own, so it can be shared and reloaded.
 */
export default function DetailSheet() {
  const { t } = useI18n();
  const location = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(true);
  const id = moduleOfPath(location.pathname);
  const title = id ? t.overview.modules[id] : t.overview.home;
  const fromModule = (location.state as { fromModule?: ModuleId } | null)?.fromModule;
  const source = fromModule ?? id;

  // A new detail (another route under the sheet) is open again.
  useEffect(() => setOpen(true), [location.key]);

  const leave = () => (fromModule ? navigate(-1) : navigate('/', { replace: true }));
  const close = () => {
    if (source && morphClose(source, '/', leave)) return;
    if (prefersReducedMotion()) {
      leave();
      return;
    }
    // The panel fades out first; the route changes once it is gone.
    setOpen(false);
    window.setTimeout(leave, CLOSE_MS);
  };

  return (
    <DialogPrimitive.Root open={open} onOpenChange={(next) => !next && close()}>
      <DialogPortal>
        <DialogOverlay />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          onCloseAutoFocus={(event) => {
            if (!source) return;
            event.preventDefault();
            focusCard(source);
          }}
          style={{ viewTransitionName: 'module' }}
          className="overlay-panel fixed inset-0 z-50 flex flex-col bg-paper text-ink outline-none md:inset-x-0 md:inset-y-4 md:mx-auto md:w-[min(80rem,calc(100vw-2rem))] md:rounded-xl md:border md:border-rule"
        >
          <div className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-rule px-4 sm:px-6">
            <div className="flex min-w-0 items-center gap-1 text-sm">
              <button type="button" className="rounded-sm text-muted hover:text-ink hover:underline" onClick={close}>
                {t.overview.home}
              </button>
              <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-faint" />
              <DialogPrimitive.Title className="truncate text-sm font-medium">{title}</DialogPrimitive.Title>
            </div>
            <DialogPrimitive.Close className="icon-button -mr-2" aria-label={t.overview.close}>
              <XIcon aria-hidden="true" className="size-5" />
            </DialogPrimitive.Close>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-10 sm:px-6 lg:px-8">
            <Outlet />
            {/* The one-screen overview has no page footer on large screens: the data sources are credited here. */}
            <footer className="mt-10 hidden space-y-1 border-t border-rule pt-4 text-xs text-muted desk:block">
              <p>{t.footer.sources}</p>
              <p>{t.footer.delay}</p>
            </footer>
          </div>
        </DialogPrimitive.Content>
      </DialogPortal>
    </DialogPrimitive.Root>
  );
}
