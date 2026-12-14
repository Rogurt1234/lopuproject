import { useInfiniteQuery } from '@tanstack/react-query';
import { api } from '../api/endpoints';
import { PageHeader } from '../components/PageHeader';
import { ErrorNote } from '../components/QueryView';
import { SkeletonLines } from '../components/Skeleton';
import { StaleNote } from '../components/StaleNote';
import { useI18n } from '../i18n/I18nProvider';

/** "Mis on uut": published release notes, newest first, as authored in each language (plain text). */
export default function ReleasesPage() {
  const { t, lang, fmt } = useI18n();
  const releases = useInfiniteQuery({
    queryKey: ['releases'],
    queryFn: ({ pageParam }) => api.releases(pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    staleTime: 30 * 60_000,
  });
  const items = releases.data?.pages.flatMap((page) => page.releases) ?? [];
  const last = releases.data?.pages.at(-1);

  return (
    <div className="max-w-3xl">
      <PageHeader title={t.releases.title} lead={t.releases.lead} />
      {releases.isPending && <SkeletonLines count={8} />}
      {releases.isError && items.length === 0 && <ErrorNote error={releases.error} onRetry={() => releases.refetch()} />}
      {releases.isSuccess && items.length === 0 && <p className="py-6 text-muted">{t.releases.empty}</p>}
      <ol className="divide-y divide-rule">
        {items.map((release) => (
          <li key={release.id} className="py-6">
            <p className="text-xs text-muted">
              <span className="font-medium text-ink tabular-nums">{release.version}</span> ·{' '}
              <time dateTime={release.publishedAt}>{fmt.stamp(release.publishedAt)}</time>
            </p>
            <h2 className="mt-1 font-serif text-2xl font-semibold">{release.title[lang]}</h2>
            <ul className="mt-3 list-disc space-y-1 pl-5">
              {release.notes[lang].map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
      {releases.hasNextPage && (
        <button type="button" className="button-quiet h-11" disabled={releases.isFetchingNextPage} onClick={() => void releases.fetchNextPage()}>
          {t.releases.more}
        </button>
      )}
      {last && (
        <div className="mt-6">
          <StaleNote updatedAt={last.updatedAt} stale={last.stale} />
        </div>
      )}
    </div>
  );
}
