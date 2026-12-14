import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Skeleton } from '../../components/Skeleton';
import { PendingHold } from '../../stage/prepare';
import type { ElectricityChartProps } from './ElectricityChart';

// The chart library is the largest dependency: load it separately, and only when the chart is about
// to scroll into view, so it never delays the first screen.
const Chart = lazy(() =>
  import('./ElectricityChart').then((module) => ({
    default: module.ElectricityChart,
  })),
);

export function ElectricityChart(props: ElectricityChartProps) {
  const holder = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const element = holder.current;
    if (!element || near) return undefined;
    if (typeof IntersectionObserver === 'undefined') {
      setNear(true);
      return undefined;
    }
    const observer = new IntersectionObserver(([entry]) => entry?.isIntersecting && setNear(true), { rootMargin: '300px' });
    observer.observe(element);
    return () => observer.disconnect();
  }, [near]);
  // On the wall the scene waits for the chart instead of showing the placeholder.
  const placeholder = (
    <>
      <PendingHold />
      <Skeleton className="w-full" style={{ height: (props.height ?? 180) + 28 }} />
    </>
  );
  return (
    <div ref={holder}>
      {near ? (
        <Suspense fallback={placeholder}>
          <Chart {...props} />
        </Suspense>
      ) : (
        placeholder
      )}
    </div>
  );
}
