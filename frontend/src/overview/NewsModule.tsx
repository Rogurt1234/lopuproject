import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useEvents, useNews } from '../api/queries';
import type { Article, Preferences } from '../api/types';
import { QueryView } from '../components/QueryView';
import { Skeleton } from '../components/Skeleton';
import { useI18n } from '../i18n/I18nProvider';
import { useReducedMotion } from '../lib/motion';
import { useMediaQuery } from '../lib/useMediaQuery';
import { useNewsFilters } from '../news/filters';
import { DASHBOARD_NEWS_LIMIT, matchesPrefs, rankDashboardNews } from '../news/feed';
import type { StageItem } from '../stage/playlist';
import { FitLines, StageImage } from '../stage/prepare';
import { SceneStage, type StageControls } from '../stage/SceneStage';
import { ModuleCard } from './ModuleCard';
import { MODULE_PATH } from './modules';
import { Paged } from './Paged';
import { useCovered } from './covered';

/** Stories that rotate in the lead; the rest are the list below it. */
const ROTATING = 6;
const PHOTO_DECODE_MS = 2000;

type Story = StageItem & { article: Article };

/** Time on screen from the words to read: about 3.5 words a second plus a moment to look, 7–18 s. */
export function readingTimeMs(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.round(Math.min(18_000, Math.max(7_000, 2_500 + (words / 3.5) * 1000)));
}

export function NewsModule({ prefs, onLeadChange, className = '' }: {
  prefs: Preferences;
  onLeadChange: (article: Article | null) => void;
  className?: string;
}) {
  const { t, lang } = useI18n();
  const news = useNews({ limit: DASHBOARD_NEWS_LIMIT });
  const events = useEvents();
  const filters = useNewsFilters();
  return (
    <ModuleCard id="news" title={t.overview.modules.news} to={MODULE_PATH.news} className={className} bodyClassName="flex flex-col">
      <QueryView query={news} skeleton={<NewsSkeleton />} errorText={t.news.loadFailed}>
        {(data) => {
          const visible = data.items.filter((article) => matchesPrefs(article, prefs) && !filters.hidden(article));
          const items = rankDashboardNews(visible, events.data?.events ?? [], lang);
          if (items.length === 0) return <p className="text-sm text-muted">{t.news.empty}</p>;
          return <NewsBody items={items} onLeadChange={onLeadChange} />;
        }}
      </QueryView>
    </ModuleCard>
  );
}

function NewsBody({ items, onLeadChange }: { items: Article[]; onLeadChange: (article: Article | null) => void }) {
  const { t, fmt } = useI18n();
  const reduced = useReducedMotion();
  const [pauseChoice, setPauseChoice] = useState<boolean | null>(null);
  const paused = pauseChoice ?? reduced;
  const controls = useRef<StageControls | null>(null);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const covered = useCovered();
  useLayoutEffect(() => () => onLeadChange(null), [onLeadChange]);
  const ids = items.map((item) => item.id).join('|');
  // A new list only when the stories change, so the stage keeps its place on a refetch.
  const stories = useMemo<Story[]>(
    () =>
      items.slice(0, ROTATING).map((article) => ({
        id: article.id,
        article,
        group: article.imageUrl ? 'photo' : 'text',
        dwellMs: readingTimeMs(`${article.title} ${article.summary ?? ''}`),
      })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ids],
  );
  const rest = items.slice(ROTATING);
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div
        className="relative flex min-h-0 flex-[3] flex-col"
        onPointerEnter={() => setHovered(true)}
        onPointerLeave={() => setHovered(false)}
        onFocus={() => setFocused(true)}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(false);
        }}
      >
        <SceneStage
          items={stories}
          style={reduced ? 'reduced' : 'calm'}
          animateFirst={false}
          held={paused || hovered || focused || covered}
          label={t.now.label}
          className="h-full"
          controls={controls}
          fallback={<LeadSkeleton />}
          onReveal={(story) => onLeadChange(story.article)}
          imagesOf={(story) => (story.article.imageUrl ? [story.article.imageUrl] : [])}
          render={(story) => <StoryScene article={story.article} />}
          progress={{
            className: 'flex items-center gap-2 pt-2',
            aside: stories.length > 1 && (
              <div className="flex items-center" data-no-open>
                <button type="button" className="icon-button size-7" aria-label={t.now.previous} onClick={() => controls.current?.step(-1)}>
                  <ChevronLeft aria-hidden="true" className="size-4" />
                </button>
                <button type="button" className="icon-button size-7" aria-label={paused ? t.now.play : t.now.pause} onClick={() => setPauseChoice(!paused)}>
                  {paused ? <Play aria-hidden="true" className="size-3.5" /> : <Pause aria-hidden="true" className="size-3.5" />}
                </button>
                <button type="button" className="icon-button size-7" aria-label={t.now.next} onClick={() => controls.current?.step(1)}>
                  <ChevronRight aria-hidden="true" className="size-4" />
                </button>
              </div>
            ),
          }}
        />
      </div>
      {rest.length > 0 && (
        <div className="flex min-h-[6.5rem] flex-[1.2] flex-col border-t border-rule pt-2">
          <p className="eyebrow mb-1 shrink-0">{t.overview.upNext}</p>
          <Paged
            items={rest}
            keyOf={(article) => article.id}
            rowHeight={44}
            label={t.overview.upNext}
            render={(article) => (
              <a href={article.url} target="_blank" rel="noopener noreferrer" className="flex h-full flex-col justify-center hover:underline">
                <span className="text-xs text-muted">
                  <time dateTime={article.publishedAt}>{fmt.stamp(article.publishedAt)}</time> · {article.sourceName}
                </span>
                <span className="truncate font-serif text-[15px] font-medium leading-snug">{article.title}</span>
              </a>
            )}
          />
        </div>
      )}
    </div>
  );
}

