import type * as op from '@hommik/api-client';
import type { StreamEvents } from '@hommik/api-client';

/**
 * Local names for contract shapes. Every type here is an alias of a generated response, request or event type from
 * `@hommik/api-client`; nothing is written by hand. The runtime lists below are checked against the generated unions.
 */

type Body<R extends { body?: unknown }> = NonNullable<R['body']>;
type Query<R extends { params?: unknown }> = NonNullable<NonNullable<R['params']> extends { query?: infer Q } ? Q : never>;

/* ---------- account ---------- */

export type UserResponse = op.GetApiV1AuthMeResponse & { redirectTo?: op.PostApiV1AuthRegisterResponse['redirectTo'] };
export type User = UserResponse['user'];
export type OnboardingStatus = NonNullable<User['onboardingStatus']>;

/* ---------- preferences and onboarding ---------- */

export type PreferencesDocument = op.GetApiV1MePreferencesResponse;
/** The flat compatibility projection of the same document, which the dashboard and guests use. */
export type Preferences = Pick<PreferencesDocument, 'city' | 'sources' | 'topics' | 'watchlist' | 'layout' | 'language'> &
  Partial<Pick<PreferencesDocument, 'readingHistoryEnabled' | 'digestEmailEnabled'>>;
export type City = op.GetApiV1CitiesResponse['cities'][number];
export type CitiesResponse = op.GetApiV1CitiesResponse;
export type NearestCityResponse = op.GetApiV1CitiesNearestResponse;
export type Language = PreferencesDocument['language'];
export const LANGUAGES = ['et', 'en'] as const satisfies readonly Language[];
export type PanelId = PreferencesDocument['layout'][number];
/** Every panel in the contract has a renderer, in the contract's default order. */
export const PANEL_IDS = [
  'news',
  'weather',
  'electricity',
  'markets',
  'currency',
  'map',
  'baltic',
  'signals',
  'transport',
  'calendar',
  'digest',
] as const satisfies readonly PanelId[];
const PANEL_ID_SET: ReadonlySet<string> = new Set(PANEL_IDS);
export const isPanelId = (value: string): value is PanelId => PANEL_ID_SET.has(value);

export type OnboardingState = op.GetApiV1OnboardingResponse;
export type StepId = NonNullable<OnboardingState['currentStep']>;
export const STEP_IDS = [
  'location',
  'features',
  'news',
  'energy',
  'markets',
  'map',
  'transport',
  'notifications',
  'display',
] as const satisfies readonly StepId[];
export type StepResponse = op.PutApiV1OnboardingStepsByStepIdResponse;
export type FinishResponse = op.PostApiV1OnboardingCompleteResponse;
export type PreferenceSections = Pick<
  PreferencesDocument,
  'location' | 'features' | 'news' | 'energy' | 'markets' | 'map' | 'transport' | 'notifications' | 'display'
>;
export type SectionId = keyof PreferenceSections;
export type ThemeChoice = PreferenceSections['display']['theme'];
export type DigestChannel = PreferenceSections['notifications']['digest']['channel'];
export type EnergySettings = op.GetApiV1ElectricityResponse['energySettings'];
export type PreviewResponse = op.PostApiV1OnboardingPreviewResponse;
export type DashboardResponse = op.GetApiV1DashboardResponse;

/** Frontend utility for partial request bodies (preview, display settings). */
export type DeepPartial<T> = {
  [K in keyof T]?: T[K] extends (infer U)[] ? U[] : T[K] extends object ? DeepPartial<T[K]> : T[K];
};

/* ---------- catalogs ---------- */

export type FeatureCatalog = op.GetApiV1CatalogFeaturesResponse;
export type NewsCatalog = op.GetApiV1CatalogNewsResponse;
export type MarketPresetsCatalog = op.GetApiV1CatalogMarketsPresetsResponse;
export type EnergyCatalog = op.GetApiV1CatalogEnergyResponse;
export type NetworkTariff = EnergyCatalog['operators'][number]['packages'][number];
export type TariffComponent = EnergyCatalog['components'][number];
export type MapCatalog = op.GetApiV1CatalogMapResponse;
export type MapLayer = MapCatalog['layers'][number];
export type LayerId = MapLayer['id'];
export type MapPreset = MapCatalog['presets'][number];
/** West, south, east, north. The contract sends a plain number array; `asBBox` checks its length. */
export type BBox = [number, number, number, number];
export function asBBox(values: readonly number[]): BBox | null {
  const [w, s, e, n] = values;
  return w === undefined || s === undefined || e === undefined || n === undefined ? null : [w, s, e, n];
}

/* ---------- news ---------- */

export type NewsResponse = op.GetApiV1NewsResponse;
export type Article = NewsResponse['items'][number];
export type Region = Article['region'];
export type Category = Article['category'];
export const CATEGORY_IDS = [
  'politics',
  'economy',
  'tech',
  'science',
  'health',
  'crime',
  'accident',
  'climate',
  'culture',
  'sport',
  'elections',
  'conflict',
  'muu',
] as const satisfies readonly Category[];
export type TopicId = NonNullable<Query<op.GetApiV1NewsRequest>['topic']>;
export const TOPIC_IDS = [
  'estonia',
  'world',
  'business',
  'technology',
  'sports',
  'culture',
  'science',
  'health',
] as const satisfies readonly TopicId[];
export type NewsSort = NonNullable<Query<op.GetApiV1NewsRequest>['sort']>;
export type CountryMatch = Article['countries'][number];
export type Place = NonNullable<Article['location']>;
export type NewsSourcesResponse = op.GetApiV1NewsSourcesResponse;
export type NewsSource = NewsSourcesResponse['sources'][number];
export type StoriesResponse = op.GetApiV1NewsStoriesResponse;
export type Story = StoriesResponse['stories'][number];
export type NewsFiltersResponse = op.GetApiV1MeNewsFiltersResponse;
export type NewsFilter = NewsFiltersResponse['filters'][number];
export type NewsFilterKind = NewsFilter['kind'];
export type SavedResponse = op.GetApiV1MeSavedResponse;

