import type * as op from '@hommik/api-client';
import type { DisplayScene } from './types';

/* Device management, agenda, transport, Baltic, signals and digest shapes. All are generated aliases. */

type Body<R extends { body?: unknown }> = NonNullable<R['body']>;
type SceneData<T extends DisplayScene['type']> = Extract<DisplayScene, { type: T }>['data'];

export type Device = op.GetApiV1MeDevicesResponse['devices'][number];
export type DeviceHealth = NonNullable<Device['health']>;
export type DeviceActionType = Body<op.PostApiV1DevicesByIdActionsRequest>['type'];
export type DeviceEvent = Body<op.PostApiV1DevicesByIdEventsRequest>['events'][number];
export type DeviceEventType = DeviceEvent['type'];

export type Agenda = op.GetApiV1MeAgendaResponse;
export type CalendarView = Agenda['calendars'][number];
export type AgendaEvent = Agenda['items'][number];
export type CalendarToday = op.GetApiV1CalendarTodayResponse;
export type Holiday = CalendarToday['holidays'][number];

export type Stop = op.GetApiV1TransportStopsResponse['stops'][number];
export type TransportSceneData = SceneData<'transport'>;

export type GridResponse = op.GetApiV1BalticGridResponse;
export type GridMix = GridResponse['mix'][number];
export type InterconnectorsResponse = op.GetApiV1BalticInterconnectorsResponse;
export type Interconnector = InterconnectorsResponse['interconnectors'][number];
export type IncidentsResponse = op.GetApiV1BalticIncidentsResponse;
export type Incident = IncidentsResponse['incidents'][number];
export type BalticSceneData = SceneData<'baltic'>;

export type CentralBanksResponse = op.GetApiV1SignalsCentralBanksResponse;
export type CentralBank = CentralBanksResponse['banks'][number];
export type CentralBankRate = CentralBank['rates'][number];
export type CommoditiesResponse = op.GetApiV1SignalsCommoditiesResponse;
export type Commodity = CommoditiesResponse['items'][number];
export type MacroResponse = op.GetApiV1SignalsMacroResponse;
export type MacroIndicator = MacroResponse['indicators'][number];
export type SignalsSceneData = SceneData<'signals'>;

export type ForecastSummary = op.GetApiV1ElectricityForecastSummaryResponse;
export type ForecastDay = ForecastSummary['days'][number];

export type DigestResponse = op.GetApiV1MeDigestTodayResponse;
export type DigestContent = DigestResponse['content'];
export type DigestStory = DigestContent['stories'][number];
