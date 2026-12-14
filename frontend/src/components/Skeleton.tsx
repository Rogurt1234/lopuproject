import type { CSSProperties } from 'react';

type Props = { className?: string; style?: CSSProperties };

/** A grey block standing in for content that is still loading. */
export function Skeleton({ className = '', style }: Props) {
  return <span aria-hidden="true" style={style} className={`block bg-rule/70 skeleton-pulse ${className}`} />;
}

/** Several text-line skeletons stacked like a list. */
export function SkeletonLines({ count, className = 'h-4' }: { count: number; className?: string }) {
  return (
    <div className="space-y-3" aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <Skeleton key={index} className={`${className} ${index % 3 === 2 ? 'w-2/3' : 'w-full'}`} />
      ))}
    </div>
  );
}