/**
 * One story on the stage. With a photo: the photo above, the headline and summary below. Without one: a text-only
 * layout with a larger headline (never an empty grey box). Both are prepared in the hidden layer before they show.
 */
function StoryScene({ article }: { article: Article }) {
  const { fmt } = useI18n();
  const compact = useMediaQuery('(min-width: 1366px) and (max-height: 849px)');
  const [photoFailed, setPhotoFailed] = useState(false);
  const photo = article.imageUrl && !photoFailed ? article.imageUrl : null;
  const label = (
    <p data-ch="label" className="text-xs text-muted">
      <time dateTime={article.publishedAt}>{fmt.stamp(article.publishedAt)}</time> · {article.sourceName}
    </p>
  );
  const headline = (
    <a href={article.url} target="_blank" rel="noopener noreferrer" aria-label={article.title} className="block hover:underline">
      <FitLines
        as="span"
        role="headline"
        text={article.title}
        sizes={photo ? [26, 23, 20, 18] : [34, 30, 26, 22]}
        lines={photo ? (compact ? 2 : 3) : (compact ? 3 : 4)}
        className="block font-serif font-semibold leading-[1.15] tracking-tight [text-wrap:balance]"
      />
    </a>
  );
  // Under a photo on a phone the summary gives way, so the photo keeps a real size.
  const summary = article.summary ? (
    <FitLines role="summary" text={article.summary} sizes={[15, 14]} lines={photo || compact ? 2 : 5} className={`text-ink/80 [text-wrap:pretty] ${photo ? 'hidden [@media(min-width:900px)_and_(min-height:850px)]:block' : ''}`} />
  ) : null;
  if (!photo) {
    return (
      <article className="flex h-full flex-col justify-center gap-3 pr-2">
        {label}
        <h3>{headline}</h3>
        {summary}
      </article>
    );
  }
  return (
    <article className="grid h-full grid-rows-[minmax(2.5rem,1fr)_auto] gap-2">
      <div className="min-h-0 overflow-hidden rounded-lg bg-sunken">
        <StageImage src={photo} width={600} height={400} decodeTimeoutMs={PHOTO_DECODE_MS} className="h-full w-full object-cover" onFailed={() => setPhotoFailed(true)} />
      </div>
      <div className="flex min-w-0 flex-col gap-1.5">
        {label}
        <h3>{headline}</h3>
        {summary}
      </div>
    </article>
  );
}

/** The same shape as the loaded module: a photo, a headline, a few rows. */
function NewsSkeleton() {
  return (
    <div className="flex h-full flex-col gap-3">
      <LeadSkeleton />
      <div className="mt-2 space-y-3">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-5/6" />
      </div>
    </div>
  );
}

function LeadSkeleton() {
  return (
    <div className="flex min-h-0 flex-[3] flex-col gap-2">
      <Skeleton className="min-h-16 flex-1 rounded-lg" />
      <Skeleton className="h-3 w-28" />
      <Skeleton className="h-5 w-full" />
      <Skeleton className="h-5 w-3/4" />
    </div>
  );
}
