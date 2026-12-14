import * as op from '@hommik/api-client';
import { hommik as c } from './client';
import type { Language } from './types';

/* Endpoints from the v4–v10 contract sections used by the newer pages. Every type is the generated one. */

export type CountryResponse = op.GetApiV1CountriesByIso2Response;
export type CountryIndicator = CountryResponse['indicators']['items'][number];
export type CountryTimeline = op.GetApiV1CountriesByIso2TimelineResponse;
export type SearchResponse = op.GetApiV1SearchResponse;
export type ForecastResponse = op.GetApiV1ElectricityForecastResponse;
export type ForecastSlot = ForecastResponse['slots'][number];
export type AccuracyResponse = op.GetApiV1ElectricityForecastAccuracyResponse;
export type BestDaysResponse = op.GetApiV1ElectricityForecastBestDaysResponse;
export type NotificationsResponse = op.GetApiV1MeNotificationsResponse;
export type NotificationItem = NotificationsResponse['notifications'][number];
export type AirportResponse = op.GetApiV1TransportAirportResponse;
export type StopDepartures = Extract<op.GetApiV1TransportDeparturesResponse, { stops: unknown }>['stops'][number];
export type Flight = AirportResponse['flights'][number];
export type NowcastResponse = op.GetApiV1WeatherNowcastResponse;
export type NatureResponse = op.GetApiV1WeatherNatureResponse;
export type HolidaysResponse = op.GetApiV1CalendarHolidaysResponse;
export type LayersResponse = op.GetApiV1LayersResponse;
export type MapLayerInfo = LayersResponse['layers'][number];
export type LayerData = op.GetApiV1LayersByIdResponse;
export type LayerFeature = LayerData['features'][number];
export type TimelineSummary = op.GetApiV1TimelineSummaryResponse;

export type LayerParams = NonNullable<NonNullable<op.GetApiV1LayersByIdRequest['params']>['query']>;

const settled = <T>(result: PromiseSettledResult<T>) => (result.status === 'fulfilled' ? result.value : null);

export const v10 = {
  centralBanks: (language: Language) => op.getApiV1SignalsCentralBanks(c, { params: { query: { language } } }),
  commodities: () => op.getApiV1SignalsCommodities(c),
  macro: (region: 'ee' | 'eu') => op.getApiV1SignalsMacro(c, { params: { query: { region } } }),

  interconnectors: () => op.getApiV1BalticInterconnectors(c),
  grid: () => op.getApiV1BalticGrid(c),
  incidents: () => op.getApiV1BalticIncidents(c),
  /** The Baltic scene keeps whichever of its three sources answered. */
  baltic: async () => {
    const [grid, interconnectors, incidents] = await Promise.allSettled([v10.grid(), v10.interconnectors(), v10.incidents()]);
    return { grid: settled(grid), interconnectors: settled(interconnectors), incidents: settled(incidents) };
  },

  country: (iso2: string, language: Language) =>
    op.getApiV1CountriesByIso2(c, { params: { path: { iso2 }, query: { language } } }),
  countryTimeline: (iso2: string, language: Language) =>
    op.getApiV1CountriesByIso2Timeline(c, { params: { path: { iso2 }, query: { language, limit: 30 } } }),

  search: (q: string, language: Language, signal?: AbortSignal) =>
    op.getApiV1Search(c, { params: { query: { q, language, limit: 5 } }, signal }),

  digest: () => op.getApiV1MeDigestToday(c),
  calendarToday: (language: Language) => op.getApiV1CalendarToday(c, { params: { query: { language } } }),
  holidays: (year: number, language: Language) => op.getApiV1CalendarHolidays(c, { params: { query: { year, language } } }),

  forecast: () => op.getApiV1ElectricityForecast(c, { params: { query: { days: 7 } } }),
  accuracy: () => op.getApiV1ElectricityForecastAccuracy(c),
  bestDays: (hours: number, kwh: number) =>
    op.getApiV1ElectricityForecastBestDays(c, { params: { query: { hours, kwh } } }),

  notifications: () => op.getApiV1MeNotifications(c),
  markRead: (id: string) => op.postApiV1MeNotificationsByIdRead(c, { params: { path: { id } } }),

  /** Departures for one stop. Asked with `stopIds`, the server answers in the grouped shape; the group for the stop is returned. */
  departures: async (stopId: string): Promise<StopDepartures | null> => {
    const data = await op.getApiV1TransportDepartures(c, { params: { query: { stopIds: stopId } } });
    return 'stops' in data ? (data.stops.find((group) => group.stop.id === stopId) ?? data.stops[0] ?? null) : null;
  },
  /** Departures for several stops in one request, in the order asked. */
  departuresFor: async (stopIds: string[]): Promise<StopDepartures[]> => {
    if (stopIds.length === 0) return [];
    const data = await op.getApiV1TransportDepartures(c, { params: { query: { stopIds: stopIds.join(',') } } });
    if (!('stops' in data)) return [];
    return stopIds.flatMap((id) => data.stops.filter((group) => group.stop.id === id));
  },
  myStops: () => op.getApiV1MeStops(c),
  airport: (direction: 'departures' | 'arrivals') => op.getApiV1TransportAirport(c, { params: { query: { direction } } }),

  nowcast: (lat: number, lon: number) => op.getApiV1WeatherNowcast(c, { params: { query: { lat, lon } } }),
  nature: (city: string) => op.getApiV1WeatherNature(c, { params: { query: { city } } }),

  layers: () => op.getApiV1Layers(c),
  layer: (id: string, query: LayerParams) => op.getApiV1LayersById(c, { params: { path: { id }, query } }),
  presets: () => op.getApiV1Presets(c),
  chokepoints: () => op.getApiV1Chokepoints(c),
  timeline: (from: string, to: string) => op.getApiV1TimelineSummary(c, { params: { query: { from, to } } }),
};
