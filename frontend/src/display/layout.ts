import { useEffect, useState } from 'react';

export type Orientation = 'portrait' | 'landscape';

/** Design canvases: every scene is laid out at these sizes and scaled to the real screen. */
export const CANVAS: Record<Orientation, { width: number; height: number }> = {
  portrait: { width: 720, height: 1280 },
  landscape: { width: 1280, height: 720 },
};

/**
 * Orientation from the screen's shape (the agent rotates the output), or a `?orientation=` override,
 * and the zoom that fits the design canvas to it: 720×1280 → 1, 1080×1920 → 1.5, 1920×1080 → 1.5.
 */
export function useDisplayLayout(forced: Orientation | null): { orientation: Orientation; zoom: number } {
  const measure = () => {
    const orientation: Orientation = forced ?? (window.innerWidth >= window.innerHeight ? 'landscape' : 'portrait');
    const canvas = CANVAS[orientation];
    return { orientation, zoom: Math.min(window.innerWidth / canvas.width, window.innerHeight / canvas.height) };
  };
  const [layout, setLayout] = useState(measure);
  useEffect(() => {
    const onResize = () => setLayout(measure());
    onResize();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
    // measure reads the forced orientation only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [forced]);
  return layout;
}
