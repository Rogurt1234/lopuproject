import { lazy, Suspense } from 'react';
import { SkeletonLines } from '../components/Skeleton';
import type { StopPickerProps } from './StopPicker';

const load = () => import('./StopPickerModal');
const StopPickerModal = lazy(load);

/** Loads the map picker (MapLibre and the PMTiles reader) in idle time, on the step before it is needed. */
export function prefetchStopPicker(): void {
  const start = () => void load();
  if ('requestIdleCallback' in window) window.requestIdleCallback(start, { timeout: 4000 });
  else setTimeout(start, 1500);
}

/**
 * The stop picker as a full-screen dialog. Its code (the dialog primitive, the picker and MapLibre) loads only when it
 * opens, so the pages that offer it stay light; until then a skeleton holds the screen.
 */
export function StopPickerDialog(props: StopPickerProps & { open: boolean }) {
  const { open, ...picker } = props;
  if (!open) return null;
  return (
    <Suspense
      fallback={
        <div className="fixed inset-0 z-50 bg-paper p-6" role="status" aria-busy="true">
          <SkeletonLines count={6} />
        </div>
      }
    >
      <StopPickerModal {...picker} />
    </Suspense>
  );
}
