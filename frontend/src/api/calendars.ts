import {
  deleteApiV1MeCalendarsById,
  getApiV1MeAgenda,
  getApiV1MeCalendarsConnections,
  patchApiV1MeCalendarsById,
  postApiV1MeCalendars,
  postApiV1MeCalendarsByIdTest,
  type GetApiV1MeAgendaResponse,
  type GetApiV1MeCalendarsConnectionsResponse,
  type PostApiV1MeCalendarsByIdTestResponse,
} from '@hommik/api-client';
import { hommik as c } from './client';

/** Calendar connections and the agenda (contract v43). */
export type CalendarList = GetApiV1MeCalendarsConnectionsResponse;
export type CalendarConnection = CalendarList['connections'][number];
export type WallPrivacy = NonNullable<CalendarConnection['wallPrivacy']>;
export type AgendaData = GetApiV1MeAgendaResponse;
export type AgendaItem = AgendaData['items'][number];
export type CalendarTest = PostApiV1MeCalendarsByIdTestResponse;
type CreateBody = NonNullable<Parameters<typeof postApiV1MeCalendars>[1]>['body'];
export type CalendarChange = NonNullable<Parameters<typeof patchApiV1MeCalendarsById>[1]>['body'];

const path = (id: string) => ({ params: { path: { id } } });

export const calendarApi = {
  list: () => getApiV1MeCalendarsConnections(c),
  create: (body: CreateBody) => postApiV1MeCalendars(c, { body }),
  update: (id: string, body: CalendarChange) => patchApiV1MeCalendarsById(c, { ...path(id), body }),
  remove: (id: string) => deleteApiV1MeCalendarsById(c, path(id)),
  test: (id: string) => postApiV1MeCalendarsByIdTest(c, { ...path(id), body: {} }),
  /** From today, `days` long (2: today and tomorrow), every calendar the account can see. */
  agenda: (days: number) => getApiV1MeAgenda(c, { params: { query: { days } } }),
};
