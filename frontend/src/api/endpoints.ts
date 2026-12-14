import * as op from '@hommik/api-client';
import { hommik as c } from './client';
import type { DeviceEvent } from './deviceTypes';
import type {
  DeepPartial,
  Day,
  AlertRuleInput,
  HoldingInput,
  LoanInput,
  Language,
  MarketRange,
  NewsFilterKind,
  Preferences,
  PreferenceSections,
  SectionId,
  StepId,
  Universe,
  IndexHeatmap,
  MarketIndex,
} from './types';

/** Body of `POST /me/feedback`. */
export type FeedbackInput = NonNullable<op.PostApiV1MeFeedbackRequest['body']>;

/** Query parameters of `GET /news`, exactly as the contract types them. */
export type NewsParams = NonNullable<NonNullable<op.GetApiV1NewsRequest['params']>['query']>;

const id = (value: string) => ({ params: { path: { id: value } } });

export const api = {
  dashboard: () => op.getApiV1Dashboard(c),
  news: (query: NewsParams, signal?: AbortSignal) => op.getApiV1News(c, { params: { query }, signal }),
  newsSources: () => op.getApiV1NewsSources(c),
  stories: (limit: number) => op.getApiV1NewsStories(c, { params: { query: { limit } } }),
  translations: (articleIds: string[], language: Language) => op.postApiV1NewsTranslations(c, { body: { articleIds, language } }),
  sendFeedback: (body: FeedbackInput) => op.postApiV1MeFeedback(c, { body }),
  releases: (cursor?: string) =>
    op.getApiV1Releases(c, { params: { query: { channel: 'stable', limit: 10, ...(cursor ? { cursor } : {}) } } }),
  storySummary: (storyId: string) => op.getApiV1NewsStoriesByIdSummary(c, id(storyId)),
  storyCoverage: (storyId: string) => op.getApiV1NewsStoriesByIdCoverage(c, id(storyId)),
  newsFilters: () => op.getApiV1MeNewsFilters(c),
  addNewsFilter: (body: { kind: NewsFilterKind; value: string }) => op.postApiV1MeNewsFilters(c, { body }),
  removeNewsFilter: (filterId: string) => op.deleteApiV1MeNewsFiltersById(c, id(filterId)),

  weather: (city: string) => op.getApiV1Weather(c, { params: { query: { city } } }),
  cities: () => op.getApiV1Cities(c),
  electricity: (day: Day) => op.getApiV1Electricity(c, { params: { query: { day } } }),
  electricityWindow: (hours: number, day: Day) =>
    op.getApiV1ElectricityWindow(c, { params: { query: { hours, day } } }),
  monthlyEstimate: (month: string) => op.getApiV1ElectricityMonthlyEstimate(c, { params: { query: { month } } }),
  currency: () => op.getApiV1Currency(c),
  nameday: (date: string) => op.getApiV1Nameday(c, { params: { query: { date } } }),

  markets: (symbols: string[]) => op.getApiV1Markets(c, { params: { query: { symbols: symbols.join(',') } } }),
  searchInstruments: (q: string, signal?: AbortSignal) =>
    op.getApiV1MarketsSearch(c, { params: { query: { q } }, signal }),
  candles: (symbol: string, range: MarketRange) =>
    op.getApiV1MarketsBySymbolCandles(c, { params: { path: { symbol }, query: { range } } }),
  heatmap: (universe: Universe, language: Language) =>
    op.getApiV1MarketsHeatmap(c, { params: { query: { universe, language } } }),
  indexHeatmap: (index: MarketIndex, language: Language) =>
    op.getApiV1MarketsHeatmap(c, { params: { query: { index, language } } }) as Promise<IndexHeatmap>,
  movers: (universe: Universe, limit: number) => op.getApiV1MarketsMovers(c, { params: { query: { universe, limit } } }),
  symbolNews: (symbol: string, limit: number) =>
    op.getApiV1MarketsBySymbolNews(c, { params: { path: { symbol }, query: { limit } } }),
  profile: (symbol: string, language: Language) =>
    op.getApiV1MarketsBySymbolProfile(c, { params: { path: { symbol }, query: { language } } }),
  whatIf: (query: { symbol: string; amount: number; date: string }) => op.getApiV1MarketsWhatif(c, { params: { query } }),

  events: (query: { since?: string; minImportance?: number; limit?: number; language?: Language }) =>
    op.getApiV1Events(c, { params: { query } }),
  briefingAudio: (eventId: string) =>
    op.getApiV1EventsByIdBriefingAudio(c, { params: { path: { id: eventId }, query: { lang: 'et' } } }),
  briefing: (eventId: string, language: Language) =>
    op.getApiV1EventsByIdBriefing(c, { params: { path: { id: eventId }, query: { language } } }),

  onboarding: () => op.getApiV1Onboarding(c),
  saveStep: (stepId: StepId, data: PreferenceSections[SectionId]) =>
    op.putApiV1OnboardingStepsByStepId(c, { params: { path: { stepId } }, body: { data } }),
  completeOnboarding: () => op.postApiV1OnboardingComplete(c, {}),
  skipOnboarding: () => op.postApiV1OnboardingSkip(c, {}),
  preview: (preferences: DeepPartial<PreferenceSections>, signal?: AbortSignal) =>
    op.postApiV1OnboardingPreview(c, { body: { preferences }, signal }),
  preferencesDocument: () => op.getApiV1MePreferences(c),
  featureCatalog: () => op.getApiV1CatalogFeatures(c),
  newsCatalog: () => op.getApiV1CatalogNews(c),
  marketPresets: () => op.getApiV1CatalogMarketsPresets(c),
  energyCatalog: () => op.getApiV1CatalogEnergy(c),
  mapCatalog: () => op.getApiV1CatalogMap(c),
  nearestCity: (lat: number, lon: number) => op.getApiV1CitiesNearest(c, { params: { query: { lat, lon } } }),
  myDevices: () => op.getApiV1MeDevices(c),
  deviceEvents: (deviceId: string, events: DeviceEvent[]) =>
    op.postApiV1DevicesByIdEvents(c, { ...id(deviceId), body: { events } }),
  myAgenda: (days: 1 | 2 | 7 = 1) => op.getApiV1MeAgenda(c, { params: { query: { days } } }),
  /** Today and tomorrow for the wall (the screen's permitted calendars, with its privacy applied). */
  deviceAgenda: (deviceId: string) =>
    op.getApiV1DevicesByIdAgenda(c, { params: { path: { id: deviceId }, query: { days: 2 } } }),
  deviceFeed: (deviceId: string) => op.getApiV1DevicesByIdFeed(c, id(deviceId)),
  portfolio: () => op.getApiV1MePortfolio(c),
  addHolding: (body: HoldingInput) => op.postApiV1MePortfolio(c, { body }),
  updateHolding: (holdingId: string, body: Partial<HoldingInput>) =>
    op.putApiV1MePortfolioById(c, { ...id(holdingId), body }),
  deleteHolding: (holdingId: string) => op.deleteApiV1MePortfolioById(c, id(holdingId)),
  alertRules: () => op.getApiV1MeAlertRules(c),
  euribor: () => op.getApiV1SignalsEuribor(c),
  loan: () => op.getApiV1MeLoan(c),
  saveLoan: (body: LoanInput) => op.putApiV1MeLoan(c, { body }),
  convertCurrency: (from: string, to: string, amount: number, signal?: AbortSignal) =>
    op.getApiV1CurrencyConvert(c, { params: { query: { from, to, amount } }, signal }),
  currencyHistory: (code: string, days: number) => op.getApiV1CurrencyHistory(c, { params: { query: { code, days } } }),
  addAlertRule: (body: AlertRuleInput) => op.postApiV1MeAlertRules(c, { body }),
  updateAlertRule: (ruleId: string, body: Partial<AlertRuleInput>) =>
    op.putApiV1MeAlertRulesById(c, { ...id(ruleId), body }),
  deleteAlertRule: (ruleId: string) => op.deleteApiV1MeAlertRulesById(c, id(ruleId)),

  /** `draftToken`: a registration draft linked to a screen being set up (the screen pairs after email verification). */
  register: (body: { email: string; password: string; displayName: string; draftToken?: string }) => op.postApiV1AuthRegister(c, { body }),
  login: (body: { email: string; password: string }) => op.postApiV1AuthLogin(c, { body }),
  logout: () => op.postApiV1AuthLogout(c, {}),
  me: () => op.getApiV1AuthMe(c),
  intro: (lang: Language) => op.getApiV1PublicIntro(c, { params: { query: { lang } } }),
  forgotPassword: (email: string) => op.postApiV1AuthForgot(c, { body: { email } }),
  resetPassword: (token: string, password: string) => op.postApiV1AuthReset(c, { body: { token, password } }),
  verifyEmail: (token: string) => op.postApiV1AuthVerifyEmail(c, { body: { token } }),
  resendVerification: (email: string) => op.postApiV1AuthResendVerification(c, { body: { email } }),

  preferences: () => op.getApiV1MePreferences(c),
  updatePreferences: (body: Partial<Preferences>) => op.putApiV1MePreferences(c, { body }),
  exportData: () => op.getApiV1MeExport(c),
  deleteAccount: (password: string) => op.deleteApiV1Me(c, { body: { password } }),
  saved: () => op.getApiV1MeSaved(c),
  save: (articleId: string) => op.postApiV1MeSaved(c, { body: { articleId } }),
  unsave: (articleId: string) => op.deleteApiV1MeSavedByArticleId(c, { params: { path: { articleId } } }),
};
