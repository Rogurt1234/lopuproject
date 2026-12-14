import {
  getApiV1GeoReverse,
  getApiV1GeoSearch,
  getApiV1MapEstonia,
  getApiV1MeTransportFavourites,
  getApiV1RemoteByDeviceIdGeoSearch,
  getApiV1TransportStopsById,
  getApiV1TransportStopsNearby,
  getApiV1TransportStopsViewport,
  putApiV1MeTransportFavourites,
  type GetApiV1GeoSearchResponse,
  type GetApiV1MapEstoniaResponse,
  type GetApiV1MeTransportFavouritesResponse,
  type GetApiV1TransportStopsByIdResponse,
  type GetApiV1TransportStopsNearbyResponse,
  type GetApiV1TransportStopsViewportResponse,
} from '@hommik/api-client';
import { hommik as c } from '../api/client';

/** The stop picker's data (contract v44). Each kind of session reads it differently; the picker takes a source. */
export type GeoResults = GetApiV1GeoSearchResponse;
export type StopDetail = GetApiV1TransportStopsByIdResponse;
export type StopLine = StopDetail['lines'][number];
export type Viewport = GetApiV1TransportStopsViewportResponse;
export type NearbyStops = GetApiV1TransportStopsNearbyResponse;
export type StopFavourite = GetApiV1MeTransportFavouritesResponse['favourites'][number];
export type MapArchive = GetApiV1MapEstoniaResponse;
export type Bbox = [number, number, number, number];
export type KnownStop = { id: string; name: string; code: string | null; lat: number; lon: number };

export type StopSource = {
  /** Distinguishes the sources in query caches (an account, a scan of one screen, a registration draft). */
  id: string;
  search: (q: string, signal?: AbortSignal) => Promise<GeoResults>;
  /** Stops on the map, their lines and departures, nearest stops: an account or paired screen only (null otherwise). */
  viewport: ((bbox: Bbox, zoom: number, signal?: AbortSignal) => Promise<Viewport>) | null;
  detail: ((stopId: string) => Promise<StopDetail>) | null;
  nearby: ((lat: number, lon: number) => Promise<NearbyStops>) | null;
  /** The street at a point, to tell same-named stops apart in search results (null where the session cannot geocode). */
  street?: ((lat: number, lon: number) => Promise<string | null>) | null;
};

/** A signed-in owner or household member: everything. */
export const accountSource: StopSource = {
  id: 'account',
  search: (q, signal) => getApiV1GeoSearch(c, { params: { query: { q } }, signal }),
  viewport: (bbox, zoom, signal) => getApiV1TransportStopsViewport(c, { params: { query: { bbox: bbox.join(','), zoom } }, signal }),
  detail: (id) => getApiV1TransportStopsById(c, { params: { path: { id } } }),
  nearby: (lat, lon) => getApiV1TransportStopsNearby(c, { params: { query: { lat, lon, radius: 800, limit: 10 } } }),
  street: (lat, lon) => getApiV1GeoReverse(c, { params: { query: { lat, lon } } }).then((r) => r.address?.label ?? null),
};

/** Stop search available to someone entering from a display QR code. */
export const remoteSource = (deviceId: string): StopSource => ({
  id: `remote:${deviceId}`,
  search: (q, signal) => getApiV1RemoteByDeviceIdGeoSearch(c, { params: { path: { deviceId }, query: { q } }, signal }),
  viewport: null,
  detail: null,
  nearby: null,
});

export const mapArchive = () => getApiV1MapEstonia(c);

export const favouritesApi = {
  get: () => getApiV1MeTransportFavourites(c),
  put: (favourites: StopFavourite[]) => putApiV1MeTransportFavourites(c, { body: { favourites } }),
};
