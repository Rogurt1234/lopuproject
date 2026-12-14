import { useState } from "react";
import { useNews } from "../../api/queries";
import type { Category, Preferences, Region } from "../../api/types";
import { useCategoryName } from "../../world/category";
import { RegionTabs } from "./RegionTabs";
import { PanelFrame } from "../../components/PanelFrame";
import { QueryView } from "../../components/QueryView";
import { Skeleton, SkeletonLines } from "../../components/Skeleton";
import { useI18n } from "../../i18n/I18nProvider";
import { FilterChips } from "./FilterChips";
import { LeadStory } from "./LeadStory";
import { NewsRow } from "./NewsRow";
import { useTranslations } from "../../news/translation";
import { useNewsFilters } from "../../news/filters";
import { DASHBOARD_NEWS_LIMIT, matchesPrefs } from "../../news/feed";

const SHOWN = 10;
const SECONDARY = 3;
const FETCHED = DASHBOARD_NEWS_LIMIT;

/** At most six categories on the dashboard; the full set and the sources live on /uudised. */
const PANEL_CATEGORIES: Category[] = [
  "politics",
  "economy",
  "tech",
  "culture",
  "sport",
  "health",
];

export function NewsPanel({ prefs }: { prefs: Preferences }) {
  const { t } = useI18n();
  const categoryName = useCategoryName();
  const [region, setRegion] = useState<Region>();
  const [category, setCategory] = useState<Category>();
  const onlyTopic = prefs.topics.length === 1 ? prefs.topics[0] : undefined;
  const news = useNews({ region, category, topic: onlyTopic, limit: FETCHED });
  const filters = useNewsFilters();
  const translate = useTranslations(news.data?.items ?? []);

  return (
    <PanelFrame
      id="news"
      title={t.panels.news}
      more="/uudised"
      freshness={news.data}
    >
      <RegionTabs value={region} onChange={setRegion}>
        <div className="mb-4 space-y-2">
          <FilterChips
            label={t.news.categoryFilter}
            allLabel={t.news.allCategories}
            options={PANEL_CATEGORIES.map((id) => ({
              id,
              label: categoryName(id),
            }))}
            value={category}
            onChange={(value) =>
              setCategory(PANEL_CATEGORIES.find((id) => id === value))
            }
          />
        </div>
        <QueryView
          query={news}
          skeleton={<NewsSkeleton />}
          errorText={t.news.loadFailed}
        >
          {(data) => {
            // With a region or category chosen, the backend has already narrowed the list.
            const items = data.items
              .filter(
                (article) =>
                  matchesPrefs(article, prefs) && !filters.hidden(article),
              )
              .slice(0, SHOWN);
            const [lead, ...others] = items;
            if (!lead)
              return <p className="text-sm text-muted">{t.news.empty}</p>;
            // The lead column also carries a few stories with summaries; from md up the rest sit beside it. With few
            // stories the two columns share them, so the right one is never an empty column behind a rule.
            const secondaryCount =
              others.length > SECONDARY * 2
                ? SECONDARY
                : Math.floor(others.length / 2);
            const secondary = others.slice(0, secondaryCount);
            const rest = others.slice(secondaryCount);
            return (
              <div
                className={
                  rest.length > 0
                    ? "grid grid-cols-1 md:grid-cols-[1.15fr_1fr] md:divide-x md:divide-rule"
                    : ""
                }
              >
                <div className="min-w-0 md:pr-6">
                  <LeadStory article={lead} translation={translate(lead.id)} />
                  {secondary.length > 0 && (
                    <ul className="mt-4 divide-y divide-rule border-t border-rule">
                      {secondary.map((article) => (
                        <NewsRow
                          key={article.id}
                          article={article}
                          showSummary
                          translation={translate(article.id)}
                        />
                      ))}
                    </ul>
                  )}
                </div>
                {rest.length > 0 && (
                  <ul className="min-w-0 divide-y divide-rule border-t border-rule md:-mt-2.5 md:border-t-0 md:pl-6">
                    {rest.map((article) => (
                      <NewsRow
                        key={article.id}
                        article={article}
                        translation={translate(article.id)}
                      />
                    ))}
                  </ul>
                )}
              </div>
            );
          }}
        </QueryView>
      </RegionTabs>
    </PanelFrame>
  );
}

/** Shaped like the loaded panel (lead photo, headline, summary, list), so nothing jumps when it arrives. */
function NewsSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-[1.15fr_1fr]">
      <div className="space-y-3">
        <Skeleton className="hidden aspect-[3/2] w-full sm:block" />
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-8 w-full" />
        <Skeleton className="h-8 w-3/4" />
        <SkeletonLines count={3} />
        {Array.from({ length: 3 }, (_, index) => (
          <div key={index} className="space-y-2 border-t border-rule pt-3">
            <Skeleton className="h-3 w-28" />
            <Skeleton className="h-5 w-full" />
            <Skeleton className="h-4 w-5/6" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        ))}
      </div>
      <div className="space-y-6">
        {Array.from({ length: 7 }, (_, index) => (
          <div key={index} className="space-y-2">
            <Skeleton className="h-3 w-28" />
            <Skeleton className="h-5 w-full" />
            <Skeleton className="h-5 w-3/4" />
          </div>
        ))}
      </div>
    </div>
  );
}
