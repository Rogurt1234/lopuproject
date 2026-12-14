import { X } from 'lucide-react';
import { useId, useState, type FormEvent } from 'react';
import { api } from '../../api/endpoints';
import { useCatalog } from '../../api/queries';
import type { Region } from '../../api/types';
import { SkeletonLines } from '../../components/Skeleton';
import { useI18n } from '../../i18n/I18nProvider';
import { normalizeKeyword } from '../../news/filters';
import { Check, Group } from '../fields';
import { usePreferencesEditor } from '../PreferencesEditor';
import { localise } from '../../i18n/localise';

const REGIONS: Region[] = ['ee', 'world'];

export function NewsStep() {
  const { t, lang } = useI18n();
  const id = useId();
  const { sections, change } = usePreferencesEditor();
  const catalog = useCatalog('news', api.newsCatalog);
  const [keyword, setKeyword] = useState('');
  if (!sections) return null;
  if (catalog.isPending) return <SkeletonLines count={8} />;

  const news = sections.news;
  // regionBalance is the world share: 0 = only Estonia, 100 = only the world.
  const world = news.regionBalance;
  const toggleIn = (list: string[], value: string, on: boolean) =>
    on ? [...list.filter((item) => item !== value), value] : list.filter((item) => item !== value);

  const addMute = (raw: string) => {
    const word = normalizeKeyword(raw);
    if (word.length < 2 || word.length > 100 || news.mutedKeywords.includes(word)) return;
    change('news', { mutedKeywords: [...news.mutedKeywords, word] });
    setKeyword('');
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    addMute(keyword);
  };

  return (
    <div className="space-y-6">
      <div>
        <label htmlFor={`${id}-balance`} className="font-medium">
          {t.onboarding.news.balance}
        </label>
        <div className="mt-2 flex items-center gap-3">
          <span className="text-sm" aria-hidden="true">
            {t.onboarding.news.estonia}
          </span>
          <input
            id={`${id}-balance`}
            type="range"
            min={0}
            max={100}
            step={10}
            value={world}
            aria-valuetext={t.onboarding.news.balanceValue(100 - world, world)}
            onChange={(event) => change('news', { regionBalance: Number(event.target.value) })}
            className="h-2 flex-1 accent-[rgb(var(--accent))]"
          />
          <span className="text-sm" aria-hidden="true">
            {t.onboarding.news.world}
          </span>
        </div>
        <p className="mt-1 text-sm text-muted">{t.onboarding.news.balanceValue(100 - world, world)}</p>
      </div>

      <Group title={t.onboarding.news.categories} hint={t.onboarding.news.categoriesHint}>
        <div className="flex flex-wrap gap-1.5">
          {(catalog.data?.categories ?? []).map((category) => (
            <button
              key={category.id}
              type="button"
              className="chip"
              aria-pressed={news.categories.includes(category.id)}
              onClick={() =>
                change('news', { categories: toggleIn(news.categories, category.id, !news.categories.includes(category.id)) })
              }
            >
              {localise(category, 'name', lang)}
            </button>
          ))}
        </div>
      </Group>

      <Group title={t.onboarding.news.sources}>
        <div className="grid gap-6 sm:grid-cols-2">
          {REGIONS.map((region) => {
            const sources = (catalog.data?.sources ?? []).filter((source) => source.region === region);
            if (sources.length === 0) return null;
            return (
              <div key={region}>
                <p className="mb-2 text-sm text-muted">{t.onboarding.news.regions[region]}</p>
                <ul className="space-y-1.5">
                  {sources.map((source) => (
                    <li key={source.id}>
                      <Check
                        checked={news.sources.includes(source.id)}
                        onChange={(on) => change('news', { sources: toggleIn(news.sources, source.id, on) })}
                      >
                        {source.name}
                        <span className="ml-2 text-xs text-muted">{t.onboarding.news.perDay(source.articlesPerDay)}</span>
                      </Check>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </Group>

      <Group title={t.onboarding.news.mute} hint={t.onboarding.news.muteHint}>
        <form onSubmit={submit} className="flex max-w-sm gap-2">
          <label htmlFor={`${id}-mute`} className="sr-only">
            {t.onboarding.news.mute}
          </label>
          <input
            id={`${id}-mute`}
            className="field"
            value={keyword}
            maxLength={100}
            onChange={(event) => setKeyword(event.target.value)}
          />
          <button type="submit" className="button-quiet h-10" disabled={keyword.trim().length < 2}>
            {t.onboarding.news.muteAdd}
          </button>
        </form>
        {news.mutedKeywords.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-1.5">
            {news.mutedKeywords.map((word) => (
              <li key={word} className="flex h-8 items-center gap-1 border border-rule pl-2.5 text-sm">
                {word}
                <button
                  type="button"
                  className="inline-flex size-7 items-center justify-center text-muted hover:text-ink"
                  aria-label={t.onboarding.news.removeMute(word)}
                  onClick={() => change('news', { mutedKeywords: news.mutedKeywords.filter((item) => item !== word) })}
                >
                  <X aria-hidden="true" className="size-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
        {(catalog.data?.suggestedMutedTopics.length ?? 0) > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5 text-sm">
            <span className="text-muted">{t.onboarding.news.suggestions}</span>
            {catalog.data?.suggestedMutedTopics
              .filter((topic) => !news.mutedKeywords.includes(topic.keyword))
              .slice(0, 6)
              .map((topic) => (
                <button key={topic.keyword} type="button" className="chip h-7" onClick={() => addMute(topic.keyword)}>
                  + {topic.keyword}
                </button>
              ))}
          </div>
        )}
      </Group>
    </div>
  );
}