/* ---------- world ---------- */

export type EventsResponse = op.GetApiV1EventsResponse;
export type WorldEvent = EventsResponse['events'][number];
export type BriefingResponse = op.GetApiV1EventsByIdBriefingResponse;
export type BriefingStep = BriefingResponse['steps'][number];
export type BriefingStepKind = BriefingStep['kind'];

/* ---------- weather, calendar, currency ---------- */

export type WeatherResponse = op.GetApiV1WeatherResponse;
export type CurrencyResponse = op.GetApiV1CurrencyResponse;
export type NamedayResponse = op.GetApiV1NamedayResponse;

/* ---------- electricity ---------- */

export type ElectricityResponse = op.GetApiV1ElectricityResponse;
export type Day = NonNullable<Query<op.GetApiV1ElectricityRequest>['day']>;
export type FinalSlot = ElectricityResponse['prices'][number];
export type PriceSlot = FinalSlot;
export type PriceBreakdown = FinalSlot['breakdown'];
export type FinalWindow = op.GetApiV1ElectricityWindowResponse;
/** The part of a window the charts highlight. */
export type PriceWindow = Pick<FinalWindow, 'from' | 'to'>;

/* ---------- markets ---------- */

export type MarketsResponse = op.GetApiV1MarketsResponse;
export type Quote = MarketsResponse['quotes'][number];
export type InstrumentSearchResponse = op.GetApiV1MarketsSearchResponse;
export type Instrument = InstrumentSearchResponse['instruments'][number];
export type CandlesResponse = op.GetApiV1MarketsBySymbolCandlesResponse;
export type Candle = CandlesResponse['candles'][number];
export type MarketRange = NonNullable<Query<op.GetApiV1MarketsBySymbolCandlesRequest>['range']>;
export const MARKET_RANGES = ['1D', '5D', '1M', '6M', '1Y', '5Y'] as const satisfies readonly MarketRange[];
export type HeatmapResponse = op.GetApiV1MarketsHeatmapResponse;
export type HeatmapSymbol = HeatmapResponse['sectors'][number]['symbols'][number];
export type Universe = NonNullable<Query<op.GetApiV1MarketsHeatmapRequest>['universe']>;
export const UNIVERSES = ['baltic', 'us', 'eu'] as const satisfies readonly Universe[];
/** The three index heatmaps of the overview (constituents with market caps and sectors). */
export type MarketIndex = NonNullable<Query<op.GetApiV1MarketsHeatmapRequest>['index']>;
export const MARKET_INDICES = ['sp500', 'eurostoxx50', 'omxt'] as const satisfies readonly MarketIndex[];
export type IndexHeatmap = Extract<HeatmapResponse, { index: MarketIndex }>;
export type IndexSymbol = IndexHeatmap['sectors'][number]['symbols'][number];
export type MoversResponse = op.GetApiV1MarketsMoversResponse;
export type Mover = MoversResponse['gainers'][number];
export type SymbolNewsResponse = op.GetApiV1MarketsBySymbolNewsResponse;
export type ProfileResponse = op.GetApiV1MarketsBySymbolProfileResponse;
export type WhatIfResponse = op.GetApiV1MarketsWhatifResponse;
export type HoldingInput = Body<op.PostApiV1MePortfolioRequest>;
export type AlertRule = op.GetApiV1MeAlertRulesResponse['rules'][number];
export type AlertRuleInput = Body<op.PostApiV1MeAlertRulesRequest>;
export type AlertRuleType = AlertRule['type'];
export type Euribor = op.GetApiV1SignalsEuriborResponse;
export type EuriborRate = Euribor['rates'][number];
export type LoanEstimate = NonNullable<Euribor['loan']>;
export type LoanSettings = op.GetApiV1MeLoanResponse['loan'];
export type LoanInput = Body<op.PutApiV1MeLoanRequest>;
export type Tenor = LoanSettings['tenorMonths'];
export const TENORS = [3, 6, 12] as const satisfies readonly Tenor[];
export type CurrencyHistory = op.GetApiV1CurrencyHistoryResponse;
export type Portfolio = op.GetApiV1MePortfolioResponse;
export type Holding = Portfolio['holdings'][number];
/** The purchase currencies the portfolio accepts. */
export const HOLDING_CURRENCIES = ['EUR', 'USD', 'GBP', 'SEK', 'NOK', 'PLN'] as const satisfies readonly HoldingInput['currency'][];
export const isHoldingCurrency = (value: string): value is HoldingInput['currency'] =>
  (HOLDING_CURRENCIES as readonly string[]).includes(value);

/* ---------- live stream ---------- */

export type EventFrame = StreamEvents['event.updated'];
export type PriceTick = StreamEvents['price.tick'];
export type ElectricityPublished = StreamEvents['electricity.published'];

/* ---------- wall displays ---------- */

export type DevicesResponse = op.GetApiV1MeDevicesResponse;
export type DeviceDisplaySettings = op.GetApiV1DevicesByIdDisplaySettingsResponse;
export type SceneType = DeviceDisplaySettings['scenes'][number]['type'];
export type DeviceFeed = op.GetApiV1DevicesByIdFeedResponse;
export type DisplayScene = DeviceFeed['scenes'][number];
export type NewsSceneData = Extract<DisplayScene, { type: 'news' }>['data'];

/** Anything that carries the contract's freshness pair (used by panel footers). */
export type Freshness = Pick<NewsResponse, 'updatedAt' | 'stale'>;
