import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
} from '@tanstack/react-query';
import { api, type NewsParams } from './endpoints';
import type {
  Article,
  Day,
  ElectricityResponse,
  Language,
  MarketRange,
  NewsResponse,
  SavedResponse,
  SymbolNewsResponse,
  Universe,
  MarketIndex,
} from './types';
import { tallinnHour } from '../i18n/format';
import { useAuth } from '../auth/AuthProvider';
import { useI18n } from '../i18n/I18nProvider';

const MINUTE = 60_000;

/** Milliseconds until one minute past the next full hour, after the backend's hourly price refresh. */
function untilNextHour(): number {
  const now = new Date();
  const next = new Date(now);
  next.setMinutes(1, 0, 0);
  if (next <= now) next.setHours(next.getHours() + 1);
  return next.getTime() - now.getTime();
}

export const keys = {
  dashboard: ['dashboard'] as const,
  news: (params: NewsParams) => ['news', params] as const,
  newsFeed: (params: NewsParams) => ['news-feed', params] as const,
  newsSources: ['news-sources'] as const,
  weather: (city: string) => ['weather', city] as const,
  cities: ['cities'] as const,
  // Final prices belong to a person's package: the identity is part of the key.
  electricity: (day: Day, who: string) => ['electricity', day, who] as const,
  electricityWindow: (hours: number, day: Day, who: string) => ['electricity-window', day, hours, who] as const,
  markets: (symbols: string[]) => ['markets', symbols.join(',')] as const,
  currency: ['currency'] as const,
  nameday: (date: string) => ['nameday', date] as const,
  saved: ['saved'] as const,
  newsHead: (params: NewsParams) => ['news-head', params] as const,
  stories: ['stories'] as const,
  newsFilters: ['news-filters'] as const,
  // Place names are localised by the backend, so the language is part of the key.
  events: (language: Language) => ['events', language] as const,
  briefing: (id: string, language: Language) => ['briefing', id, language] as const,
  search: (q: string) => ['instrument-search', q] as const,
  candles: (symbol: string, range: MarketRange) => ['candles', symbol, range] as const,
  heatmap: (universe: Universe, language: Language) => ['heatmap', universe, language] as const,
  movers: (universe: Universe) => ['movers', universe] as const,
  symbolNews: (symbol: string) => ['symbol-news', symbol] as const,
  profile: (symbol: string, language: Language) => ['profile', symbol, language] as const,
  whatIf: (symbol: string, amount: number, date: string) => ['whatif', symbol, amount, date] as const,
  onboarding: ['onboarding'] as const,
  catalog: (name: string) => ['catalog', name] as const,
};

/**
 * News for a panel. A filter change keeps the previous list on screen while the new one loads.
 */
export function useNews(params: NewsParams) {
  return useQuery({
    queryKey: keys.news(params),
    queryFn: ({ signal }) => api.news(params, signal),
    refetchInterval: 10 * MINUTE,
    staleTime: 5 * MINUTE,
    placeholderData: keepPreviousData,
  });
}

