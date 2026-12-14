import { expectTypeOf } from 'vitest';
import {
  getApiV1News,
  getApiV1Weather,
  getApiV1WeatherV2,
  getApiV1EventsByIdBriefingAudio,
  getApiV1EventsByIdBriefingAudioV2,
  type GetApiV1CatalogI18nV2Response,
  type GetApiV1WeatherV2Response,
  type GetApiV1ElectricityForecastSummaryV2Response,
  getApiV1Cities,
  getApiV1CitiesV2,
  type GetApiV1CitiesV2Response,
  type GetApiV1MeNotificationsV2Response,
  type GetApiV1MeHistoryV2Response,
  type GetApiV1AdminJobsV2Response,
  type GetApiV1MarketsV2Response,
  type GetApiV1MarketsMoversV2Response,
  getApiV1MarketsMoversV2,
  type GetApiV1DashboardV2Response,
  type GetApiV1CountriesByIso2V2Response,
  type PostApiV1OnboardingPreviewV2Response,
  type GetApiV1CatalogFeaturesV2Response,
  type GetApiV1DevicesByIdFeedV2Response,
  getApiV1AuthMe,
  getApiV1CountriesByIso2,
  postApiV1AuthLogin,
  postApiV1AuthLogout,
  type PostApiV1AuthLogoutResponse,
  type GetApiV1ElectricityResponse,
  type GetApiV1NewsResponse,
  type GetApiV1ElectricityV2Response,
  type GetApiV1AdminUsersV2Response,
  type GetApiV1AdminUsersResponse,
} from '../src/operations.generated.js';
import type { HommikClient } from '../src/client.js';
import type { HommikStream, StreamEvents } from '../src/stream.js';
declare const client: HommikClient;
expectTypeOf<
  GetApiV1WeatherV2Response['data']['current']['localized']['description']
>().toEqualTypeOf<string | null>();
expectTypeOf<
  GetApiV1CatalogFeaturesV2Response['data']['items'][number]['localized']['name']
>().toEqualTypeOf<string | null>();
expectTypeOf<
  GetApiV1CountriesByIso2V2Response['data']['profile']['localized']['languages'][number]['code']
>().toEqualTypeOf<string>();
expectTypeOf<
  GetApiV1ElectricityForecastSummaryV2Response['data']['days'][number]['localized']['text']
>().toEqualTypeOf<string | null>();
expectTypeOf<GetApiV1CatalogI18nV2Response['data']['language']>().toEqualTypeOf<'et' | 'en'>();
getApiV1WeatherV2(client, { params: { query: { lang: 'en' } } });
// @ts-expect-error Interface locale uses the exact two-language enum.
getApiV1WeatherV2(client, { params: { query: { lang: 'de' } } });
// @ts-expect-error Default JSON has no interface-locale query option.
getApiV1Weather(client, { params: { query: { lang: 'en' } } });
getApiV1EventsByIdBriefingAudio(client, {
  params: { path: { id: 'event' }, query: { lang: 'et' } },
});
getApiV1EventsByIdBriefingAudio(client, {
  // @ts-expect-error Legacy narration retains its original content-language restriction.
  params: { path: { id: 'event' }, query: { lang: 'fi' } },
});
getApiV1EventsByIdBriefingAudioV2(client, {
  params: { path: { id: 'event' }, query: { lang: 'en', contentLanguage: 'et' } },
});
getApiV1EventsByIdBriefingAudioV2(client, {
  // @ts-expect-error A supported UI locale does not permit a retired narration language.
  params: { path: { id: 'event' }, query: { lang: 'en', contentLanguage: 'fi' } },
});
declare const scene: GetApiV1DevicesByIdFeedV2Response['data']['scenes'][number];
if (scene.type === 'digest' && scene.data.sections.portfolio.status === 'ok') {
  expectTypeOf(scene.data.sections.portfolio.data.amount).toEqualTypeOf<number>();
  expectTypeOf(scene.data.sections.portfolio.data.currency).toEqualTypeOf<'EUR'>();
  expectTypeOf(scene.data.sections.portfolio.data.incVat).toEqualTypeOf<null>();
}
if (scene.type === 'weather')
  expectTypeOf(scene.data.current.localized.description).toEqualTypeOf<string | null>();
declare const feature: GetApiV1CatalogFeaturesV2Response['data']['items'][number];
if (feature.id === 'baltic' && feature.sample) {
  expectTypeOf(feature.sample.productionMw).toEqualTypeOf<number | null>();
  expectTypeOf(feature.sample.observedAt).toEqualTypeOf<string>();
}
if (feature.id === 'markets' && feature.sample) {
  expectTypeOf(feature.sample.price.incVat).toEqualTypeOf<null>();
}
if (feature.id === 'news' && feature.sample) {
  expectTypeOf(feature.sample.sourceName).toEqualTypeOf<string>();
  // @ts-expect-error Samples expose the concrete field list, not arbitrary provider/private values.
  feature.sample.password;
}
type PreviewWeather = NonNullable<PostApiV1OnboardingPreviewV2Response['data']['weather']>;
type PreviewQuotes = NonNullable<PostApiV1OnboardingPreviewV2Response['data']['markets']>;
expectTypeOf<PreviewWeather['current']['tempC']>().toEqualTypeOf<number>();
expectTypeOf<PreviewQuotes[number]['price']['amount']>().toEqualTypeOf<number>();
expectTypeOf<PreviewQuotes[number]['price']['incVat']>().toEqualTypeOf<null>();
declare const dashboard: GetApiV1DashboardV2Response;
const electricitySection = dashboard.data.sections.electricity;
if (electricitySection.status === 'ok' || electricitySection.status === 'stale') {
  expectTypeOf(electricitySection.data.prices[0]!.final.amount).toEqualTypeOf<number>();
}
if (electricitySection.status === 'error') {
  expectTypeOf(electricitySection.error.code).toEqualTypeOf<string>();
  // @ts-expect-error Failed sections do not expose unchecked data.
  electricitySection.data;
}
declare const countryPage: GetApiV1CountriesByIso2V2Response;
if (countryPage.data.sections.events.status === 'ok') {
  expectTypeOf(countryPage.data.sections.events.data.nextCursor).toEqualTypeOf<string | null>();
}
expectTypeOf<
  GetApiV1MarketsV2Response['data']['items'][number]['symbol']
