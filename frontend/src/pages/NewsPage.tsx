import { prefersReducedMotion } from "../lib/motion";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowUp } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  keys,
  useNewsFeed,
  useNewsHead,
  useNewsSources,
  useStories,
} from "../api/queries";
import {
  CATEGORY_IDS,
  type Category,
  type NewsSort,
  type Region,
} from "../api/types";
import { SourcePicker } from "../news/SourcePicker";
import { RegionTabs } from "../panels/news/RegionTabs";
import { useCategoryName } from "../world/category";
import { PageHeader } from "../components/PageHeader";
import { ErrorNote } from "../components/QueryView";
import { Skeleton } from "../components/Skeleton";
import { StaleNote } from "../components/StaleNote";
import { useI18n } from "../i18n/I18nProvider";
import { useNewsFilters } from "../news/filters";
import { StoryItem } from "../news/StoryItem";
import { useTranslations } from "../news/translation";
import { FilterChips } from "../panels/news/FilterChips";

const PAGE_SIZE = 20;
const isCategory = (value: string | null): value is Category =>
  CATEGORY_IDS.some((id) => id === value);

export function NewsPage() {
  const { t } = useI18n();
  const categoryName = useCategoryName();
  const client = useQueryClient();
  const [params, setParams] = useSearchParams();
  const sources = useNewsSources();
  // Several sources: ?allikad=a,b. The API filters by one source, so one goes to the server and
  // several narrow the loaded feed.
  const known = (id: string) =>
    !sources.data || sources.data.sources.some((item) => item.id === id);
  const chosenSources = (params.get("allikad") ?? params.get("allikas") ?? "")
    .split(",")
    .filter((id) => id && known(id));
  const source = chosenSources.length === 1 ? chosenSources[0] : undefined;
  const rawRegion = params.get("piirkond");
  const region: Region | undefined =
    rawRegion === "ee" || rawRegion === "world" ? rawRegion : undefined;
  const rawCategory = params.get("rubriik");
  const category = isCategory(rawCategory) ? rawCategory : undefined;
  const sort: NewsSort =
    params.get("jarjestus") === "uusimad" ? "latest" : "top";

  const feedParams = useMemo(
    () => ({ sort, source, region, category, limit: PAGE_SIZE }),
    [sort, source, region, category],
  );
  const feed = useNewsFeed(feedParams);
  const head = useNewsHead(feedParams, feed.isSuccess);
  const stories = useStories();
  const filters = useNewsFilters();
  const sentinel = useRef<HTMLDivElement>(null);
  const listTop = useRef<HTMLHeadingElement>(null);
  const [arrived, setArrived] = useState<Set<string>>(new Set());
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = feed;

  useEffect(() => {
    const node = sentinel.current;
    if (!node || !hasNextPage) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && !isFetchingNextPage)
          void fetchNextPage();
      },
      { rootMargin: "400px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage, region]);

  const setParam = (key: string, value: string | undefined) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  const loaded = feed.data?.pages.flatMap((page) => page.items) ?? [];
  const items =
    chosenSources.length > 1
      ? loaded.filter((item) => chosenSources.includes(item.source))
      : loaded;
  const translate = useTranslations(items);
  const first = feed.data?.pages[0];
  const storyById = useMemo(
    () =>
      new Map((stories.data?.stories ?? []).map((story) => [story.id, story])),
    [stories.data],
  );

  // Stories the reader hasn't got: in the latest head but not on screen, and newer than the oldest
  // item of the first page they loaded (so a re-ranked old story is not called new).
  const shownIds = new Set(items.map((item) => item.id));
  const oldestFirstPage = first?.items.reduce(
    (min, item) => (item.publishedAt < min ? item.publishedAt : min),
    "9999",
  );
  const fresh = (head.data?.items ?? []).filter(
    (item) =>
      !shownIds.has(item.id) &&
      !filters.hidden(item) &&
      oldestFirstPage !== undefined &&
      item.publishedAt > oldestFirstPage,
  );

  const showFresh = async () => {
    setArrived(new Set(fresh.map((item) => item.id)));
    listTop.current?.scrollIntoView({
      block: "start",
      behavior: prefersReducedMotion() ? "auto" : "smooth",
    });
    await client.resetQueries({
      queryKey: keys.newsFeed(feedParams),
      exact: true,
    });
    listTop.current?.focus({ preventScroll: true });
  };

  return (
    <div className="max-w-3xl">
      <PageHeader
        title={t.news.pageTitle}
        lead={t.news.pageLead(sources.data?.sources.length ?? 0)}
      />
      <div className="space-y-2 border-b border-rule py-4">
        <div
          role="group"
          aria-label={t.news.sortLabel}
          className="flex gap-1.5"
        >
          {(["top", "latest"] as const).map((value) => (
            <button
              key={value}
              type="button"
              className="chip"
              aria-pressed={sort === value}
              onClick={() =>
                setParam(
                  "jarjestus",
                  value === "latest" ? "uusimad" : undefined,
                )
              }
            >
              {value === "top" ? t.news.sortTop : t.news.sortLatest}
            </button>
          ))}
        </div>
      </div>
      <RegionTabs
        value={region}
        onChange={(value) => setParam("piirkond", value)}
      >
        <div className="space-y-2 border-b border-rule pb-4">
          <FilterChips
            label={t.news.categoryFilter}
            allLabel={t.news.allCategories}
            options={CATEGORY_IDS.map((id) => ({
              id,
              label: categoryName(id),
            }))}
            value={category}
            onChange={(value) => setParam("rubriik", value)}
          />
          <div className="flex flex-wrap items-center gap-2">
            <SourcePicker
              sources={(sources.data?.sources ?? []).filter(
                (item) => !region || item.region === region,
              )}
              value={chosenSources}
              onChange={(value) => {
                const next = new URLSearchParams(params);
                next.delete("allikas");
                if (value.length > 0) next.set("allikad", value.join(","));
                else next.delete("allikad");
                setParams(next, { replace: true });
              }}
            />
            {chosenSources.length > 1 && (
              <p className="text-xs text-muted">{t.news.sourcesPartial}</p>
            )}
          </div>
          {filters.isLocal && filters.filters.length > 0 && (
            <p className="text-xs text-muted">{t.news.filtersLocal}</p>
          )}
        </div>

        <h2
          ref={listTop}
          tabIndex={-1}
          className="sr-only scroll-mt-4 outline-none"
        >
          {sort === "top" ? t.news.sortTop : t.news.sortLatest}
        </h2>

        {/* Zero-height sticky rail: the pill floats over the list and never pushes content. */}
        <div className="sticky top-2 z-10 h-0">
          {fresh.length > 0 && (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => void showFresh()}
                aria-label={t.news.newStoriesLabel(fresh.length)}
                className="slide-in mt-2 inline-flex h-8 items-center gap-1.5 rounded-md bg-ink px-3 text-sm font-medium text-paper"
              >
                <ArrowUp aria-hidden="true" className="size-4" />
                {t.news.newStories(fresh.length)}
              </button>
            </div>
          )}
        </div>
        <p className="sr-only" aria-live="polite">
          {fresh.length > 0 ? t.news.newStories(fresh.length) : ""}
        </p>

        {first && (
          <div className="pt-3">
            <StaleNote updatedAt={first.updatedAt} stale={first.stale} />
          </div>
        )}

        {feed.isPending ? (
          <div className="space-y-5 py-4" role="status" aria-busy="true">
            {Array.from({ length: 8 }, (_, index) => (
              <div key={index} className="space-y-2">
                <Skeleton className="h-3 w-32" />
                <Skeleton className="h-5 w-full" />
                <Skeleton className="h-4 w-2/3" />
              </div>
            ))}
          </div>
        ) : feed.isError && items.length === 0 ? (
          <div className="py-4">
            <ErrorNote
              error={feed.error}
              text={t.news.loadFailed}
              onRetry={() => feed.refetch()}
            />
          </div>
        ) : items.length === 0 ? (
          <p className="py-6 text-muted">{t.news.empty}</p>
        ) : (
          <ul>
            {items.map((article) => (
              <StoryItem
                key={article.id}
                article={article}
                story={
                  article.storyId ? storyById.get(article.storyId) : undefined
                }
                hidden={filters.hidden(article)}
                arrived={arrived.has(article.id)}
                onHide={filters.add}
                translation={translate(article.id)}
              />
            ))}
          </ul>
        )}

        <div ref={sentinel} className="py-6">
          {feed.isFetchNextPageError ? (
            <ErrorNote error={feed.error} onRetry={() => fetchNextPage()} />
          ) : hasNextPage ? (
            <button
              type="button"
              className="button-quiet"
              disabled={isFetchingNextPage}
              onClick={() => fetchNextPage()}
            >
              {t.news.loadMore}
            </button>
          ) : (
            items.length > 0 && (
              <p className="text-sm text-muted">{t.news.end}</p>
            )
          )}
        </div>
      </RegionTabs>
    </div>
  );
}
