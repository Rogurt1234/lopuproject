import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '../api/endpoints';
import { ErrorNote } from '../components/QueryView';
import { SkeletonLines } from '../components/Skeleton';
import { useI18n } from '../i18n/I18nProvider';

const OUTLETS_SHOWN = 8;
const HEADLINES_SHOWN = 2;

/**
 * A story across outlets: two or three exact sentences taken from the sources (each linked to its outlet), then who
 * reported it and when, with their own headlines. Counts describe where publishers are based; no outlet is ranked,
 * coloured or called faster or more reliable.
 */
export function StoryDetail({ storyId }: { storyId: string }) {
  return (
    <div className="grid gap-6 border-b border-rule py-4 lg:grid-cols-2">
      <Summary storyId={storyId} />
      <Coverage storyId={storyId} />
    </div>
  );
}

function Summary({ storyId }: { storyId: string }) {
  const { t, lang, fmt } = useI18n();
  const summary = useQuery({ queryKey: ['story-summary', storyId, lang], queryFn: () => api.storySummary(storyId), staleTime: 10 * 60_000 });
  return (
    <section aria-labelledby={`${storyId}-summary`}>
      <h3 id={`${storyId}-summary`} className="font-serif text-lg font-semibold">
        {t.story.summaryTitle}
      </h3>
      {summary.isPending && <SkeletonLines count={3} />}
      {summary.isError && <ErrorNote error={summary.error} onRetry={() => summary.refetch()} />}
      {summary.data &&
        (summary.data.available && summary.data.sentences.length > 0 ? (
          <>
            <ol className="mt-2 space-y-3">
              {summary.data.sentences.map((sentence) => (
                <li key={`${sentence.articleId}-${sentence.start}`} className="border-l-2 border-rule pl-3">
                  {/* Quoted as published; another language stays in its own language and is marked. */}
                  <q lang={sentence.language ?? undefined} className="block font-serif text-[15px] leading-snug">
                    {sentence.text}
                  </q>
                  <p className="mt-1 text-xs text-muted">
                    <a href={sentence.url} target="_blank" rel="noreferrer" className="text-accent underline">
                      {sentence.sourceName}
                    </a>
                    {' · '}
                    <time dateTime={sentence.publishedAt}>{fmt.stamp(sentence.publishedAt)}</time>
                    {sentence.language && sentence.language !== lang && ` · ${sentence.language.toUpperCase()}`}
                  </p>
                </li>
              ))}
            </ol>
            {summary.data.selectionTruncated && <p className="mt-2 text-xs text-muted">{t.story.truncated}</p>}
          </>
        ) : (
          <p className="mt-2 text-sm text-muted">
            {summary.data.reason === 'INSUFFICIENT_OUTLETS' ? t.story.fewOutlets : t.story.fewSentences}
          </p>
        ))}
      {summary.data && <p className="mt-3 text-xs text-muted">{summary.data.notice[lang]}</p>}
    </section>
  );
}

function Coverage({ storyId }: { storyId: string }) {
  const { t, lang, fmt } = useI18n();
  const coverage = useQuery({ queryKey: ['story-coverage', storyId], queryFn: () => api.storyCoverage(storyId), staleTime: 10 * 60_000 });
  const data = coverage.data;
  const [all, setAll] = useState(false);
  const outlets = data ? (all ? data.outlets : data.outlets.slice(0, OUTLETS_SHOWN)) : [];
  return (
    <section aria-labelledby={`${storyId}-coverage`}>
      <h3 id={`${storyId}-coverage`} className="font-serif text-lg font-semibold">
        {t.story.coverageTitle}
      </h3>
      {coverage.isPending && <SkeletonLines count={4} />}
      {coverage.isError && <ErrorNote error={coverage.error} onRetry={() => coverage.refetch()} />}
      {data && (
        <>
          <p className="mt-1 text-sm text-muted">
            {t.story.coverageLead(data.outletCount, fmt.stamp(data.firstReportedAt), fmt.stamp(data.latestReportedAt))}
          </p>
          <ul className="mt-2 divide-y divide-rule border-y border-rule">
            {outlets.map((outlet) => (
              <li key={outlet.id} className="py-2">
                <p className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
                  <span className="font-medium">{outlet.name}</span>
                  <span className="text-xs tabular-nums text-muted">
                    {outlet.firstReportedEstimated ? t.story.estimated(fmt.stamp(outlet.firstReportedAt)) : fmt.stamp(outlet.firstReportedAt)}
                  </span>
                </p>
                <ul className="mt-1 space-y-1">
                  {outlet.headlines.slice(0, HEADLINES_SHOWN).map((headline) => (
                    <li key={headline.articleId} className="text-sm leading-snug">
                      <a href={headline.url} target="_blank" rel="noreferrer" lang={headline.language ?? undefined} className="hover:underline">
                        {headline.title}
                      </a>
                    </li>
                  ))}
                </ul>
                {(outlet.headlinesTruncated || outlet.headlines.length > HEADLINES_SHOWN) && (
                  <p className="text-xs text-muted">{t.story.moreHeadlines}</p>
                )}
              </li>
            ))}
          </ul>
          {data.outlets.length > outlets.length && (
            <button type="button" className="button-quiet mt-2" onClick={() => setAll(true)}>
              {t.story.showAll(data.outlets.length)}
            </button>
          )}
          <p className="mt-2 text-xs text-muted">
            <span className="font-medium text-ink">{t.story.regionsTitle}: </span>
            {data.regions
              .filter((region) => region.outletCount > 0)
              .map((region) => `${region.name[lang]} ${region.outletCount}`)
              .join(' · ')}
          </p>
          <p className="mt-2 text-xs text-muted">{data.notice[lang]}</p>
          <p className="mt-1 text-xs text-muted">
            {t.story.regionCredit}{' '}
            <a href={data.attribution.url} target="_blank" rel="noreferrer" className="underline">
              {data.attribution.name}
            </a>{' '}
            (
            <a href={data.attribution.licenseUrl} target="_blank" rel="noreferrer" className="underline">
              {data.attribution.license}
            </a>
            )
          </p>
        </>
      )}
    </section>
  );
}