>().toEqualTypeOf<string>();
expectTypeOf<
  GetApiV1MarketsMoversV2Response['data']['gainers']['items'][number]['symbol']
>().toEqualTypeOf<string>();
getApiV1MarketsMoversV2(client, {
  params: { query: { collection: 'gainers', pageSize: 2, cursor: 'opaque' } },
});
// @ts-expect-error Multi-collection selectors use the published field enum.
getApiV1MarketsMoversV2(client, { params: { query: { collection: 'unknown' } } });
expectTypeOf<GetApiV1CitiesV2Response['data']['items'][number]['id']>().toEqualTypeOf<string>();
expectTypeOf<GetApiV1CitiesV2Response['data']['nextCursor']>().toEqualTypeOf<string | null>();
expectTypeOf<
  GetApiV1MeNotificationsV2Response['data']['items'][number]['id']
>().toEqualTypeOf<string>();
expectTypeOf<
  GetApiV1MeHistoryV2Response['data']['items'][number]['article']['id']
>().toEqualTypeOf<string>();
expectTypeOf<GetApiV1AdminJobsV2Response['data']['nextCursor']>().toEqualTypeOf<string | null>();
getApiV1CitiesV2(client, { params: { query: { pageSize: 2, cursor: 'opaque', tz: 'UTC' } } });
// @ts-expect-error Catalogue cursors are canonical-only query parameters.
getApiV1Cities(client, { params: { query: { pageSize: 2 } } });
// @ts-expect-error Catalogue canonical collections have no legacy alias.
declare const oldCities: GetApiV1CitiesV2Response['data']['cities'];
expectTypeOf<GetApiV1NewsResponse['items'][number]['title']>().toEqualTypeOf<string>();
expectTypeOf<
  GetApiV1ElectricityResponse['prices'][number]['finalCentsKwh']
>().toEqualTypeOf<number>();
expectTypeOf<PostApiV1AuthLogoutResponse>().toEqualTypeOf<undefined>();
expectTypeOf<
  GetApiV1AdminUsersV2Response['data']['items'][number]['email']
>().toEqualTypeOf<string>();
expectTypeOf<GetApiV1AdminUsersResponse['users'][number]['email']>().toEqualTypeOf<string>();
// @ts-expect-error Canonical native pages do not retain their old collection alias.
declare const oldUsers: GetApiV1AdminUsersV2Response['data']['users'];
expectTypeOf<
  GetApiV1ElectricityV2Response['data']['prices'][number]['final']['amount']
>().toEqualTypeOf<number>();
expectTypeOf<
  GetApiV1ElectricityV2Response['data']['prices'][number]['final']['unit']
>().toEqualTypeOf<'c/kWh'>();
expectTypeOf<
  GetApiV1ElectricityV2Response['data']['prices'][number]['final']['incVat']
>().toEqualTypeOf<true>();
// @ts-expect-error Canonical electricity aliases are removed rather than silently changing their unit.
declare const oldSpot: GetApiV1ElectricityV2Response['data']['prices'][number]['priceEurMwh'];
getApiV1News(client, { params: { query: { sort: 'top', limit: 20 } } });
getApiV1Weather(client, { params: { query: { city: 'tallinn' } } });
getApiV1WeatherV2(client, { params: { query: { city: 'tallinn', tz: 'Asia/Tokyo' } } });
// @ts-expect-error Canonical calendar options are unavailable on the default representation.
getApiV1Weather(client, { params: { query: { tz: 'Asia/Tokyo' } } });
// @ts-expect-error An otherwise empty legacy query does not accept canonical options either.
getApiV1AuthMe(client, { params: { query: { tz: 'UTC' } } });
postApiV1AuthLogout(client);
// @ts-expect-error Country pages require the ISO path parameter.
getApiV1CountriesByIso2(client);
// @ts-expect-error The API only accepts top/latest for news ordering.
getApiV1News(client, { params: { query: { sort: 'random' } } });
// @ts-expect-error Login bodies are generated and require a password.
postApiV1AuthLogin(client, { body: { email: 'demo@hommik.example' } });
// @ts-expect-error A binary parser cannot be substituted for a JSON DTO.
getApiV1Weather(client, { parseAs: 'arrayBuffer' });
declare const stream: HommikStream;
stream.subscribe('price.tick', (payload) => {
  expectTypeOf(payload.price).toEqualTypeOf<number>();
});
expectTypeOf<StreamEvents['electricity.published']['area']>().toEqualTypeOf<'ee'>();
// @ts-expect-error Unknown event names must not silently become untyped messages.
stream.subscribe('invented.event', () => {});
