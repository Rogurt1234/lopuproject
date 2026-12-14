import { getApiV1MePreferences } from '@hommik/api-client';
import { useQuery } from '@tanstack/react-query';
import { hommik } from '../api/client';
import { accountSource } from './api';

/**
 * Where the owner's map starts (their city or located position) and, when they consented to storing it, their home
 * address found by the same search: the home marker, walking rings and walking times are for them only.
 */
export function useOwnerPlace(): { start: { lat: number; lon: number } | null; home: { lat: number; lon: number } | null } {
  const document = useQuery({ queryKey: ['preferences-location'], queryFn: () => getApiV1MePreferences(hommik), staleTime: 5 * 60_000 });
  const location = document.data?.location ?? null;
  const address = location?.addressStorageConsent && location.homeAddress && location.homeAddress.trim().length >= 4 ? location.homeAddress.trim() : null;
  const found = useQuery({
    queryKey: ['home-place', address],
    queryFn: ({ signal }) => accountSource.search(address ?? '', signal),
    enabled: address !== null,
    staleTime: Infinity,
  });
  const hit = found.data?.addresses[0];
  return { start: location ? { lat: location.lat, lon: location.lon } : null, home: hit ? { lat: hit.lat, lon: hit.lon } : null };
}