export function useNewsFeed(params: Omit<NewsParams, 'cursor'>) {
  return useInfiniteQuery({
    queryKey: keys.newsFeed(params),
    queryFn: ({ pageParam, signal }) => api.news({ ...params, cursor: pageParam }, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    // The reader's list never reorders by itself; fresh stories arrive via useNewsHead and a pill.
    staleTime: Infinity,
    // Changing a filter keeps the current list visible until the new one arrives.
    placeholderData: keepPreviousData,
    refetchOnWindowFocus: false,
  });
}

/** The first page of a feed, polled and nudged by the stream, to count stories the reader hasn't seen. */
export function useNewsHead(params: Omit<NewsParams, 'cursor'>, enabled = true) {
  return useQuery({
    queryKey: keys.newsHead(params),
    queryFn: ({ signal }) => api.news(params, signal),
    enabled,
    refetchInterval: 10 * MINUTE,
    refetchIntervalInBackground: false,
    staleTime: MINUTE,
  });
}

export function useStories() {
  return useQuery({
    queryKey: keys.stories,
    queryFn: () => api.stories(100),
    refetchInterval: 10 * MINUTE,
    staleTime: 5 * MINUTE,
  });
}

export function useEvents() {
  const { lang } = useI18n();
  return useQuery({
    queryKey: keys.events(lang),
    queryFn: () => api.events({ limit: 100, language: lang }),
    refetchInterval: 10 * MINUTE,
    staleTime: 5 * MINUTE,
  });
}

export function useBriefing(id: string | undefined, language: Language) {
  return useQuery({
    queryKey: keys.briefing(id ?? '', language),
    queryFn: () => api.briefing(id ?? '', language),
    enabled: Boolean(id),
    staleTime: 5 * MINUTE,
  });
}

export function useInstrumentSearch(q: string) {
  return useQuery({
    queryKey: keys.search(q),
    queryFn: ({ signal }) => api.searchInstruments(q, signal),
    enabled: q.trim().length > 0,
    staleTime: 30 * MINUTE,
    placeholderData: (previous) => previous,
  });
}

export function useCandles(symbol: string, range: MarketRange) {
  const intraday = range === '1D' || range === '5D';
  return useQuery({
    queryKey: keys.candles(symbol, range),
    queryFn: () => api.candles(symbol, range),
    refetchInterval: intraday ? MINUTE : false,
    refetchIntervalInBackground: false,
    staleTime: intraday ? MINUTE : 30 * MINUTE,
    placeholderData: (previous, query) => (query?.queryKey[1] === symbol ? previous : undefined),
  });
}

export function useHeatmap(universe: Universe) {
  const { lang } = useI18n();
  return useQuery({
    queryKey: keys.heatmap(universe, lang),
    queryFn: () => api.heatmap(universe, lang),
    refetchInterval: 5 * MINUTE,
    refetchIntervalInBackground: false,
    staleTime: 4 * MINUTE,
  });
}

export function useIndexHeatmap(index: MarketIndex) {
  const { lang } = useI18n();
  return useQuery({
    queryKey: ['index-heatmap', index, lang],
    queryFn: () => api.indexHeatmap(index, lang),
    refetchInterval: (query) => index === 'omxt' && !query.state.data?.available ? 10_000 : 5 * MINUTE,
    refetchIntervalInBackground: false,
    staleTime: 4 * MINUTE,
  });
}

export function useMovers(universe: Universe) {
  return useQuery({
    queryKey: keys.movers(universe),
    queryFn: () => api.movers(universe, 10),
    refetchInterval: 5 * MINUTE,
    refetchIntervalInBackground: false,
    staleTime: 4 * MINUTE,
  });
}

export function useSymbolNews(symbol: string) {
  return useQuery({
    queryKey: keys.symbolNews(symbol),
    queryFn: () => api.symbolNews(symbol, 8),
    staleTime: 10 * MINUTE,
  });
}

export function useProfile(symbol: string) {
  const { lang } = useI18n();
  return useQuery({ queryKey: keys.profile(symbol, lang), queryFn: () => api.profile(symbol, lang), staleTime: 60 * MINUTE });
}

export function useWhatIf(params: { symbol: string; amount: number; date: string } | null) {
  return useQuery({
    queryKey: keys.whatIf(params?.symbol ?? '', params?.amount ?? 0, params?.date ?? ''),
    queryFn: () => api.whatIf(params ?? { symbol: '', amount: 0, date: '' }),
    enabled: params !== null,
    staleTime: 60 * MINUTE,
  });
}

export function useNewsSources(enabled = true) {
  return useQuery({ queryKey: keys.newsSources, queryFn: api.newsSources, staleTime: Infinity, enabled });
}

export function useCities() {
  return useQuery({ queryKey: keys.cities, queryFn: api.cities, staleTime: Infinity });
}

export function useWeather(city: string | undefined) {
  return useQuery({
    queryKey: keys.weather(city ?? ''),
    queryFn: () => api.weather(city ?? ''),
    enabled: Boolean(city),
    refetchInterval: 15 * MINUTE,
    staleTime: 10 * MINUTE,
  });
}

export function useElectricity(day: Day) {
  const who = useAuth().user?.id ?? 'guest';
  return useQuery({
    queryKey: keys.electricity(day, who),
    queryFn: () => api.electricity(day),
    staleTime: 5 * MINUTE,
    refetchInterval: (query) => {
      const data: ElectricityResponse | undefined = query.state.data;
      if (day === 'tomorrow' && data && !data.available && tallinnHour() >= 14) return 10 * MINUTE;
      return untilNextHour();
    },
  });
}

export function useElectricityWindow(hours: number, day: Day, enabled: boolean) {
  const who = useAuth().user?.id ?? 'guest';
  return useQuery({
    queryKey: keys.electricityWindow(hours, day, who),
    queryFn: () => api.electricityWindow(hours, day),
    enabled,
    staleTime: 10 * MINUTE,
  });
}

export function useMarkets(symbols: string[]) {
  return useQuery({
    queryKey: keys.markets(symbols),
    queryFn: () => api.markets(symbols),
    enabled: symbols.length > 0,
    refetchInterval: 5 * MINUTE,
    refetchIntervalInBackground: false,
    staleTime: 4 * MINUTE,
  });
}

export function useCurrency() {
  return useQuery({
    queryKey: keys.currency,
    queryFn: api.currency,
    refetchInterval: 60 * MINUTE,
    staleTime: 30 * MINUTE,
  });
}

export function useNameday(date: string) {
  return useQuery({ queryKey: keys.nameday(date), queryFn: () => api.nameday(date), staleTime: Infinity });
}

export function useSaved(enabled: boolean) {
  return useQuery({ queryKey: keys.saved, queryFn: api.saved, enabled });
}

type Snapshot = [readonly unknown[], unknown][];

function setSavedFlag(client: QueryClient, article: Article, saved: boolean): Snapshot {
  const snapshot: Snapshot = [
    ...client.getQueriesData({ queryKey: ['news'] }),
    ...client.getQueriesData({ queryKey: ['news-feed'] }),
    ...client.getQueriesData({ queryKey: ['symbol-news'] }),
    ...client.getQueriesData({ queryKey: keys.saved }),
  ];
  const mark = (items: Article[]) =>
    items.map((item) => (item.id === article.id ? { ...item, saved } : item));

  client.setQueriesData<NewsResponse>({ queryKey: ['news'] }, (data) =>
    data ? { ...data, items: mark(data.items) } : data,
  );
  client.setQueriesData<SymbolNewsResponse>({ queryKey: ['symbol-news'] }, (data) =>
    data ? { ...data, items: mark(data.items) } : data,
  );
  client.setQueriesData<InfiniteData<NewsResponse>>({ queryKey: ['news-feed'] }, (data) =>
    data ? { ...data, pages: data.pages.map((page) => ({ ...page, items: mark(page.items) })) } : data,
  );
  client.setQueryData<SavedResponse>(keys.saved, (data) => {
    if (!data) return data;
    const rest = data.items.filter((item) => item.id !== article.id);
    return { items: saved ? [{ ...article, saved: true }, ...rest] : rest };
  });
  return snapshot;
}

export function useToggleSave() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ article, saved }: { article: Article; saved: boolean }) =>
      saved ? api.save(article.id) : api.unsave(article.id),
    onMutate: async ({ article, saved }) => {
      await Promise.all([
        client.cancelQueries({ queryKey: ['news'] }),
        client.cancelQueries({ queryKey: ['news-feed'] }),
        client.cancelQueries({ queryKey: ['symbol-news'] }),
        client.cancelQueries({ queryKey: keys.saved }),
      ]);
      return setSavedFlag(client, article, saved);
    },
    onError: (_error, _variables, snapshot) => {
      snapshot?.forEach(([key, data]) => client.setQueryData<unknown>(key, data));
    },
    onSettled: () => client.invalidateQueries({ queryKey: keys.saved }),
  });
}

/** Public, slowly changing catalogs used by onboarding and settings. */
export function useCatalog<T>(name: 'features' | 'news' | 'markets' | 'energy' | 'map', fetcher: () => Promise<T>) {
  return useQuery({ queryKey: keys.catalog(name), queryFn: fetcher, staleTime: 30 * MINUTE });
}
