import { useId, useState } from 'react';
import type { Article, NewsFilterKind, Story } from '../api/types';
import { useI18n } from '../i18n/I18nProvider';
import { SaveButton } from '../panels/news/SaveButton';
import { categoryLabel } from '../world/category';
import { ShowLessMenu } from './ShowLessMenu';
import { ReportButton } from './ReportButton';
import { StoryDetail } from './StoryDetail';
import { OfficialMark, TranslatedTitle, type ArticleTranslation } from './translation';

/** "BBC World" → BBC, "Al Jazeera" → AJ, "France 24" → F24, "The Verge" → V. */
export function outletInitials(name: string): string {
  const words = name.replace(/^the\s+/i, '').split(/\s+/).filter(Boolean);
  const [first = '', second] = words;
  if (/^[A-Z0-9]{2,4}$/.test(first)) return first;
  if (second && /^\d+$/.test(second)) return `${first.charAt(0)}${second}`;
  return (first.charAt(0) + (second && /^[A-Z]/.test(second) ? second.charAt(0) : '')).toUpperCase();
}

const VERSIONS_SHOWN = 6;

const byStorySource = (articles: Article[]) => {
  const seen = new Set<string>();
  return articles.filter((article) => !seen.has(article.source) && seen.add(article.source));
};

function OutletMarks({ articles }: { articles: Article[] }) {
  const outlets = byStorySource(articles);
  return (
    <span aria-hidden="true" className="flex -space-x-1">
      {outlets.slice(0, 4).map((article) => (
        <span
          key={article.source}
          title={article.sourceName}
          className="inline-flex h-5 min-w-5 items-center justify-center border border-paper bg-ink px-1 text-[10px] font-semibold leading-none text-paper"
        >
          {outletInitials(article.sourceName)}
        </span>
      ))}
    </span>
  );
}

type Props = {
  article: Article;
  story: Story | undefined;
  hidden: boolean;
  arrived: boolean;
  onHide: (kind: NewsFilterKind, value: string) => Promise<void>;
  translation?: ArticleTranslation | null;
};

/** A feed story: outlets covering it, its versions side by side on request, and "show less". */
export function StoryItem({ article, story, hidden, arrived, onHide, translation = null }: Props) {
  const { t, fmt } = useI18n();
  const id = useId();
  const [expanded, setExpanded] = useState(false);
  const [allVersions, setAllVersions] = useState(false);
  // Hidden before it was ever shown: skip the exit animation.
  const [gone, setGone] = useState(hidden);
  if (hidden && gone) return null;

  // One version per outlet (its first article); a broad cluster shows six until the reader asks for all.
  const versions = story && story.outletCount >= 2 ? byStorySource(story.articles) : [];
  const shownVersions = allVersions ? versions : versions.slice(0, VERSIONS_SHOWN);
  return (
    <li
      className={`leave ${arrived ? 'slide-in' : ''}`}
      data-gone={hidden}
      aria-hidden={hidden || undefined}
      onTransitionEnd={(event) => {
        if (hidden && event.target === event.currentTarget) setGone(true);
      }}
    >
      <div>
        <article className="flex gap-3 border-b border-rule py-3">
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-x-1.5 text-xs text-muted">
              <time dateTime={article.publishedAt}>{fmt.stamp(article.publishedAt)}</time>
              <span aria-hidden="true">·</span>
              <span>{article.sourceName}</span>
              <OfficialMark article={article} />
              <span aria-hidden="true">·</span>
              <span>{categoryLabel(article.category, t)}</span>
            </p>
            <h2 className="mt-0.5 font-serif text-[19px] font-medium leading-snug">
              <TranslatedTitle article={article} translation={translation} />
            </h2>
            {(translation?.summary || article.summary) && (
              <p className="mt-1 line-clamp-2 text-sm text-muted">{translation?.summary || article.summary}</p>
            )}
            {story && versions.length > 1 && (
              <button
                type="button"
                aria-expanded={expanded}
                aria-controls={`${id}-versions`}
                onClick={() => setExpanded((value) => !value)}
                className="mt-2 inline-flex items-center gap-2 text-xs font-medium text-ink hover:underline"
              >
                <OutletMarks articles={versions} />
                {t.news.outlets(story.outletCount)}
                <span className="sr-only">
                  , {expanded ? t.news.hideVersions : t.news.showVersions(story.outletCount)}
                </span>
                <span aria-hidden="true" className="text-muted">
                  {expanded ? '▴' : '▾'}
                </span>
              </button>
            )}
          </div>
          <div className="flex shrink-0 flex-col items-center">
            <SaveButton article={article} />
            <ShowLessMenu article={article} onHide={onHide} />
            <ReportButton article={article} />
          </div>
        </article>
        {expanded && (
          <section
            id={`${id}-versions`}
            aria-label={t.news.versionsTitle}
            className="slide-in grid grid-cols-1 gap-px border-b border-rule bg-rule sm:grid-cols-2 lg:grid-cols-3"
          >
            {shownVersions.map((version) => (
              <article key={version.id} className="bg-paper p-3">
                <p className="flex items-center gap-1.5 text-xs text-muted">
                  <span className="inline-flex h-5 min-w-5 items-center justify-center bg-ink px-1 text-[10px] font-semibold text-paper">
                    {outletInitials(version.sourceName)}
                  </span>
                  <span className="font-medium text-ink">{version.sourceName}</span>
                  <span aria-hidden="true">·</span>
                  <time dateTime={version.publishedAt}>{fmt.stamp(version.publishedAt)}</time>
                </p>
                <h3 className="mt-1 font-serif text-[15px] font-medium leading-snug">
                  <a href={version.url} target="_blank" rel="noreferrer" className="hover:underline">
                    {version.title}
                  </a>
                </h3>
                {version.summary && <p className="mt-1 line-clamp-3 text-xs text-muted">{version.summary}</p>}
              </article>
            ))}
          </section>
        )}
        {expanded && versions.length > shownVersions.length && (
          <button type="button" className="button-quiet mt-2" onClick={() => setAllVersions(true)}>
            {t.story.showAll(versions.length)}
          </button>
        )}
        {expanded && story && <StoryDetail storyId={story.id} />}
      </div>
    </li>
  );
}
