import { getApiV1CatalogNews, getApiV1Cities, getApiV1TransportStopsById } from '@hommik/api-client';
import { useQueries, useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { hommik } from '../api/client';
import { useI18n } from '../i18n/I18nProvider';
import type { ProfileCatalogs } from './ProfileEditor';

/**
 * Names for the profile's ids. A full session (owner or household, signed in) reads the catalogues with its account;
 * a scan-only session cannot (every read needs an account), so those choices wait for signing in.
 */
export function useCatalogs(full: boolean, stopIds: string[]): ProfileCatalogs {
  const { lang } = useI18n();
  const news = useQuery({ queryKey: ['catalog-news', lang], queryFn: () => getApiV1CatalogNews(hommik), enabled: full, staleTime: 30 * 60_000 });
  const cities = useQuery({ queryKey: ['cities', lang], queryFn: () => getApiV1Cities(hommik), enabled: full, staleTime: 30 * 60_000 });
  const stops = useQueries({
    queries: [...new Set(stopIds)].map((id) => ({
      queryKey: ['stop', id],
      queryFn: () => getApiV1TransportStopsById(hommik, { params: { path: { id } } }),
      enabled: full,
      staleTime: 60 * 60_000,
    })),
  });
  const stopNames = useMemo(() => {
    const names: Record<string, string> = {};
    for (const result of stops) if (result.data) names[result.data.stop.id] = result.data.stop.name;
    return names;
  }, [stops]);
  return {
    sources: news.data ? news.data.sources.map((source) => ({ id: source.id, name: source.name })) : null,
    cities: cities.data ? cities.data.cities.map((city) => ({ id: city.id, name: city.name })) : null,
    stops: stopNames,
  };
}

