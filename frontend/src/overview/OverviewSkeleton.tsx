import { Skeleton } from '../components/Skeleton';

/** The overview's shape while its modules load: the same boxes, so nothing moves when they arrive. */
export function OverviewSkeleton() {
  return (
    <div className="flex flex-col gap-3 py-3 desk:h-full desk:py-0" role="status" aria-busy="true">
      <div className="flex flex-col gap-3 desk:min-h-0 desk:flex-[2.2] desk:flex-row">
        <Skeleton className="h-[34rem] rounded-xl desk:h-auto desk:w-[34%] desk:shrink-0" />
        <div className="flex min-w-0 flex-col gap-3 desk:min-h-0 desk:flex-1">
          <div className="grid gap-3 md:grid-cols-2 desk:min-h-0 desk:flex-1">
            <Skeleton className="h-[22rem] rounded-xl desk:h-auto" />
            <Skeleton className="h-[15rem] rounded-xl sm:h-[20rem] desk:h-auto" />
          </div>
          <Skeleton className="h-[29.5rem] rounded-xl sm:h-[19rem] desk:h-auto desk:min-h-0 desk:flex-1" />
        </div>
      </div>
      <div className="grid gap-3 md:grid-cols-2 desk:flex desk:min-h-[15.5rem] desk:flex-1">
        <Skeleton className="h-[19rem] rounded-xl md:col-span-2 desk:h-auto desk:flex-[1.7]" />
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} className="h-[16rem] rounded-xl desk:h-auto desk:flex-1" />
        ))}
      </div>
    </div>
  );
}
