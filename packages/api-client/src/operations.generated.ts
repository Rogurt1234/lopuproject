// Generated from backend/openapi.json; run npm run client:generate.
import type { FetchOptions } from 'openapi-fetch';
import type { operations, components } from './schema.generated.js';
import type { LegacyRequest, RequestByPathBody } from './request-types.js';
import type { WireOperation } from './transport-types.js';
import { requestSignal, type HommikClient } from './client.js';

export type DeleteApiV1AdminBroadcastsByIdRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['deleteApiV1AdminBroadcastsById']>>, 'parseAs'>,
  never
>;
export function deleteApiV1AdminBroadcastsById(
  client: HommikClient,
  options: DeleteApiV1AdminBroadcastsByIdRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.DELETE('/api/v1/admin/broadcasts/{id}', {
        ...options,
        signal: requestSignal(signal, options.signal),
      }),
    {
      id: 'deleteApiV1AdminBroadcastsById',
      method: 'delete',
      path: '/api/v1/admin/broadcasts/{id}',
    },
    options.signal,
  );
}
export type DeleteApiV1AdminBroadcastsByIdResponse = Awaited<
  ReturnType<typeof deleteApiV1AdminBroadcastsById>
>;

export type DeleteApiV1AdminCuratedStoriesByStoryIdRequest = LegacyRequest<
  Omit<
    FetchOptions<WireOperation<operations['deleteApiV1AdminCuratedStoriesByStoryId']>>,
    'parseAs'
  >,
  never
>;
export function deleteApiV1AdminCuratedStoriesByStoryId(
  client: HommikClient,
  options: DeleteApiV1AdminCuratedStoriesByStoryIdRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.DELETE('/api/v1/admin/curated-stories/{storyId}', {
        ...options,
        signal: requestSignal(signal, options.signal),
      }),
    {
      id: 'deleteApiV1AdminCuratedStoriesByStoryId',
      method: 'delete',
      path: '/api/v1/admin/curated-stories/{storyId}',
    },
    options.signal,
  );
}
export type DeleteApiV1AdminCuratedStoriesByStoryIdResponse = Awaited<
  ReturnType<typeof deleteApiV1AdminCuratedStoriesByStoryId>
>;

export type DeleteApiV1AdminEmailSuppressionsByIdRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['deleteApiV1AdminEmailSuppressionsById']>>, 'parseAs'>,
  never
>;
export function deleteApiV1AdminEmailSuppressionsById(
  client: HommikClient,
  options: DeleteApiV1AdminEmailSuppressionsByIdRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.DELETE('/api/v1/admin/email/suppressions/{id}', {
        ...options,
        signal: requestSignal(signal, options.signal),
      }),
    {
      id: 'deleteApiV1AdminEmailSuppressionsById',
      method: 'delete',
      path: '/api/v1/admin/email/suppressions/{id}',
    },
    options.signal,
  );
}
export type DeleteApiV1AdminEmailSuppressionsByIdResponse = Awaited<
  ReturnType<typeof deleteApiV1AdminEmailSuppressionsById>
>;

export type DeleteApiV1AdminFeatureFlagsByIdRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['deleteApiV1AdminFeatureFlagsById']>>, 'parseAs'>,
  never
>;
export function deleteApiV1AdminFeatureFlagsById(
  client: HommikClient,
  options: DeleteApiV1AdminFeatureFlagsByIdRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.DELETE('/api/v1/admin/feature-flags/{id}', {
        ...options,
        signal: requestSignal(signal, options.signal),
      }),
    {
      id: 'deleteApiV1AdminFeatureFlagsById',
      method: 'delete',
      path: '/api/v1/admin/feature-flags/{id}',
    },
    options.signal,
  );
}
export type DeleteApiV1AdminFeatureFlagsByIdResponse = Awaited<
  ReturnType<typeof deleteApiV1AdminFeatureFlagsById>
>;

export type DeleteApiV1HouseholdsByIdRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['deleteApiV1HouseholdsById']>>, 'parseAs'>,
  never
>;
export function deleteApiV1HouseholdsById(
  client: HommikClient,
  options: DeleteApiV1HouseholdsByIdRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.DELETE('/api/v1/households/{id}', {
        ...options,
        signal: requestSignal(signal, options.signal),
      }),
    { id: 'deleteApiV1HouseholdsById', method: 'delete', path: '/api/v1/households/{id}' },
    options.signal,
  );
}
export type DeleteApiV1HouseholdsByIdResponse = Awaited<
  ReturnType<typeof deleteApiV1HouseholdsById>
>;

export type DeleteApiV1HouseholdsByIdDevicesByDeviceIdRequest = LegacyRequest<
  Omit<
    FetchOptions<WireOperation<operations['deleteApiV1HouseholdsByIdDevicesByDeviceId']>>,
    'parseAs'
  >,
  never
>;
export function deleteApiV1HouseholdsByIdDevicesByDeviceId(
  client: HommikClient,
  options: DeleteApiV1HouseholdsByIdDevicesByDeviceIdRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.DELETE('/api/v1/households/{id}/devices/{deviceId}', {
        ...options,
        signal: requestSignal(signal, options.signal),
      }),
    {
      id: 'deleteApiV1HouseholdsByIdDevicesByDeviceId',
      method: 'delete',
      path: '/api/v1/households/{id}/devices/{deviceId}',
    },
    options.signal,
  );
}
export type DeleteApiV1HouseholdsByIdDevicesByDeviceIdResponse = Awaited<
  ReturnType<typeof deleteApiV1HouseholdsByIdDevicesByDeviceId>
>;

export type DeleteApiV1HouseholdsByIdInvitesByInviteIdRequest = LegacyRequest<
  Omit<
    FetchOptions<WireOperation<operations['deleteApiV1HouseholdsByIdInvitesByInviteId']>>,
    'parseAs'
  >,
  never
>;
export function deleteApiV1HouseholdsByIdInvitesByInviteId(
  client: HommikClient,
  options: DeleteApiV1HouseholdsByIdInvitesByInviteIdRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.DELETE('/api/v1/households/{id}/invites/{inviteId}', {
        ...options,
        signal: requestSignal(signal, options.signal),
      }),
    {
      id: 'deleteApiV1HouseholdsByIdInvitesByInviteId',
      method: 'delete',
      path: '/api/v1/households/{id}/invites/{inviteId}',
    },
    options.signal,
  );
}
export type DeleteApiV1HouseholdsByIdInvitesByInviteIdResponse = Awaited<
  ReturnType<typeof deleteApiV1HouseholdsByIdInvitesByInviteId>
>;

export type DeleteApiV1HouseholdsByIdListsByListIdRequest = LegacyRequest<
  Omit<
    FetchOptions<WireOperation<operations['deleteApiV1HouseholdsByIdListsByListId']>>,
    'parseAs'
  >,
  never
>;
export function deleteApiV1HouseholdsByIdListsByListId(
  client: HommikClient,
  options: DeleteApiV1HouseholdsByIdListsByListIdRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.DELETE('/api/v1/households/{id}/lists/{listId}', {
        ...options,
        signal: requestSignal(signal, options.signal),
      }),
    {
      id: 'deleteApiV1HouseholdsByIdListsByListId',
      method: 'delete',
      path: '/api/v1/households/{id}/lists/{listId}',
    },
    options.signal,
  );
}
export type DeleteApiV1HouseholdsByIdListsByListIdResponse = Awaited<
  ReturnType<typeof deleteApiV1HouseholdsByIdListsByListId>
>;

export type DeleteApiV1HouseholdsByIdListsByListIdItemsByItemIdRequest = LegacyRequest<
  Omit<
    FetchOptions<WireOperation<operations['deleteApiV1HouseholdsByIdListsByListIdItemsByItemId']>>,
    'parseAs'
  >,
  never
>;
export function deleteApiV1HouseholdsByIdListsByListIdItemsByItemId(
  client: HommikClient,
  options: DeleteApiV1HouseholdsByIdListsByListIdItemsByItemIdRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.DELETE('/api/v1/households/{id}/lists/{listId}/items/{itemId}', {
        ...options,
        signal: requestSignal(signal, options.signal),
      }),
    {
      id: 'deleteApiV1HouseholdsByIdListsByListIdItemsByItemId',
      method: 'delete',
      path: '/api/v1/households/{id}/lists/{listId}/items/{itemId}',
    },
    options.signal,
  );
}
export type DeleteApiV1HouseholdsByIdListsByListIdItemsByItemIdResponse = Awaited<
  ReturnType<typeof deleteApiV1HouseholdsByIdListsByListIdItemsByItemId>
>;

export type DeleteApiV1HouseholdsByIdMembersByUserIdRequest = LegacyRequest<
  Omit<
    FetchOptions<WireOperation<operations['deleteApiV1HouseholdsByIdMembersByUserId']>>,
    'parseAs'
  >,
  never
>;
export function deleteApiV1HouseholdsByIdMembersByUserId(
  client: HommikClient,
  options: DeleteApiV1HouseholdsByIdMembersByUserIdRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.DELETE('/api/v1/households/{id}/members/{userId}', {
        ...options,
        signal: requestSignal(signal, options.signal),
      }),
    {
      id: 'deleteApiV1HouseholdsByIdMembersByUserId',
      method: 'delete',
      path: '/api/v1/households/{id}/members/{userId}',
    },
    options.signal,
  );
}
export type DeleteApiV1HouseholdsByIdMembersByUserIdResponse = Awaited<
  ReturnType<typeof deleteApiV1HouseholdsByIdMembersByUserId>
>;

export type DeleteApiV1HouseholdsByIdNotesByNoteIdRequest = LegacyRequest<
  Omit<
    FetchOptions<WireOperation<operations['deleteApiV1HouseholdsByIdNotesByNoteId']>>,
    'parseAs'
  >,
  never
>;
export function deleteApiV1HouseholdsByIdNotesByNoteId(
  client: HommikClient,
  options: DeleteApiV1HouseholdsByIdNotesByNoteIdRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.DELETE('/api/v1/households/{id}/notes/{noteId}', {
        ...options,
        signal: requestSignal(signal, options.signal),
      }),
    {
      id: 'deleteApiV1HouseholdsByIdNotesByNoteId',
      method: 'delete',
      path: '/api/v1/households/{id}/notes/{noteId}',
    },
    options.signal,
  );
}
export type DeleteApiV1HouseholdsByIdNotesByNoteIdResponse = Awaited<
  ReturnType<typeof deleteApiV1HouseholdsByIdNotesByNoteId>
>;

export type DeleteApiV1HouseholdsByIdRemindersByReminderIdRequest = LegacyRequest<
  Omit<
    FetchOptions<WireOperation<operations['deleteApiV1HouseholdsByIdRemindersByReminderId']>>,
    'parseAs'
  >,
  never
>;
export function deleteApiV1HouseholdsByIdRemindersByReminderId(
  client: HommikClient,
  options: DeleteApiV1HouseholdsByIdRemindersByReminderIdRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.DELETE('/api/v1/households/{id}/reminders/{reminderId}', {
        ...options,
        signal: requestSignal(signal, options.signal),
      }),
    {
      id: 'deleteApiV1HouseholdsByIdRemindersByReminderId',
      method: 'delete',
      path: '/api/v1/households/{id}/reminders/{reminderId}',
    },
    options.signal,
  );
}
export type DeleteApiV1HouseholdsByIdRemindersByReminderIdResponse = Awaited<
  ReturnType<typeof deleteApiV1HouseholdsByIdRemindersByReminderId>
>;

export type DeleteApiV1MeRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['deleteApiV1Me']>>, 'parseAs'>,
  never
>;
export function deleteApiV1Me(client: HommikClient, options: DeleteApiV1MeRequest) {
  return client.execute(
    (signal) =>
      client.raw.DELETE('/api/v1/me', {
        ...options,
        signal: requestSignal(signal, options.signal),
      }),
    { id: 'deleteApiV1Me', method: 'delete', path: '/api/v1/me' },
    options.signal,
  );
}
export type DeleteApiV1MeResponse = Awaited<ReturnType<typeof deleteApiV1Me>>;

export type DeleteApiV1MeAlertRulesRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['deleteApiV1MeAlertRules']>>, 'parseAs'>,
  never
>;
export function deleteApiV1MeAlertRules(
  client: HommikClient,
  options: DeleteApiV1MeAlertRulesRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.DELETE('/api/v1/me/alert-rules', {
        ...options,
        signal: requestSignal(signal, options.signal),
      }),
    { id: 'deleteApiV1MeAlertRules', method: 'delete', path: '/api/v1/me/alert-rules' },
    options.signal,
  );
}
export type DeleteApiV1MeAlertRulesResponse = Awaited<ReturnType<typeof deleteApiV1MeAlertRules>>;

export type DeleteApiV1MeAlertRulesByIdRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['deleteApiV1MeAlertRulesById']>>, 'parseAs'>,
  never
>;
export function deleteApiV1MeAlertRulesById(
  client: HommikClient,
  options: DeleteApiV1MeAlertRulesByIdRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.DELETE('/api/v1/me/alert-rules/{id}', {
        ...options,
        signal: requestSignal(signal, options.signal),
      }),
    { id: 'deleteApiV1MeAlertRulesById', method: 'delete', path: '/api/v1/me/alert-rules/{id}' },
    options.signal,
  );
}
export type DeleteApiV1MeAlertRulesByIdResponse = Awaited<
  ReturnType<typeof deleteApiV1MeAlertRulesById>
>;

export type DeleteApiV1MeAlertsByIdRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['deleteApiV1MeAlertsById']>>, 'parseAs'>,
  never
>;
export function deleteApiV1MeAlertsById(
  client: HommikClient,
  options: DeleteApiV1MeAlertsByIdRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.DELETE('/api/v1/me/alerts/{id}', {
        ...options,
        signal: requestSignal(signal, options.signal),
      }),
    { id: 'deleteApiV1MeAlertsById', method: 'delete', path: '/api/v1/me/alerts/{id}' },
    options.signal,
  );
}
export type DeleteApiV1MeAlertsByIdResponse = Awaited<ReturnType<typeof deleteApiV1MeAlertsById>>;

export type DeleteApiV1MeAutomationsByIdRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['deleteApiV1MeAutomationsById']>>, 'parseAs'>,
  never
>;
export function deleteApiV1MeAutomationsById(
  client: HommikClient,
  options: DeleteApiV1MeAutomationsByIdRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.DELETE('/api/v1/me/automations/{id}', {
        ...options,
        signal: requestSignal(signal, options.signal),
      }),
    { id: 'deleteApiV1MeAutomationsById', method: 'delete', path: '/api/v1/me/automations/{id}' },
    options.signal,
  );
}
export type DeleteApiV1MeAutomationsByIdResponse = Awaited<
  ReturnType<typeof deleteApiV1MeAutomationsById>
>;

export type DeleteApiV1MeCalendarsByIdRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['deleteApiV1MeCalendarsById']>>, 'parseAs'>,
  never
>;
export function deleteApiV1MeCalendarsById(
  client: HommikClient,
  options: DeleteApiV1MeCalendarsByIdRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.DELETE('/api/v1/me/calendars/{id}', {
        ...options,
        signal: requestSignal(signal, options.signal),
      }),
    { id: 'deleteApiV1MeCalendarsById', method: 'delete', path: '/api/v1/me/calendars/{id}' },
    options.signal,
  );
}
export type DeleteApiV1MeCalendarsByIdResponse = Awaited<
  ReturnType<typeof deleteApiV1MeCalendarsById>
>;

export type DeleteApiV1MeCalendarsConnectionsByIdRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['deleteApiV1MeCalendarsConnectionsById']>>, 'parseAs'>,
  never
>;
export function deleteApiV1MeCalendarsConnectionsById(
  client: HommikClient,
  options: DeleteApiV1MeCalendarsConnectionsByIdRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.DELETE('/api/v1/me/calendars/connections/{id}', {
        ...options,
        signal: requestSignal(signal, options.signal),
      }),
    {
      id: 'deleteApiV1MeCalendarsConnectionsById',
      method: 'delete',
      path: '/api/v1/me/calendars/connections/{id}',
    },
    options.signal,
  );
}
export type DeleteApiV1MeCalendarsConnectionsByIdResponse = Awaited<
  ReturnType<typeof deleteApiV1MeCalendarsConnectionsById>
>;

export type DeleteApiV1MeDevicesByIdRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['deleteApiV1MeDevicesById']>>, 'parseAs'>,
  never
>;
export function deleteApiV1MeDevicesById(
  client: HommikClient,
  options: DeleteApiV1MeDevicesByIdRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.DELETE('/api/v1/me/devices/{id}', {
        ...options,
        signal: requestSignal(signal, options.signal),
      }),
    { id: 'deleteApiV1MeDevicesById', method: 'delete', path: '/api/v1/me/devices/{id}' },
    options.signal,
  );
}
export type DeleteApiV1MeDevicesByIdResponse = Awaited<ReturnType<typeof deleteApiV1MeDevicesById>>;

export type DeleteApiV1MeDevicesByIdLogConsentsByConsentIdRequest = LegacyRequest<
  Omit<
    FetchOptions<WireOperation<operations['deleteApiV1MeDevicesByIdLogConsentsByConsentId']>>,
    'parseAs'
  >,
  never
>;
export function deleteApiV1MeDevicesByIdLogConsentsByConsentId(
  client: HommikClient,
  options: DeleteApiV1MeDevicesByIdLogConsentsByConsentIdRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.DELETE('/api/v1/me/devices/{id}/log-consents/{consentId}', {
        ...options,
        signal: requestSignal(signal, options.signal),
      }),
    {
      id: 'deleteApiV1MeDevicesByIdLogConsentsByConsentId',
      method: 'delete',
      path: '/api/v1/me/devices/{id}/log-consents/{consentId}',
    },
    options.signal,
  );
}
export type DeleteApiV1MeDevicesByIdLogConsentsByConsentIdResponse = Awaited<
  ReturnType<typeof deleteApiV1MeDevicesByIdLogConsentsByConsentId>
>;

export type DeleteApiV1MeHistoryRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['deleteApiV1MeHistory']>>, 'parseAs'>,
  never
>;
export function deleteApiV1MeHistory(
  client: HommikClient,
  options: DeleteApiV1MeHistoryRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.DELETE('/api/v1/me/history', {
        ...options,
        signal: requestSignal(signal, options.signal),
      }),
    { id: 'deleteApiV1MeHistory', method: 'delete', path: '/api/v1/me/history' },
    options.signal,
  );
}
export type DeleteApiV1MeHistoryResponse = Awaited<ReturnType<typeof deleteApiV1MeHistory>>;

export type DeleteApiV1MeImagesByIdRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['deleteApiV1MeImagesById']>>, 'parseAs'>,
  never
>;
export function deleteApiV1MeImagesById(
  client: HommikClient,
  options: DeleteApiV1MeImagesByIdRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.DELETE('/api/v1/me/images/{id}', {
        ...options,
        signal: requestSignal(signal, options.signal),
      }),
    { id: 'deleteApiV1MeImagesById', method: 'delete', path: '/api/v1/me/images/{id}' },
    options.signal,
  );
}
export type DeleteApiV1MeImagesByIdResponse = Awaited<ReturnType<typeof deleteApiV1MeImagesById>>;

export type DeleteApiV1MeIntegrationsHomeassistantRequest = LegacyRequest<
  Omit<
    FetchOptions<WireOperation<operations['deleteApiV1MeIntegrationsHomeassistant']>>,
    'parseAs'
  >,
  never
>;
export function deleteApiV1MeIntegrationsHomeassistant(
  client: HommikClient,
  options: DeleteApiV1MeIntegrationsHomeassistantRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.DELETE('/api/v1/me/integrations/homeassistant', {
        ...options,
        signal: requestSignal(signal, options.signal),
      }),
    {
      id: 'deleteApiV1MeIntegrationsHomeassistant',
      method: 'delete',
      path: '/api/v1/me/integrations/homeassistant',
    },
    options.signal,
  );
}
export type DeleteApiV1MeIntegrationsHomeassistantResponse = Awaited<
  ReturnType<typeof deleteApiV1MeIntegrationsHomeassistant>
>;

export type DeleteApiV1MeIntegrationsShellyByIdRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['deleteApiV1MeIntegrationsShellyById']>>, 'parseAs'>,
  never
>;
export function deleteApiV1MeIntegrationsShellyById(
  client: HommikClient,
  options: DeleteApiV1MeIntegrationsShellyByIdRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.DELETE('/api/v1/me/integrations/shelly/{id}', {
        ...options,
        signal: requestSignal(signal, options.signal),
      }),
    {
      id: 'deleteApiV1MeIntegrationsShellyById',
      method: 'delete',
      path: '/api/v1/me/integrations/shelly/{id}',
    },
    options.signal,
  );
}
export type DeleteApiV1MeIntegrationsShellyByIdResponse = Awaited<
  ReturnType<typeof deleteApiV1MeIntegrationsShellyById>
>;

export type DeleteApiV1MeNewsFiltersByIdRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['deleteApiV1MeNewsFiltersById']>>, 'parseAs'>,
  never
>;
export function deleteApiV1MeNewsFiltersById(
  client: HommikClient,
  options: DeleteApiV1MeNewsFiltersByIdRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.DELETE('/api/v1/me/news-filters/{id}', {
        ...options,
        signal: requestSignal(signal, options.signal),
      }),
    { id: 'deleteApiV1MeNewsFiltersById', method: 'delete', path: '/api/v1/me/news-filters/{id}' },
    options.signal,
  );
}
export type DeleteApiV1MeNewsFiltersByIdResponse = Awaited<
  ReturnType<typeof deleteApiV1MeNewsFiltersById>
>;

export type DeleteApiV1MeParcelsByIdRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['deleteApiV1MeParcelsById']>>, 'parseAs'>,
  never
>;
export function deleteApiV1MeParcelsById(
  client: HommikClient,
  options: DeleteApiV1MeParcelsByIdRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.DELETE('/api/v1/me/parcels/{id}', {
        ...options,
        signal: requestSignal(signal, options.signal),
      }),
    { id: 'deleteApiV1MeParcelsById', method: 'delete', path: '/api/v1/me/parcels/{id}' },
    options.signal,
  );
}
export type DeleteApiV1MeParcelsByIdResponse = Awaited<ReturnType<typeof deleteApiV1MeParcelsById>>;

export type DeleteApiV1MePortfolioByIdRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['deleteApiV1MePortfolioById']>>, 'parseAs'>,
  never
>;
export function deleteApiV1MePortfolioById(
  client: HommikClient,
  options: DeleteApiV1MePortfolioByIdRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.DELETE('/api/v1/me/portfolio/{id}', {
        ...options,
        signal: requestSignal(signal, options.signal),
      }),
    { id: 'deleteApiV1MePortfolioById', method: 'delete', path: '/api/v1/me/portfolio/{id}' },
    options.signal,
  );
}
export type DeleteApiV1MePortfolioByIdResponse = Awaited<
  ReturnType<typeof deleteApiV1MePortfolioById>
>;

export type DeleteApiV1MePushSubscriptionsByIdRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['deleteApiV1MePushSubscriptionsById']>>, 'parseAs'>,
  never
>;
export function deleteApiV1MePushSubscriptionsById(
  client: HommikClient,
  options: DeleteApiV1MePushSubscriptionsByIdRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.DELETE('/api/v1/me/push-subscriptions/{id}', {
        ...options,
        signal: requestSignal(signal, options.signal),
      }),
    {
      id: 'deleteApiV1MePushSubscriptionsById',
      method: 'delete',
      path: '/api/v1/me/push-subscriptions/{id}',
    },
    options.signal,
  );
}
export type DeleteApiV1MePushSubscriptionsByIdResponse = Awaited<
  ReturnType<typeof deleteApiV1MePushSubscriptionsById>
>;

export type DeleteApiV1MeSavedByArticleIdRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['deleteApiV1MeSavedByArticleId']>>, 'parseAs'>,
  never
>;
export function deleteApiV1MeSavedByArticleId(
  client: HommikClient,
  options: DeleteApiV1MeSavedByArticleIdRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.DELETE('/api/v1/me/saved/{articleId}', {
        ...options,
        signal: requestSignal(signal, options.signal),
      }),
    { id: 'deleteApiV1MeSavedByArticleId', method: 'delete', path: '/api/v1/me/saved/{articleId}' },
    options.signal,
  );
}
export type DeleteApiV1MeSavedByArticleIdResponse = Awaited<
  ReturnType<typeof deleteApiV1MeSavedByArticleId>
>;

export type DeleteApiV1MeStopsByStopIdRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['deleteApiV1MeStopsByStopId']>>, 'parseAs'>,
  never
>;
export function deleteApiV1MeStopsByStopId(
  client: HommikClient,
  options: DeleteApiV1MeStopsByStopIdRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.DELETE('/api/v1/me/stops/{stopId}', {
        ...options,
        signal: requestSignal(signal, options.signal),
      }),
    { id: 'deleteApiV1MeStopsByStopId', method: 'delete', path: '/api/v1/me/stops/{stopId}' },
    options.signal,
  );
}
export type DeleteApiV1MeStopsByStopIdResponse = Awaited<
  ReturnType<typeof deleteApiV1MeStopsByStopId>
>;

export type GetApiOpenapiJsonRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiOpenapiJson']>>, 'parseAs'>,
  never
>;
export function getApiOpenapiJson(client: HommikClient, options: GetApiOpenapiJsonRequest = {}) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/openapi.json', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiOpenapiJson', method: 'get', path: '/api/openapi.json' },
    options.signal,
  );
}
export type GetApiOpenapiJsonResponse = Awaited<ReturnType<typeof getApiOpenapiJson>>;

export type GetApiV1AdminAnalyticsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1AdminAnalytics']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1AdminAnalytics(
  client: HommikClient,
  options: GetApiV1AdminAnalyticsRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/admin/analytics', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1AdminAnalytics', method: 'get', path: '/api/v1/admin/analytics' },
    options.signal,
  );
}
export type GetApiV1AdminAnalyticsResponse = Awaited<ReturnType<typeof getApiV1AdminAnalytics>>;

export type GetApiV1AdminAnalyticsV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1AdminAnalytics']>>,
  'parseAs'
>;
export function getApiV1AdminAnalyticsV2(
  client: HommikClient,
  options: GetApiV1AdminAnalyticsV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/admin/analytics', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1AdminAnalyticsV2',
      method: 'get',
      path: '/api/v1/admin/analytics',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1AdminAnalyticsV2Response = Awaited<ReturnType<typeof getApiV1AdminAnalyticsV2>>;

export type GetApiV1AdminAuditLogRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1AdminAuditLog']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1AdminAuditLog(client: HommikClient, options: GetApiV1AdminAuditLogRequest) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/admin/audit-log', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1AdminAuditLog', method: 'get', path: '/api/v1/admin/audit-log' },
    options.signal,
  );
}
export type GetApiV1AdminAuditLogResponse = Awaited<ReturnType<typeof getApiV1AdminAuditLog>>;

export type GetApiV1AdminAuditLogV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1AdminAuditLog']>>,
  'parseAs'
>;
export function getApiV1AdminAuditLogV2(
  client: HommikClient,
  options: GetApiV1AdminAuditLogV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/admin/audit-log', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1AdminAuditLogV2',
      method: 'get',
      path: '/api/v1/admin/audit-log',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1AdminAuditLogV2Response = Awaited<ReturnType<typeof getApiV1AdminAuditLogV2>>;

export type GetApiV1AdminBroadcastsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1AdminBroadcasts']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1AdminBroadcasts(
  client: HommikClient,
  options: GetApiV1AdminBroadcastsRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/admin/broadcasts', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1AdminBroadcasts', method: 'get', path: '/api/v1/admin/broadcasts' },
    options.signal,
  );
}
export type GetApiV1AdminBroadcastsResponse = Awaited<ReturnType<typeof getApiV1AdminBroadcasts>>;

export type GetApiV1AdminBroadcastsV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1AdminBroadcasts']>>,
  'parseAs'
>;
export function getApiV1AdminBroadcastsV2(
  client: HommikClient,
  options: GetApiV1AdminBroadcastsV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/admin/broadcasts', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1AdminBroadcastsV2',
      method: 'get',
      path: '/api/v1/admin/broadcasts',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1AdminBroadcastsV2Response = Awaited<
  ReturnType<typeof getApiV1AdminBroadcastsV2>
>;

export type GetApiV1AdminClassifierExamplesRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1AdminClassifierExamples']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1AdminClassifierExamples(
  client: HommikClient,
  options: GetApiV1AdminClassifierExamplesRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/admin/classifier-examples', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1AdminClassifierExamples',
      method: 'get',
      path: '/api/v1/admin/classifier-examples',
    },
    options.signal,
  );
}
export type GetApiV1AdminClassifierExamplesResponse = Awaited<
  ReturnType<typeof getApiV1AdminClassifierExamples>
>;

export type GetApiV1AdminClassifierExamplesV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1AdminClassifierExamples']>>,
  'parseAs'
>;
export function getApiV1AdminClassifierExamplesV2(
  client: HommikClient,
  options: GetApiV1AdminClassifierExamplesV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/admin/classifier-examples', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1AdminClassifierExamplesV2',
      method: 'get',
      path: '/api/v1/admin/classifier-examples',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1AdminClassifierExamplesV2Response = Awaited<
  ReturnType<typeof getApiV1AdminClassifierExamplesV2>
>;

export type GetApiV1AdminClassifiersAccuracyRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1AdminClassifiersAccuracy']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1AdminClassifiersAccuracy(
  client: HommikClient,
  options: GetApiV1AdminClassifiersAccuracyRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/admin/classifiers/accuracy', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1AdminClassifiersAccuracy',
      method: 'get',
      path: '/api/v1/admin/classifiers/accuracy',
    },
    options.signal,
  );
}
export type GetApiV1AdminClassifiersAccuracyResponse = Awaited<
  ReturnType<typeof getApiV1AdminClassifiersAccuracy>
>;

export type GetApiV1AdminClassifiersAccuracyV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1AdminClassifiersAccuracy']>>,
  'parseAs'
>;
export function getApiV1AdminClassifiersAccuracyV2(
  client: HommikClient,
  options: GetApiV1AdminClassifiersAccuracyV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/admin/classifiers/accuracy', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1AdminClassifiersAccuracyV2',
      method: 'get',
      path: '/api/v1/admin/classifiers/accuracy',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1AdminClassifiersAccuracyV2Response = Awaited<
  ReturnType<typeof getApiV1AdminClassifiersAccuracyV2>
>;

export type GetApiV1AdminClassifiersStatusRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1AdminClassifiersStatus']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1AdminClassifiersStatus(
  client: HommikClient,
  options: GetApiV1AdminClassifiersStatusRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/admin/classifiers/status', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1AdminClassifiersStatus',
      method: 'get',
      path: '/api/v1/admin/classifiers/status',
    },
    options.signal,
  );
}
export type GetApiV1AdminClassifiersStatusResponse = Awaited<
  ReturnType<typeof getApiV1AdminClassifiersStatus>
>;

export type GetApiV1AdminClassifiersStatusV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1AdminClassifiersStatus']>>,
  'parseAs'
>;
export function getApiV1AdminClassifiersStatusV2(
  client: HommikClient,
  options: GetApiV1AdminClassifiersStatusV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/admin/classifiers/status', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1AdminClassifiersStatusV2',
      method: 'get',
      path: '/api/v1/admin/classifiers/status',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1AdminClassifiersStatusV2Response = Awaited<
  ReturnType<typeof getApiV1AdminClassifiersStatusV2>
>;

export type GetApiV1AdminClientErrorsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1AdminClientErrors']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1AdminClientErrors(
  client: HommikClient,
  options: GetApiV1AdminClientErrorsRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/admin/client-errors', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1AdminClientErrors', method: 'get', path: '/api/v1/admin/client-errors' },
    options.signal,
  );
}
export type GetApiV1AdminClientErrorsResponse = Awaited<
  ReturnType<typeof getApiV1AdminClientErrors>
>;

export type GetApiV1AdminClientErrorsV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1AdminClientErrors']>>,
  'parseAs'
>;
export function getApiV1AdminClientErrorsV2(
  client: HommikClient,
  options: GetApiV1AdminClientErrorsV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/admin/client-errors', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1AdminClientErrorsV2',
      method: 'get',
      path: '/api/v1/admin/client-errors',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1AdminClientErrorsV2Response = Awaited<
  ReturnType<typeof getApiV1AdminClientErrorsV2>
>;

export type GetApiV1AdminCuratedStoriesRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1AdminCuratedStories']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1AdminCuratedStories(
  client: HommikClient,
  options: GetApiV1AdminCuratedStoriesRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/admin/curated-stories', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1AdminCuratedStories', method: 'get', path: '/api/v1/admin/curated-stories' },
    options.signal,
  );
}
export type GetApiV1AdminCuratedStoriesResponse = Awaited<
  ReturnType<typeof getApiV1AdminCuratedStories>
>;

export type GetApiV1AdminCuratedStoriesV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1AdminCuratedStories']>>,
  'parseAs'
>;
export function getApiV1AdminCuratedStoriesV2(
  client: HommikClient,
  options: GetApiV1AdminCuratedStoriesV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/admin/curated-stories', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1AdminCuratedStoriesV2',
      method: 'get',
      path: '/api/v1/admin/curated-stories',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1AdminCuratedStoriesV2Response = Awaited<
  ReturnType<typeof getApiV1AdminCuratedStoriesV2>
>;

export type GetApiV1AdminDataQualityRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1AdminDataQuality']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1AdminDataQuality(
  client: HommikClient,
  options: GetApiV1AdminDataQualityRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/admin/data-quality', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1AdminDataQuality', method: 'get', path: '/api/v1/admin/data-quality' },
    options.signal,
  );
}
export type GetApiV1AdminDataQualityResponse = Awaited<ReturnType<typeof getApiV1AdminDataQuality>>;

export type GetApiV1AdminDataQualityV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1AdminDataQuality']>>,
  'parseAs'
>;
export function getApiV1AdminDataQualityV2(
  client: HommikClient,
  options: GetApiV1AdminDataQualityV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/admin/data-quality', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1AdminDataQualityV2',
      method: 'get',
      path: '/api/v1/admin/data-quality',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1AdminDataQualityV2Response = Awaited<
  ReturnType<typeof getApiV1AdminDataQualityV2>
>;

export type GetApiV1AdminDataQualityAlertsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1AdminDataQualityAlerts']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1AdminDataQualityAlerts(
  client: HommikClient,
  options: GetApiV1AdminDataQualityAlertsRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/admin/data-quality/alerts', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1AdminDataQualityAlerts',
      method: 'get',
      path: '/api/v1/admin/data-quality/alerts',
    },
    options.signal,
  );
}
export type GetApiV1AdminDataQualityAlertsResponse = Awaited<
  ReturnType<typeof getApiV1AdminDataQualityAlerts>
>;

export type GetApiV1AdminDataQualityAlertsV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1AdminDataQualityAlerts']>>,
  'parseAs'
>;
export function getApiV1AdminDataQualityAlertsV2(
  client: HommikClient,
  options: GetApiV1AdminDataQualityAlertsV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/admin/data-quality/alerts', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1AdminDataQualityAlertsV2',
      method: 'get',
      path: '/api/v1/admin/data-quality/alerts',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1AdminDataQualityAlertsV2Response = Awaited<
  ReturnType<typeof getApiV1AdminDataQualityAlertsV2>
>;

export type GetApiV1AdminDataSourcesRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1AdminDataSources']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1AdminDataSources(
  client: HommikClient,
  options: GetApiV1AdminDataSourcesRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/admin/data-sources', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1AdminDataSources', method: 'get', path: '/api/v1/admin/data-sources' },
    options.signal,
  );
}
export type GetApiV1AdminDataSourcesResponse = Awaited<ReturnType<typeof getApiV1AdminDataSources>>;

export type GetApiV1AdminDataSourcesV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1AdminDataSources']>>,
  'parseAs'
>;
export function getApiV1AdminDataSourcesV2(
  client: HommikClient,
  options: GetApiV1AdminDataSourcesV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/admin/data-sources', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1AdminDataSourcesV2',
      method: 'get',
      path: '/api/v1/admin/data-sources',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1AdminDataSourcesV2Response = Awaited<
  ReturnType<typeof getApiV1AdminDataSourcesV2>
>;

export type GetApiV1AdminDeadLettersRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1AdminDeadLetters']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1AdminDeadLetters(
  client: HommikClient,
  options: GetApiV1AdminDeadLettersRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/admin/dead-letters', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1AdminDeadLetters', method: 'get', path: '/api/v1/admin/dead-letters' },
    options.signal,
  );
}
export type GetApiV1AdminDeadLettersResponse = Awaited<ReturnType<typeof getApiV1AdminDeadLetters>>;

export type GetApiV1AdminDeadLettersV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1AdminDeadLetters']>>,
  'parseAs'
>;
export function getApiV1AdminDeadLettersV2(
  client: HommikClient,
  options: GetApiV1AdminDeadLettersV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/admin/dead-letters', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1AdminDeadLettersV2',
      method: 'get',
      path: '/api/v1/admin/dead-letters',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1AdminDeadLettersV2Response = Awaited<
  ReturnType<typeof getApiV1AdminDeadLettersV2>
>;

export type GetApiV1AdminDeviceReleasesRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1AdminDeviceReleases']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1AdminDeviceReleases(
  client: HommikClient,
  options: GetApiV1AdminDeviceReleasesRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/admin/device-releases', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1AdminDeviceReleases', method: 'get', path: '/api/v1/admin/device-releases' },
    options.signal,
  );
}
export type GetApiV1AdminDeviceReleasesResponse = Awaited<
  ReturnType<typeof getApiV1AdminDeviceReleases>
>;

export type GetApiV1AdminDeviceReleasesV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1AdminDeviceReleases']>>,
  'parseAs'
>;
export function getApiV1AdminDeviceReleasesV2(
  client: HommikClient,
  options: GetApiV1AdminDeviceReleasesV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/admin/device-releases', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1AdminDeviceReleasesV2',
      method: 'get',
      path: '/api/v1/admin/device-releases',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1AdminDeviceReleasesV2Response = Awaited<
  ReturnType<typeof getApiV1AdminDeviceReleasesV2>
>;

export type GetApiV1AdminDevicesRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1AdminDevices']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1AdminDevices(
  client: HommikClient,
  options: GetApiV1AdminDevicesRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/admin/devices', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1AdminDevices', method: 'get', path: '/api/v1/admin/devices' },
    options.signal,
  );
}
export type GetApiV1AdminDevicesResponse = Awaited<ReturnType<typeof getApiV1AdminDevices>>;

export type GetApiV1AdminDevicesV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1AdminDevices']>>,
  'parseAs'
>;
export function getApiV1AdminDevicesV2(
  client: HommikClient,
  options: GetApiV1AdminDevicesV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/admin/devices', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1AdminDevicesV2', method: 'get', path: '/api/v1/admin/devices', canonical: true },
    options.signal,
  );
}
export type GetApiV1AdminDevicesV2Response = Awaited<ReturnType<typeof getApiV1AdminDevicesV2>>;

export type GetApiV1AdminDevicesByIdRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1AdminDevicesById']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1AdminDevicesById(
  client: HommikClient,
  options: GetApiV1AdminDevicesByIdRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/admin/devices/{id}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1AdminDevicesById', method: 'get', path: '/api/v1/admin/devices/{id}' },
    options.signal,
  );
}
export type GetApiV1AdminDevicesByIdResponse = Awaited<ReturnType<typeof getApiV1AdminDevicesById>>;

export type GetApiV1AdminDevicesByIdV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1AdminDevicesById']>>,
  'parseAs'
>;
export function getApiV1AdminDevicesByIdV2(
  client: HommikClient,
  options: GetApiV1AdminDevicesByIdV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/admin/devices/{id}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1AdminDevicesByIdV2',
      method: 'get',
      path: '/api/v1/admin/devices/{id}',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1AdminDevicesByIdV2Response = Awaited<
  ReturnType<typeof getApiV1AdminDevicesByIdV2>
>;

export type GetApiV1AdminDevicesByIdLogRequestsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1AdminDevicesByIdLogRequests']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1AdminDevicesByIdLogRequests(
  client: HommikClient,
  options: GetApiV1AdminDevicesByIdLogRequestsRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/admin/devices/{id}/log-requests', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1AdminDevicesByIdLogRequests',
      method: 'get',
      path: '/api/v1/admin/devices/{id}/log-requests',
    },
    options.signal,
  );
}
export type GetApiV1AdminDevicesByIdLogRequestsResponse = Awaited<
  ReturnType<typeof getApiV1AdminDevicesByIdLogRequests>
>;

export type GetApiV1AdminDevicesByIdLogRequestsV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1AdminDevicesByIdLogRequests']>>,
  'parseAs'
>;
export function getApiV1AdminDevicesByIdLogRequestsV2(
  client: HommikClient,
  options: GetApiV1AdminDevicesByIdLogRequestsV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/admin/devices/{id}/log-requests', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1AdminDevicesByIdLogRequestsV2',
      method: 'get',
      path: '/api/v1/admin/devices/{id}/log-requests',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1AdminDevicesByIdLogRequestsV2Response = Awaited<
  ReturnType<typeof getApiV1AdminDevicesByIdLogRequestsV2>
>;

export type GetApiV1AdminDevicesByIdLogRequestsByRequestIdRequest = LegacyRequest<
  Omit<
    FetchOptions<WireOperation<operations['getApiV1AdminDevicesByIdLogRequestsByRequestId']>>,
    'parseAs'
  >,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1AdminDevicesByIdLogRequestsByRequestId(
  client: HommikClient,
  options: GetApiV1AdminDevicesByIdLogRequestsByRequestIdRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/admin/devices/{id}/log-requests/{requestId}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1AdminDevicesByIdLogRequestsByRequestId',
      method: 'get',
      path: '/api/v1/admin/devices/{id}/log-requests/{requestId}',
    },
    options.signal,
  );
}
export type GetApiV1AdminDevicesByIdLogRequestsByRequestIdResponse = Awaited<
  ReturnType<typeof getApiV1AdminDevicesByIdLogRequestsByRequestId>
>;

export type GetApiV1AdminDevicesByIdLogRequestsByRequestIdV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1AdminDevicesByIdLogRequestsByRequestId']>>,
  'parseAs'
>;
export function getApiV1AdminDevicesByIdLogRequestsByRequestIdV2(
  client: HommikClient,
  options: GetApiV1AdminDevicesByIdLogRequestsByRequestIdV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/admin/devices/{id}/log-requests/{requestId}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1AdminDevicesByIdLogRequestsByRequestIdV2',
      method: 'get',
      path: '/api/v1/admin/devices/{id}/log-requests/{requestId}',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1AdminDevicesByIdLogRequestsByRequestIdV2Response = Awaited<
  ReturnType<typeof getApiV1AdminDevicesByIdLogRequestsByRequestIdV2>
>;

export type GetApiV1AdminEmailDeliveriesRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1AdminEmailDeliveries']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1AdminEmailDeliveries(
  client: HommikClient,
  options: GetApiV1AdminEmailDeliveriesRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/admin/email/deliveries', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1AdminEmailDeliveries', method: 'get', path: '/api/v1/admin/email/deliveries' },
    options.signal,
  );
}
export type GetApiV1AdminEmailDeliveriesResponse = Awaited<
  ReturnType<typeof getApiV1AdminEmailDeliveries>
>;

export type GetApiV1AdminEmailDeliveriesV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1AdminEmailDeliveries']>>,
  'parseAs'
>;
export function getApiV1AdminEmailDeliveriesV2(
  client: HommikClient,
  options: GetApiV1AdminEmailDeliveriesV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/admin/email/deliveries', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1AdminEmailDeliveriesV2',
      method: 'get',
      path: '/api/v1/admin/email/deliveries',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1AdminEmailDeliveriesV2Response = Awaited<
  ReturnType<typeof getApiV1AdminEmailDeliveriesV2>
>;

export type GetApiV1AdminEmailSuppressionsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1AdminEmailSuppressions']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1AdminEmailSuppressions(
  client: HommikClient,
  options: GetApiV1AdminEmailSuppressionsRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/admin/email/suppressions', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1AdminEmailSuppressions',
      method: 'get',
      path: '/api/v1/admin/email/suppressions',
    },
    options.signal,
  );
}
export type GetApiV1AdminEmailSuppressionsResponse = Awaited<
  ReturnType<typeof getApiV1AdminEmailSuppressions>
>;

export type GetApiV1AdminEmailSuppressionsV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1AdminEmailSuppressions']>>,
  'parseAs'
>;
export function getApiV1AdminEmailSuppressionsV2(
  client: HommikClient,
  options: GetApiV1AdminEmailSuppressionsV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/admin/email/suppressions', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1AdminEmailSuppressionsV2',
      method: 'get',
      path: '/api/v1/admin/email/suppressions',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1AdminEmailSuppressionsV2Response = Awaited<
  ReturnType<typeof getApiV1AdminEmailSuppressionsV2>
>;

export type GetApiV1AdminExperimentsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1AdminExperiments']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1AdminExperiments(
  client: HommikClient,
  options: GetApiV1AdminExperimentsRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/admin/experiments', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1AdminExperiments', method: 'get', path: '/api/v1/admin/experiments' },
    options.signal,
  );
}
export type GetApiV1AdminExperimentsResponse = Awaited<ReturnType<typeof getApiV1AdminExperiments>>;

export type GetApiV1AdminExperimentsV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1AdminExperiments']>>,
  'parseAs'
>;
export function getApiV1AdminExperimentsV2(
  client: HommikClient,
  options: GetApiV1AdminExperimentsV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/admin/experiments', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1AdminExperimentsV2',
      method: 'get',
      path: '/api/v1/admin/experiments',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1AdminExperimentsV2Response = Awaited<
  ReturnType<typeof getApiV1AdminExperimentsV2>
>;

export type GetApiV1AdminExperimentsByIdResultsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1AdminExperimentsByIdResults']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1AdminExperimentsByIdResults(
  client: HommikClient,
  options: GetApiV1AdminExperimentsByIdResultsRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/admin/experiments/{id}/results', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1AdminExperimentsByIdResults',
      method: 'get',
      path: '/api/v1/admin/experiments/{id}/results',
    },
    options.signal,
  );
}
export type GetApiV1AdminExperimentsByIdResultsResponse = Awaited<
  ReturnType<typeof getApiV1AdminExperimentsByIdResults>
>;

export type GetApiV1AdminExperimentsByIdResultsV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1AdminExperimentsByIdResults']>>,
  'parseAs'
>;
export function getApiV1AdminExperimentsByIdResultsV2(
  client: HommikClient,
  options: GetApiV1AdminExperimentsByIdResultsV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/admin/experiments/{id}/results', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1AdminExperimentsByIdResultsV2',
      method: 'get',
      path: '/api/v1/admin/experiments/{id}/results',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1AdminExperimentsByIdResultsV2Response = Awaited<
  ReturnType<typeof getApiV1AdminExperimentsByIdResultsV2>
>;

export type GetApiV1AdminFeatureFlagsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1AdminFeatureFlags']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1AdminFeatureFlags(
  client: HommikClient,
  options: GetApiV1AdminFeatureFlagsRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/admin/feature-flags', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1AdminFeatureFlags', method: 'get', path: '/api/v1/admin/feature-flags' },
    options.signal,
  );
}
export type GetApiV1AdminFeatureFlagsResponse = Awaited<
  ReturnType<typeof getApiV1AdminFeatureFlags>
>;

export type GetApiV1AdminFeatureFlagsV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1AdminFeatureFlags']>>,
  'parseAs'
>;
export function getApiV1AdminFeatureFlagsV2(
  client: HommikClient,
  options: GetApiV1AdminFeatureFlagsV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/admin/feature-flags', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1AdminFeatureFlagsV2',
      method: 'get',
      path: '/api/v1/admin/feature-flags',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1AdminFeatureFlagsV2Response = Awaited<
  ReturnType<typeof getApiV1AdminFeatureFlagsV2>
>;

export type GetApiV1AdminFeatureFlagsCatalogRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1AdminFeatureFlagsCatalog']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1AdminFeatureFlagsCatalog(
  client: HommikClient,
  options: GetApiV1AdminFeatureFlagsCatalogRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/admin/feature-flags/catalog', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1AdminFeatureFlagsCatalog',
      method: 'get',
      path: '/api/v1/admin/feature-flags/catalog',
    },
    options.signal,
  );
}
export type GetApiV1AdminFeatureFlagsCatalogResponse = Awaited<
  ReturnType<typeof getApiV1AdminFeatureFlagsCatalog>
>;

export type GetApiV1AdminFeatureFlagsCatalogV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1AdminFeatureFlagsCatalog']>>,
  'parseAs'
>;
export function getApiV1AdminFeatureFlagsCatalogV2(
  client: HommikClient,
  options: GetApiV1AdminFeatureFlagsCatalogV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/admin/feature-flags/catalog', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1AdminFeatureFlagsCatalogV2',
      method: 'get',
      path: '/api/v1/admin/feature-flags/catalog',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1AdminFeatureFlagsCatalogV2Response = Awaited<
  ReturnType<typeof getApiV1AdminFeatureFlagsCatalogV2>
>;

export type GetApiV1AdminFeatureFlagsEvaluateRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1AdminFeatureFlagsEvaluate']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1AdminFeatureFlagsEvaluate(
  client: HommikClient,
  options: GetApiV1AdminFeatureFlagsEvaluateRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/admin/feature-flags/evaluate', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1AdminFeatureFlagsEvaluate',
      method: 'get',
      path: '/api/v1/admin/feature-flags/evaluate',
    },
    options.signal,
  );
}
export type GetApiV1AdminFeatureFlagsEvaluateResponse = Awaited<
  ReturnType<typeof getApiV1AdminFeatureFlagsEvaluate>
>;

export type GetApiV1AdminFeatureFlagsEvaluateV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1AdminFeatureFlagsEvaluate']>>,
  'parseAs'
>;
export function getApiV1AdminFeatureFlagsEvaluateV2(
  client: HommikClient,
  options: GetApiV1AdminFeatureFlagsEvaluateV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/admin/feature-flags/evaluate', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1AdminFeatureFlagsEvaluateV2',
      method: 'get',
      path: '/api/v1/admin/feature-flags/evaluate',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1AdminFeatureFlagsEvaluateV2Response = Awaited<
  ReturnType<typeof getApiV1AdminFeatureFlagsEvaluateV2>
>;

export type GetApiV1AdminFeedbackRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1AdminFeedback']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1AdminFeedback(client: HommikClient, options: GetApiV1AdminFeedbackRequest) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/admin/feedback', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1AdminFeedback', method: 'get', path: '/api/v1/admin/feedback' },
    options.signal,
  );
}
export type GetApiV1AdminFeedbackResponse = Awaited<ReturnType<typeof getApiV1AdminFeedback>>;

export type GetApiV1AdminFeedbackV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1AdminFeedback']>>,
  'parseAs'
>;
export function getApiV1AdminFeedbackV2(
  client: HommikClient,
  options: GetApiV1AdminFeedbackV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/admin/feedback', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1AdminFeedbackV2',
      method: 'get',
      path: '/api/v1/admin/feedback',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1AdminFeedbackV2Response = Awaited<ReturnType<typeof getApiV1AdminFeedbackV2>>;

export type GetApiV1AdminFeedsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1AdminFeeds']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1AdminFeeds(client: HommikClient, options: GetApiV1AdminFeedsRequest = {}) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/admin/feeds', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1AdminFeeds', method: 'get', path: '/api/v1/admin/feeds' },
    options.signal,
  );
}
export type GetApiV1AdminFeedsResponse = Awaited<ReturnType<typeof getApiV1AdminFeeds>>;

export type GetApiV1AdminFeedsV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1AdminFeeds']>>,
  'parseAs'
>;
export function getApiV1AdminFeedsV2(
  client: HommikClient,
  options: GetApiV1AdminFeedsV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/admin/feeds', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1AdminFeedsV2', method: 'get', path: '/api/v1/admin/feeds', canonical: true },
    options.signal,
  );
}
export type GetApiV1AdminFeedsV2Response = Awaited<ReturnType<typeof getApiV1AdminFeedsV2>>;

export type GetApiV1AdminForecastRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1AdminForecast']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize' | 'collection'
>;
export function getApiV1AdminForecast(
  client: HommikClient,
  options: GetApiV1AdminForecastRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/admin/forecast', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1AdminForecast', method: 'get', path: '/api/v1/admin/forecast' },
    options.signal,
  );
}
export type GetApiV1AdminForecastResponse = Awaited<ReturnType<typeof getApiV1AdminForecast>>;

export type GetApiV1AdminForecastV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1AdminForecast']>>,
  'parseAs'
>;
export function getApiV1AdminForecastV2(
  client: HommikClient,
  options: GetApiV1AdminForecastV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/admin/forecast', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1AdminForecastV2',
      method: 'get',
      path: '/api/v1/admin/forecast',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1AdminForecastV2Response = Awaited<ReturnType<typeof getApiV1AdminForecastV2>>;

export type GetApiV1AdminJobCatalogRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1AdminJobCatalog']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1AdminJobCatalog(
  client: HommikClient,
  options: GetApiV1AdminJobCatalogRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/admin/job-catalog', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1AdminJobCatalog', method: 'get', path: '/api/v1/admin/job-catalog' },
    options.signal,
  );
}
export type GetApiV1AdminJobCatalogResponse = Awaited<ReturnType<typeof getApiV1AdminJobCatalog>>;

export type GetApiV1AdminJobCatalogV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1AdminJobCatalog']>>,
  'parseAs'
>;
export function getApiV1AdminJobCatalogV2(
  client: HommikClient,
  options: GetApiV1AdminJobCatalogV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/admin/job-catalog', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1AdminJobCatalogV2',
      method: 'get',
      path: '/api/v1/admin/job-catalog',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1AdminJobCatalogV2Response = Awaited<
  ReturnType<typeof getApiV1AdminJobCatalogV2>
>;

export type GetApiV1AdminJobRequestsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1AdminJobRequests']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1AdminJobRequests(
  client: HommikClient,
  options: GetApiV1AdminJobRequestsRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/admin/job-requests', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1AdminJobRequests', method: 'get', path: '/api/v1/admin/job-requests' },
    options.signal,
  );
}
export type GetApiV1AdminJobRequestsResponse = Awaited<ReturnType<typeof getApiV1AdminJobRequests>>;

export type GetApiV1AdminJobRequestsV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1AdminJobRequests']>>,
  'parseAs'
>;
export function getApiV1AdminJobRequestsV2(
  client: HommikClient,
  options: GetApiV1AdminJobRequestsV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/admin/job-requests', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1AdminJobRequestsV2',
      method: 'get',
      path: '/api/v1/admin/job-requests',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1AdminJobRequestsV2Response = Awaited<
  ReturnType<typeof getApiV1AdminJobRequestsV2>
>;

export type GetApiV1AdminJobsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1AdminJobs']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1AdminJobs(client: HommikClient, options: GetApiV1AdminJobsRequest = {}) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/admin/jobs', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1AdminJobs', method: 'get', path: '/api/v1/admin/jobs' },
    options.signal,
  );
}
export type GetApiV1AdminJobsResponse = Awaited<ReturnType<typeof getApiV1AdminJobs>>;

export type GetApiV1AdminJobsV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1AdminJobs']>>,
  'parseAs'
>;
export function getApiV1AdminJobsV2(
  client: HommikClient,
  options: GetApiV1AdminJobsV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/admin/jobs', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1AdminJobsV2', method: 'get', path: '/api/v1/admin/jobs', canonical: true },
    options.signal,
  );
}
export type GetApiV1AdminJobsV2Response = Awaited<ReturnType<typeof getApiV1AdminJobsV2>>;

export type GetApiV1AdminOnboardingFunnelRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1AdminOnboardingFunnel']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1AdminOnboardingFunnel(
  client: HommikClient,
  options: GetApiV1AdminOnboardingFunnelRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/admin/onboarding/funnel', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1AdminOnboardingFunnel', method: 'get', path: '/api/v1/admin/onboarding/funnel' },
    options.signal,
  );
}
export type GetApiV1AdminOnboardingFunnelResponse = Awaited<
  ReturnType<typeof getApiV1AdminOnboardingFunnel>
>;

export type GetApiV1AdminOnboardingFunnelV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1AdminOnboardingFunnel']>>,
  'parseAs'
>;
export function getApiV1AdminOnboardingFunnelV2(
  client: HommikClient,
  options: GetApiV1AdminOnboardingFunnelV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/admin/onboarding/funnel', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1AdminOnboardingFunnelV2',
      method: 'get',
      path: '/api/v1/admin/onboarding/funnel',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1AdminOnboardingFunnelV2Response = Awaited<
  ReturnType<typeof getApiV1AdminOnboardingFunnelV2>
>;

export type GetApiV1AdminStatsDevicesRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1AdminStatsDevices']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1AdminStatsDevices(
  client: HommikClient,
  options: GetApiV1AdminStatsDevicesRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/admin/stats/devices', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1AdminStatsDevices', method: 'get', path: '/api/v1/admin/stats/devices' },
    options.signal,
  );
}
export type GetApiV1AdminStatsDevicesResponse = Awaited<
  ReturnType<typeof getApiV1AdminStatsDevices>
>;

export type GetApiV1AdminStatsDevicesV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1AdminStatsDevices']>>,
  'parseAs'
>;
export function getApiV1AdminStatsDevicesV2(
  client: HommikClient,
  options: GetApiV1AdminStatsDevicesV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/admin/stats/devices', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1AdminStatsDevicesV2',
      method: 'get',
      path: '/api/v1/admin/stats/devices',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1AdminStatsDevicesV2Response = Awaited<
  ReturnType<typeof getApiV1AdminStatsDevicesV2>
>;

export type GetApiV1AdminStatsOnboardingRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1AdminStatsOnboarding']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1AdminStatsOnboarding(
  client: HommikClient,
  options: GetApiV1AdminStatsOnboardingRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/admin/stats/onboarding', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1AdminStatsOnboarding', method: 'get', path: '/api/v1/admin/stats/onboarding' },
    options.signal,
  );
}
export type GetApiV1AdminStatsOnboardingResponse = Awaited<
  ReturnType<typeof getApiV1AdminStatsOnboarding>
>;

export type GetApiV1AdminStatsOnboardingV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1AdminStatsOnboarding']>>,
  'parseAs'
>;
export function getApiV1AdminStatsOnboardingV2(
  client: HommikClient,
  options: GetApiV1AdminStatsOnboardingV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/admin/stats/onboarding', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1AdminStatsOnboardingV2',
      method: 'get',
      path: '/api/v1/admin/stats/onboarding',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1AdminStatsOnboardingV2Response = Awaited<
  ReturnType<typeof getApiV1AdminStatsOnboardingV2>
>;

export type GetApiV1AdminStatsStorageRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1AdminStatsStorage']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1AdminStatsStorage(
  client: HommikClient,
  options: GetApiV1AdminStatsStorageRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/admin/stats/storage', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1AdminStatsStorage', method: 'get', path: '/api/v1/admin/stats/storage' },
    options.signal,
  );
}
export type GetApiV1AdminStatsStorageResponse = Awaited<
  ReturnType<typeof getApiV1AdminStatsStorage>
>;

export type GetApiV1AdminStatsStorageV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1AdminStatsStorage']>>,
  'parseAs'
>;
export function getApiV1AdminStatsStorageV2(
  client: HommikClient,
  options: GetApiV1AdminStatsStorageV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/admin/stats/storage', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1AdminStatsStorageV2',
      method: 'get',
      path: '/api/v1/admin/stats/storage',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1AdminStatsStorageV2Response = Awaited<
  ReturnType<typeof getApiV1AdminStatsStorageV2>
>;

export type GetApiV1AdminStatsSystemRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1AdminStatsSystem']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1AdminStatsSystem(
  client: HommikClient,
  options: GetApiV1AdminStatsSystemRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/admin/stats/system', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1AdminStatsSystem', method: 'get', path: '/api/v1/admin/stats/system' },
    options.signal,
  );
}
export type GetApiV1AdminStatsSystemResponse = Awaited<ReturnType<typeof getApiV1AdminStatsSystem>>;

export type GetApiV1AdminStatsSystemV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1AdminStatsSystem']>>,
  'parseAs'
>;
export function getApiV1AdminStatsSystemV2(
  client: HommikClient,
  options: GetApiV1AdminStatsSystemV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/admin/stats/system', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1AdminStatsSystemV2',
      method: 'get',
      path: '/api/v1/admin/stats/system',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1AdminStatsSystemV2Response = Awaited<
  ReturnType<typeof getApiV1AdminStatsSystemV2>
>;

export type GetApiV1AdminStatsUsageRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1AdminStatsUsage']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1AdminStatsUsage(
  client: HommikClient,
  options: GetApiV1AdminStatsUsageRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/admin/stats/usage', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1AdminStatsUsage', method: 'get', path: '/api/v1/admin/stats/usage' },
    options.signal,
  );
}
export type GetApiV1AdminStatsUsageResponse = Awaited<ReturnType<typeof getApiV1AdminStatsUsage>>;

export type GetApiV1AdminStatsUsageV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1AdminStatsUsage']>>,
  'parseAs'
>;
export function getApiV1AdminStatsUsageV2(
  client: HommikClient,
  options: GetApiV1AdminStatsUsageV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/admin/stats/usage', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1AdminStatsUsageV2',
      method: 'get',
      path: '/api/v1/admin/stats/usage',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1AdminStatsUsageV2Response = Awaited<
  ReturnType<typeof getApiV1AdminStatsUsageV2>
>;

export type GetApiV1AdminStatsUsersRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1AdminStatsUsers']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1AdminStatsUsers(
  client: HommikClient,
  options: GetApiV1AdminStatsUsersRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/admin/stats/users', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1AdminStatsUsers', method: 'get', path: '/api/v1/admin/stats/users' },
    options.signal,
  );
}
export type GetApiV1AdminStatsUsersResponse = Awaited<ReturnType<typeof getApiV1AdminStatsUsers>>;

export type GetApiV1AdminStatsUsersV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1AdminStatsUsers']>>,
  'parseAs'
>;
export function getApiV1AdminStatsUsersV2(
  client: HommikClient,
  options: GetApiV1AdminStatsUsersV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/admin/stats/users', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1AdminStatsUsersV2',
      method: 'get',
      path: '/api/v1/admin/stats/users',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1AdminStatsUsersV2Response = Awaited<
  ReturnType<typeof getApiV1AdminStatsUsersV2>
>;

export type GetApiV1AdminStatusRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1AdminStatus']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1AdminStatus(
  client: HommikClient,
  options: GetApiV1AdminStatusRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/admin/status', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1AdminStatus', method: 'get', path: '/api/v1/admin/status' },
    options.signal,
  );
}
export type GetApiV1AdminStatusResponse = Awaited<ReturnType<typeof getApiV1AdminStatus>>;

export type GetApiV1AdminStatusV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1AdminStatus']>>,
  'parseAs'
>;
export function getApiV1AdminStatusV2(
  client: HommikClient,
  options: GetApiV1AdminStatusV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/admin/status', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1AdminStatusV2', method: 'get', path: '/api/v1/admin/status', canonical: true },
    options.signal,
  );
}
export type GetApiV1AdminStatusV2Response = Awaited<ReturnType<typeof getApiV1AdminStatusV2>>;

export type GetApiV1AdminUsersRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1AdminUsers']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1AdminUsers(client: HommikClient, options: GetApiV1AdminUsersRequest) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/admin/users', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1AdminUsers', method: 'get', path: '/api/v1/admin/users' },
    options.signal,
  );
}
export type GetApiV1AdminUsersResponse = Awaited<ReturnType<typeof getApiV1AdminUsers>>;

export type GetApiV1AdminUsersV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1AdminUsers']>>,
  'parseAs'
>;
export function getApiV1AdminUsersV2(client: HommikClient, options: GetApiV1AdminUsersV2Request) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/admin/users', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1AdminUsersV2', method: 'get', path: '/api/v1/admin/users', canonical: true },
    options.signal,
  );
}
export type GetApiV1AdminUsersV2Response = Awaited<ReturnType<typeof getApiV1AdminUsersV2>>;

export type GetApiV1AuthMeRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1AuthMe']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1AuthMe(client: HommikClient, options: GetApiV1AuthMeRequest = {}) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/auth/me', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1AuthMe', method: 'get', path: '/api/v1/auth/me' },
    options.signal,
  );
}
export type GetApiV1AuthMeResponse = Awaited<ReturnType<typeof getApiV1AuthMe>>;

export type GetApiV1AuthMeV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1AuthMe']>>,
  'parseAs'
>;
export function getApiV1AuthMeV2(client: HommikClient, options: GetApiV1AuthMeV2Request = {}) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/auth/me', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1AuthMeV2', method: 'get', path: '/api/v1/auth/me', canonical: true },
    options.signal,
  );
}
export type GetApiV1AuthMeV2Response = Awaited<ReturnType<typeof getApiV1AuthMeV2>>;

export type GetApiV1BalticGridRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1BalticGrid']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1BalticGrid(client: HommikClient, options: GetApiV1BalticGridRequest = {}) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/baltic/grid', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1BalticGrid', method: 'get', path: '/api/v1/baltic/grid' },
    options.signal,
  );
}
export type GetApiV1BalticGridResponse = Awaited<ReturnType<typeof getApiV1BalticGrid>>;

export type GetApiV1BalticGridV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1BalticGrid']>>,
  'parseAs'
>;
export function getApiV1BalticGridV2(
  client: HommikClient,
  options: GetApiV1BalticGridV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/baltic/grid', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1BalticGridV2', method: 'get', path: '/api/v1/baltic/grid', canonical: true },
    options.signal,
  );
}
export type GetApiV1BalticGridV2Response = Awaited<ReturnType<typeof getApiV1BalticGridV2>>;

export type GetApiV1BalticIncidentsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1BalticIncidents']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1BalticIncidents(
  client: HommikClient,
  options: GetApiV1BalticIncidentsRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/baltic/incidents', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1BalticIncidents', method: 'get', path: '/api/v1/baltic/incidents' },
    options.signal,
  );
}
export type GetApiV1BalticIncidentsResponse = Awaited<ReturnType<typeof getApiV1BalticIncidents>>;

export type GetApiV1BalticIncidentsV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1BalticIncidents']>>,
  'parseAs'
>;
export function getApiV1BalticIncidentsV2(
  client: HommikClient,
  options: GetApiV1BalticIncidentsV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/baltic/incidents', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1BalticIncidentsV2',
      method: 'get',
      path: '/api/v1/baltic/incidents',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1BalticIncidentsV2Response = Awaited<
  ReturnType<typeof getApiV1BalticIncidentsV2>
>;

export type GetApiV1BalticInterconnectorsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1BalticInterconnectors']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1BalticInterconnectors(
  client: HommikClient,
  options: GetApiV1BalticInterconnectorsRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/baltic/interconnectors', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1BalticInterconnectors', method: 'get', path: '/api/v1/baltic/interconnectors' },
    options.signal,
  );
}
export type GetApiV1BalticInterconnectorsResponse = Awaited<
  ReturnType<typeof getApiV1BalticInterconnectors>
>;

export type GetApiV1BalticInterconnectorsV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1BalticInterconnectors']>>,
  'parseAs'
>;
export function getApiV1BalticInterconnectorsV2(
  client: HommikClient,
  options: GetApiV1BalticInterconnectorsV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/baltic/interconnectors', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1BalticInterconnectorsV2',
      method: 'get',
      path: '/api/v1/baltic/interconnectors',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1BalticInterconnectorsV2Response = Awaited<
  ReturnType<typeof getApiV1BalticInterconnectorsV2>
>;

export type GetApiV1BalticShipsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1BalticShips']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1BalticShips(
  client: HommikClient,
  options: GetApiV1BalticShipsRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/baltic/ships', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1BalticShips', method: 'get', path: '/api/v1/baltic/ships' },
    options.signal,
  );
}
export type GetApiV1BalticShipsResponse = Awaited<ReturnType<typeof getApiV1BalticShips>>;

export type GetApiV1BalticShipsV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1BalticShips']>>,
  'parseAs'
>;
export function getApiV1BalticShipsV2(
  client: HommikClient,
  options: GetApiV1BalticShipsV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/baltic/ships', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1BalticShipsV2', method: 'get', path: '/api/v1/baltic/ships', canonical: true },
    options.signal,
  );
}
export type GetApiV1BalticShipsV2Response = Awaited<ReturnType<typeof getApiV1BalticShipsV2>>;

export type GetApiV1CalendarHolidaysRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1CalendarHolidays']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1CalendarHolidays(
  client: HommikClient,
  options: GetApiV1CalendarHolidaysRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/calendar/holidays', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1CalendarHolidays', method: 'get', path: '/api/v1/calendar/holidays' },
    options.signal,
  );
}
export type GetApiV1CalendarHolidaysResponse = Awaited<ReturnType<typeof getApiV1CalendarHolidays>>;

export type GetApiV1CalendarHolidaysV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1CalendarHolidays']>>,
  'parseAs'
>;
export function getApiV1CalendarHolidaysV2(
  client: HommikClient,
  options: GetApiV1CalendarHolidaysV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/calendar/holidays', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1CalendarHolidaysV2',
      method: 'get',
      path: '/api/v1/calendar/holidays',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1CalendarHolidaysV2Response = Awaited<
  ReturnType<typeof getApiV1CalendarHolidaysV2>
>;

export type GetApiV1CalendarTodayRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1CalendarToday']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1CalendarToday(
  client: HommikClient,
  options: GetApiV1CalendarTodayRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/calendar/today', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1CalendarToday', method: 'get', path: '/api/v1/calendar/today' },
    options.signal,
  );
}
export type GetApiV1CalendarTodayResponse = Awaited<ReturnType<typeof getApiV1CalendarToday>>;

export type GetApiV1CalendarTodayV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1CalendarToday']>>,
  'parseAs'
>;
export function getApiV1CalendarTodayV2(
  client: HommikClient,
  options: GetApiV1CalendarTodayV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/calendar/today', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1CalendarTodayV2',
      method: 'get',
      path: '/api/v1/calendar/today',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1CalendarTodayV2Response = Awaited<ReturnType<typeof getApiV1CalendarTodayV2>>;

export type GetApiV1CapabilitiesRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1Capabilities']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1Capabilities(
  client: HommikClient,
  options: GetApiV1CapabilitiesRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/capabilities', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1Capabilities', method: 'get', path: '/api/v1/capabilities' },
    options.signal,
  );
}
export type GetApiV1CapabilitiesResponse = Awaited<ReturnType<typeof getApiV1Capabilities>>;

export type GetApiV1CapabilitiesV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1Capabilities']>>,
  'parseAs'
>;
export function getApiV1CapabilitiesV2(
  client: HommikClient,
  options: GetApiV1CapabilitiesV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/capabilities', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1CapabilitiesV2', method: 'get', path: '/api/v1/capabilities', canonical: true },
    options.signal,
  );
}
export type GetApiV1CapabilitiesV2Response = Awaited<ReturnType<typeof getApiV1CapabilitiesV2>>;

export type GetApiV1CatalogEnergyRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1CatalogEnergy']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize' | 'collection'
>;
export function getApiV1CatalogEnergy(
  client: HommikClient,
  options: GetApiV1CatalogEnergyRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/catalog/energy', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1CatalogEnergy', method: 'get', path: '/api/v1/catalog/energy' },
    options.signal,
  );
}
export type GetApiV1CatalogEnergyResponse = Awaited<ReturnType<typeof getApiV1CatalogEnergy>>;

export type GetApiV1CatalogEnergyV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1CatalogEnergy']>>,
  'parseAs'
>;
export function getApiV1CatalogEnergyV2(
  client: HommikClient,
  options: GetApiV1CatalogEnergyV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/catalog/energy', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1CatalogEnergyV2',
      method: 'get',
      path: '/api/v1/catalog/energy',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1CatalogEnergyV2Response = Awaited<ReturnType<typeof getApiV1CatalogEnergyV2>>;

export type GetApiV1CatalogFeaturesRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1CatalogFeatures']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1CatalogFeatures(
  client: HommikClient,
  options: GetApiV1CatalogFeaturesRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/catalog/features', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1CatalogFeatures', method: 'get', path: '/api/v1/catalog/features' },
    options.signal,
  );
}
export type GetApiV1CatalogFeaturesResponse = Awaited<ReturnType<typeof getApiV1CatalogFeatures>>;

export type GetApiV1CatalogFeaturesV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1CatalogFeatures']>>,
  'parseAs'
>;
export function getApiV1CatalogFeaturesV2(
  client: HommikClient,
  options: GetApiV1CatalogFeaturesV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/catalog/features', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1CatalogFeaturesV2',
      method: 'get',
      path: '/api/v1/catalog/features',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1CatalogFeaturesV2Response = Awaited<
  ReturnType<typeof getApiV1CatalogFeaturesV2>
>;

export type GetApiV1CatalogI18nRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1CatalogI18n']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1CatalogI18n(
  client: HommikClient,
  options: GetApiV1CatalogI18nRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/catalog/i18n', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1CatalogI18n', method: 'get', path: '/api/v1/catalog/i18n' },
    options.signal,
  );
}
export type GetApiV1CatalogI18nResponse = Awaited<ReturnType<typeof getApiV1CatalogI18n>>;

export type GetApiV1CatalogI18nV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1CatalogI18n']>>,
  'parseAs'
>;
export function getApiV1CatalogI18nV2(
  client: HommikClient,
  options: GetApiV1CatalogI18nV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/catalog/i18n', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1CatalogI18nV2', method: 'get', path: '/api/v1/catalog/i18n', canonical: true },
    options.signal,
  );
}
export type GetApiV1CatalogI18nV2Response = Awaited<ReturnType<typeof getApiV1CatalogI18nV2>>;

export type GetApiV1CatalogMapRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1CatalogMap']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize' | 'collection'
>;
export function getApiV1CatalogMap(client: HommikClient, options: GetApiV1CatalogMapRequest = {}) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/catalog/map', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1CatalogMap', method: 'get', path: '/api/v1/catalog/map' },
    options.signal,
  );
}
export type GetApiV1CatalogMapResponse = Awaited<ReturnType<typeof getApiV1CatalogMap>>;

export type GetApiV1CatalogMapV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1CatalogMap']>>,
  'parseAs'
>;
export function getApiV1CatalogMapV2(
  client: HommikClient,
  options: GetApiV1CatalogMapV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/catalog/map', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1CatalogMapV2', method: 'get', path: '/api/v1/catalog/map', canonical: true },
    options.signal,
  );
}
export type GetApiV1CatalogMapV2Response = Awaited<ReturnType<typeof getApiV1CatalogMapV2>>;

export type GetApiV1CatalogMarketsPresetsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1CatalogMarketsPresets']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1CatalogMarketsPresets(
  client: HommikClient,
  options: GetApiV1CatalogMarketsPresetsRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/catalog/markets/presets', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1CatalogMarketsPresets', method: 'get', path: '/api/v1/catalog/markets/presets' },
    options.signal,
  );
}
export type GetApiV1CatalogMarketsPresetsResponse = Awaited<
  ReturnType<typeof getApiV1CatalogMarketsPresets>
>;

export type GetApiV1CatalogMarketsPresetsV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1CatalogMarketsPresets']>>,
  'parseAs'
>;
export function getApiV1CatalogMarketsPresetsV2(
  client: HommikClient,
  options: GetApiV1CatalogMarketsPresetsV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/catalog/markets/presets', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1CatalogMarketsPresetsV2',
      method: 'get',
      path: '/api/v1/catalog/markets/presets',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1CatalogMarketsPresetsV2Response = Awaited<
  ReturnType<typeof getApiV1CatalogMarketsPresetsV2>
>;

export type GetApiV1CatalogNewsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1CatalogNews']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize' | 'collection'
>;
export function getApiV1CatalogNews(
  client: HommikClient,
  options: GetApiV1CatalogNewsRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/catalog/news', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1CatalogNews', method: 'get', path: '/api/v1/catalog/news' },
    options.signal,
  );
}
export type GetApiV1CatalogNewsResponse = Awaited<ReturnType<typeof getApiV1CatalogNews>>;

export type GetApiV1CatalogNewsV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1CatalogNews']>>,
  'parseAs'
>;
export function getApiV1CatalogNewsV2(
  client: HommikClient,
  options: GetApiV1CatalogNewsV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/catalog/news', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1CatalogNewsV2', method: 'get', path: '/api/v1/catalog/news', canonical: true },
    options.signal,
  );
}
export type GetApiV1CatalogNewsV2Response = Awaited<ReturnType<typeof getApiV1CatalogNewsV2>>;

export type GetApiV1ChokepointsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1Chokepoints']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1Chokepoints(
  client: HommikClient,
  options: GetApiV1ChokepointsRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/chokepoints', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1Chokepoints', method: 'get', path: '/api/v1/chokepoints' },
    options.signal,
  );
}
export type GetApiV1ChokepointsResponse = Awaited<ReturnType<typeof getApiV1Chokepoints>>;

export type GetApiV1ChokepointsV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1Chokepoints']>>,
  'parseAs'
>;
export function getApiV1ChokepointsV2(
  client: HommikClient,
  options: GetApiV1ChokepointsV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/chokepoints', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1ChokepointsV2', method: 'get', path: '/api/v1/chokepoints', canonical: true },
    options.signal,
  );
}
export type GetApiV1ChokepointsV2Response = Awaited<ReturnType<typeof getApiV1ChokepointsV2>>;

export type GetApiV1CitiesRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1Cities']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1Cities(client: HommikClient, options: GetApiV1CitiesRequest = {}) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/cities', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1Cities', method: 'get', path: '/api/v1/cities' },
    options.signal,
  );
}
export type GetApiV1CitiesResponse = Awaited<ReturnType<typeof getApiV1Cities>>;

export type GetApiV1CitiesV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1Cities']>>,
  'parseAs'
>;
export function getApiV1CitiesV2(client: HommikClient, options: GetApiV1CitiesV2Request = {}) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/cities', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1CitiesV2', method: 'get', path: '/api/v1/cities', canonical: true },
    options.signal,
  );
}
export type GetApiV1CitiesV2Response = Awaited<ReturnType<typeof getApiV1CitiesV2>>;

export type GetApiV1CitiesNearestRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1CitiesNearest']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1CitiesNearest(client: HommikClient, options: GetApiV1CitiesNearestRequest) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/cities/nearest', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1CitiesNearest', method: 'get', path: '/api/v1/cities/nearest' },
    options.signal,
  );
}
export type GetApiV1CitiesNearestResponse = Awaited<ReturnType<typeof getApiV1CitiesNearest>>;

export type GetApiV1CitiesNearestV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1CitiesNearest']>>,
  'parseAs'
>;
export function getApiV1CitiesNearestV2(
  client: HommikClient,
  options: GetApiV1CitiesNearestV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/cities/nearest', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1CitiesNearestV2',
      method: 'get',
      path: '/api/v1/cities/nearest',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1CitiesNearestV2Response = Awaited<ReturnType<typeof getApiV1CitiesNearestV2>>;

export type GetApiV1CountriesByIso2Request = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1CountriesByIso2']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1CountriesByIso2(
  client: HommikClient,
  options: GetApiV1CountriesByIso2Request,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/countries/{iso2}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1CountriesByIso2', method: 'get', path: '/api/v1/countries/{iso2}' },
    options.signal,
  );
}
export type GetApiV1CountriesByIso2Response = Awaited<ReturnType<typeof getApiV1CountriesByIso2>>;

export type GetApiV1CountriesByIso2V2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1CountriesByIso2']>>,
  'parseAs'
>;
export function getApiV1CountriesByIso2V2(
  client: HommikClient,
  options: GetApiV1CountriesByIso2V2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/countries/{iso2}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1CountriesByIso2V2',
      method: 'get',
      path: '/api/v1/countries/{iso2}',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1CountriesByIso2V2Response = Awaited<
  ReturnType<typeof getApiV1CountriesByIso2V2>
>;

export type GetApiV1CountriesByIso2TimelineRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1CountriesByIso2Timeline']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize' | 'collection'
>;
export function getApiV1CountriesByIso2Timeline(
  client: HommikClient,
  options: GetApiV1CountriesByIso2TimelineRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/countries/{iso2}/timeline', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1CountriesByIso2Timeline',
      method: 'get',
      path: '/api/v1/countries/{iso2}/timeline',
    },
    options.signal,
  );
}
export type GetApiV1CountriesByIso2TimelineResponse = Awaited<
  ReturnType<typeof getApiV1CountriesByIso2Timeline>
>;

export type GetApiV1CountriesByIso2TimelineV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1CountriesByIso2Timeline']>>,
  'parseAs'
>;
export function getApiV1CountriesByIso2TimelineV2(
  client: HommikClient,
  options: GetApiV1CountriesByIso2TimelineV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/countries/{iso2}/timeline', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1CountriesByIso2TimelineV2',
      method: 'get',
      path: '/api/v1/countries/{iso2}/timeline',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1CountriesByIso2TimelineV2Response = Awaited<
  ReturnType<typeof getApiV1CountriesByIso2TimelineV2>
>;

export type GetApiV1CurrencyRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1Currency']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1Currency(client: HommikClient, options: GetApiV1CurrencyRequest = {}) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/currency', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1Currency', method: 'get', path: '/api/v1/currency' },
    options.signal,
  );
}
export type GetApiV1CurrencyResponse = Awaited<ReturnType<typeof getApiV1Currency>>;

export type GetApiV1CurrencyV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1Currency']>>,
  'parseAs'
>;
export function getApiV1CurrencyV2(client: HommikClient, options: GetApiV1CurrencyV2Request = {}) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/currency', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1CurrencyV2', method: 'get', path: '/api/v1/currency', canonical: true },
    options.signal,
  );
}
export type GetApiV1CurrencyV2Response = Awaited<ReturnType<typeof getApiV1CurrencyV2>>;

export type GetApiV1CurrencyConvertRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1CurrencyConvert']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1CurrencyConvert(
  client: HommikClient,
  options: GetApiV1CurrencyConvertRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/currency/convert', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1CurrencyConvert', method: 'get', path: '/api/v1/currency/convert' },
    options.signal,
  );
}
export type GetApiV1CurrencyConvertResponse = Awaited<ReturnType<typeof getApiV1CurrencyConvert>>;

export type GetApiV1CurrencyConvertV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1CurrencyConvert']>>,
  'parseAs'
>;
export function getApiV1CurrencyConvertV2(
  client: HommikClient,
  options: GetApiV1CurrencyConvertV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/currency/convert', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1CurrencyConvertV2',
      method: 'get',
      path: '/api/v1/currency/convert',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1CurrencyConvertV2Response = Awaited<
  ReturnType<typeof getApiV1CurrencyConvertV2>
>;

export type GetApiV1CurrencyHistoryRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1CurrencyHistory']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1CurrencyHistory(
  client: HommikClient,
  options: GetApiV1CurrencyHistoryRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/currency/history', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1CurrencyHistory', method: 'get', path: '/api/v1/currency/history' },
    options.signal,
  );
}
export type GetApiV1CurrencyHistoryResponse = Awaited<ReturnType<typeof getApiV1CurrencyHistory>>;

export type GetApiV1CurrencyHistoryV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1CurrencyHistory']>>,
  'parseAs'
>;
export function getApiV1CurrencyHistoryV2(
  client: HommikClient,
  options: GetApiV1CurrencyHistoryV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/currency/history', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1CurrencyHistoryV2',
      method: 'get',
      path: '/api/v1/currency/history',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1CurrencyHistoryV2Response = Awaited<
  ReturnType<typeof getApiV1CurrencyHistoryV2>
>;

export type GetApiV1DashboardRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1Dashboard']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1Dashboard(client: HommikClient, options: GetApiV1DashboardRequest = {}) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/dashboard', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1Dashboard', method: 'get', path: '/api/v1/dashboard' },
    options.signal,
  );
}
export type GetApiV1DashboardResponse = Awaited<ReturnType<typeof getApiV1Dashboard>>;

export type GetApiV1DashboardV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1Dashboard']>>,
  'parseAs'
>;
export function getApiV1DashboardV2(
  client: HommikClient,
  options: GetApiV1DashboardV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/dashboard', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1DashboardV2', method: 'get', path: '/api/v1/dashboard', canonical: true },
    options.signal,
  );
}
export type GetApiV1DashboardV2Response = Awaited<ReturnType<typeof getApiV1DashboardV2>>;

export type GetApiV1DevicesByIdActionsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1DevicesByIdActions']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1DevicesByIdActions(
  client: HommikClient,
  options: GetApiV1DevicesByIdActionsRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/devices/{id}/actions', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1DevicesByIdActions', method: 'get', path: '/api/v1/devices/{id}/actions' },
    options.signal,
  );
}
export type GetApiV1DevicesByIdActionsResponse = Awaited<
  ReturnType<typeof getApiV1DevicesByIdActions>
>;

export type GetApiV1DevicesByIdActionsV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1DevicesByIdActions']>>,
  'parseAs'
>;
export function getApiV1DevicesByIdActionsV2(
  client: HommikClient,
  options: GetApiV1DevicesByIdActionsV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/devices/{id}/actions', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1DevicesByIdActionsV2',
      method: 'get',
      path: '/api/v1/devices/{id}/actions',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1DevicesByIdActionsV2Response = Awaited<
  ReturnType<typeof getApiV1DevicesByIdActionsV2>
>;

export type GetApiV1DevicesByIdAgendaRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1DevicesByIdAgenda']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize' | 'collection'
>;
export function getApiV1DevicesByIdAgenda(
  client: HommikClient,
  options: GetApiV1DevicesByIdAgendaRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/devices/{id}/agenda', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1DevicesByIdAgenda', method: 'get', path: '/api/v1/devices/{id}/agenda' },
    options.signal,
  );
}
export type GetApiV1DevicesByIdAgendaResponse = Awaited<
  ReturnType<typeof getApiV1DevicesByIdAgenda>
>;

export type GetApiV1DevicesByIdAgendaV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1DevicesByIdAgenda']>>,
  'parseAs'
>;
export function getApiV1DevicesByIdAgendaV2(
  client: HommikClient,
  options: GetApiV1DevicesByIdAgendaV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/devices/{id}/agenda', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1DevicesByIdAgendaV2',
      method: 'get',
      path: '/api/v1/devices/{id}/agenda',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1DevicesByIdAgendaV2Response = Awaited<
  ReturnType<typeof getApiV1DevicesByIdAgendaV2>
>;

export type GetApiV1DevicesByIdAnalyticsSettingsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1DevicesByIdAnalyticsSettings']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1DevicesByIdAnalyticsSettings(
  client: HommikClient,
  options: GetApiV1DevicesByIdAnalyticsSettingsRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/devices/{id}/analytics-settings', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1DevicesByIdAnalyticsSettings',
      method: 'get',
      path: '/api/v1/devices/{id}/analytics-settings',
    },
    options.signal,
  );
}
export type GetApiV1DevicesByIdAnalyticsSettingsResponse = Awaited<
  ReturnType<typeof getApiV1DevicesByIdAnalyticsSettings>
>;

export type GetApiV1DevicesByIdAnalyticsSettingsV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1DevicesByIdAnalyticsSettings']>>,
  'parseAs'
>;
export function getApiV1DevicesByIdAnalyticsSettingsV2(
  client: HommikClient,
  options: GetApiV1DevicesByIdAnalyticsSettingsV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/devices/{id}/analytics-settings', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1DevicesByIdAnalyticsSettingsV2',
      method: 'get',
      path: '/api/v1/devices/{id}/analytics-settings',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1DevicesByIdAnalyticsSettingsV2Response = Awaited<
  ReturnType<typeof getApiV1DevicesByIdAnalyticsSettingsV2>
>;

export type GetApiV1DevicesByIdBroadcastsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1DevicesByIdBroadcasts']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1DevicesByIdBroadcasts(
  client: HommikClient,
  options: GetApiV1DevicesByIdBroadcastsRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/devices/{id}/broadcasts', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1DevicesByIdBroadcasts', method: 'get', path: '/api/v1/devices/{id}/broadcasts' },
    options.signal,
  );
}
export type GetApiV1DevicesByIdBroadcastsResponse = Awaited<
  ReturnType<typeof getApiV1DevicesByIdBroadcasts>
>;

export type GetApiV1DevicesByIdBroadcastsV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1DevicesByIdBroadcasts']>>,
  'parseAs'
>;
export function getApiV1DevicesByIdBroadcastsV2(
  client: HommikClient,
  options: GetApiV1DevicesByIdBroadcastsV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/devices/{id}/broadcasts', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1DevicesByIdBroadcastsV2',
      method: 'get',
      path: '/api/v1/devices/{id}/broadcasts',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1DevicesByIdBroadcastsV2Response = Awaited<
  ReturnType<typeof getApiV1DevicesByIdBroadcastsV2>
>;

export type GetApiV1DevicesByIdDisplaySettingsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1DevicesByIdDisplaySettings']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1DevicesByIdDisplaySettings(
  client: HommikClient,
  options: GetApiV1DevicesByIdDisplaySettingsRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/devices/{id}/display-settings', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1DevicesByIdDisplaySettings',
      method: 'get',
      path: '/api/v1/devices/{id}/display-settings',
    },
    options.signal,
  );
}
export type GetApiV1DevicesByIdDisplaySettingsResponse = Awaited<
  ReturnType<typeof getApiV1DevicesByIdDisplaySettings>
>;

export type GetApiV1DevicesByIdDisplaySettingsV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1DevicesByIdDisplaySettings']>>,
  'parseAs'
>;
export function getApiV1DevicesByIdDisplaySettingsV2(
  client: HommikClient,
  options: GetApiV1DevicesByIdDisplaySettingsV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/devices/{id}/display-settings', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1DevicesByIdDisplaySettingsV2',
      method: 'get',
      path: '/api/v1/devices/{id}/display-settings',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1DevicesByIdDisplaySettingsV2Response = Awaited<
  ReturnType<typeof getApiV1DevicesByIdDisplaySettingsV2>
>;

export type GetApiV1DevicesByIdExperimentsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1DevicesByIdExperiments']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1DevicesByIdExperiments(
  client: HommikClient,
  options: GetApiV1DevicesByIdExperimentsRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/devices/{id}/experiments', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1DevicesByIdExperiments',
      method: 'get',
      path: '/api/v1/devices/{id}/experiments',
    },
    options.signal,
  );
}
export type GetApiV1DevicesByIdExperimentsResponse = Awaited<
  ReturnType<typeof getApiV1DevicesByIdExperiments>
>;

export type GetApiV1DevicesByIdExperimentsV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1DevicesByIdExperiments']>>,
  'parseAs'
>;
export function getApiV1DevicesByIdExperimentsV2(
  client: HommikClient,
  options: GetApiV1DevicesByIdExperimentsV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/devices/{id}/experiments', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1DevicesByIdExperimentsV2',
      method: 'get',
      path: '/api/v1/devices/{id}/experiments',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1DevicesByIdExperimentsV2Response = Awaited<
  ReturnType<typeof getApiV1DevicesByIdExperimentsV2>
>;

export type GetApiV1DevicesByIdFeatureFlagsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1DevicesByIdFeatureFlags']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1DevicesByIdFeatureFlags(
  client: HommikClient,
  options: GetApiV1DevicesByIdFeatureFlagsRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/devices/{id}/feature-flags', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1DevicesByIdFeatureFlags',
      method: 'get',
      path: '/api/v1/devices/{id}/feature-flags',
    },
    options.signal,
  );
}
export type GetApiV1DevicesByIdFeatureFlagsResponse = Awaited<
  ReturnType<typeof getApiV1DevicesByIdFeatureFlags>
>;

export type GetApiV1DevicesByIdFeatureFlagsV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1DevicesByIdFeatureFlags']>>,
  'parseAs'
>;
export function getApiV1DevicesByIdFeatureFlagsV2(
  client: HommikClient,
  options: GetApiV1DevicesByIdFeatureFlagsV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/devices/{id}/feature-flags', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1DevicesByIdFeatureFlagsV2',
      method: 'get',
      path: '/api/v1/devices/{id}/feature-flags',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1DevicesByIdFeatureFlagsV2Response = Awaited<
  ReturnType<typeof getApiV1DevicesByIdFeatureFlagsV2>
>;

export type GetApiV1DevicesByIdFeedRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1DevicesByIdFeed']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1DevicesByIdFeed(
  client: HommikClient,
  options: GetApiV1DevicesByIdFeedRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/devices/{id}/feed', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1DevicesByIdFeed', method: 'get', path: '/api/v1/devices/{id}/feed' },
    options.signal,
  );
}
export type GetApiV1DevicesByIdFeedResponse = Awaited<ReturnType<typeof getApiV1DevicesByIdFeed>>;

export type GetApiV1DevicesByIdFeedV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1DevicesByIdFeed']>>,
  'parseAs'
>;
export function getApiV1DevicesByIdFeedV2(
  client: HommikClient,
  options: GetApiV1DevicesByIdFeedV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/devices/{id}/feed', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1DevicesByIdFeedV2',
      method: 'get',
      path: '/api/v1/devices/{id}/feed',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1DevicesByIdFeedV2Response = Awaited<
  ReturnType<typeof getApiV1DevicesByIdFeedV2>
>;

export type GetApiV1DevicesByIdHomeRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1DevicesByIdHome']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize' | 'collection'
>;
export function getApiV1DevicesByIdHome(
  client: HommikClient,
  options: GetApiV1DevicesByIdHomeRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/devices/{id}/home', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1DevicesByIdHome', method: 'get', path: '/api/v1/devices/{id}/home' },
    options.signal,
  );
}
export type GetApiV1DevicesByIdHomeResponse = Awaited<ReturnType<typeof getApiV1DevicesByIdHome>>;

export type GetApiV1DevicesByIdHomeV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1DevicesByIdHome']>>,
  'parseAs'
>;
export function getApiV1DevicesByIdHomeV2(
  client: HommikClient,
  options: GetApiV1DevicesByIdHomeV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/devices/{id}/home', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1DevicesByIdHomeV2',
      method: 'get',
      path: '/api/v1/devices/{id}/home',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1DevicesByIdHomeV2Response = Awaited<
  ReturnType<typeof getApiV1DevicesByIdHomeV2>
>;

export type GetApiV1DevicesByIdHouseholdRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1DevicesByIdHousehold']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize' | 'collection'
>;
export function getApiV1DevicesByIdHousehold(
  client: HommikClient,
  options: GetApiV1DevicesByIdHouseholdRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/devices/{id}/household', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1DevicesByIdHousehold', method: 'get', path: '/api/v1/devices/{id}/household' },
    options.signal,
  );
}
export type GetApiV1DevicesByIdHouseholdResponse = Awaited<
  ReturnType<typeof getApiV1DevicesByIdHousehold>
>;

export type GetApiV1DevicesByIdHouseholdV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1DevicesByIdHousehold']>>,
  'parseAs'
>;
export function getApiV1DevicesByIdHouseholdV2(
  client: HommikClient,
  options: GetApiV1DevicesByIdHouseholdV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/devices/{id}/household', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1DevicesByIdHouseholdV2',
      method: 'get',
      path: '/api/v1/devices/{id}/household',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1DevicesByIdHouseholdV2Response = Awaited<
  ReturnType<typeof getApiV1DevicesByIdHouseholdV2>
>;

export type GetApiV1DevicesByIdImagesRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1DevicesByIdImages']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1DevicesByIdImages(
  client: HommikClient,
  options: GetApiV1DevicesByIdImagesRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/devices/{id}/images', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1DevicesByIdImages', method: 'get', path: '/api/v1/devices/{id}/images' },
    options.signal,
  );
}
export type GetApiV1DevicesByIdImagesResponse = Awaited<
  ReturnType<typeof getApiV1DevicesByIdImages>
>;

export type GetApiV1DevicesByIdImagesV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1DevicesByIdImages']>>,
  'parseAs'
>;
export function getApiV1DevicesByIdImagesV2(
  client: HommikClient,
  options: GetApiV1DevicesByIdImagesV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/devices/{id}/images', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1DevicesByIdImagesV2',
      method: 'get',
      path: '/api/v1/devices/{id}/images',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1DevicesByIdImagesV2Response = Awaited<
  ReturnType<typeof getApiV1DevicesByIdImagesV2>
>;

export type GetApiV1DevicesByIdLogRequestsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1DevicesByIdLogRequests']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1DevicesByIdLogRequests(
  client: HommikClient,
  options: GetApiV1DevicesByIdLogRequestsRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/devices/{id}/log-requests', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1DevicesByIdLogRequests',
      method: 'get',
      path: '/api/v1/devices/{id}/log-requests',
    },
    options.signal,
  );
}
export type GetApiV1DevicesByIdLogRequestsResponse = Awaited<
  ReturnType<typeof getApiV1DevicesByIdLogRequests>
>;

export type GetApiV1DevicesByIdLogRequestsV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1DevicesByIdLogRequests']>>,
  'parseAs'
>;
export function getApiV1DevicesByIdLogRequestsV2(
  client: HommikClient,
  options: GetApiV1DevicesByIdLogRequestsV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/devices/{id}/log-requests', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1DevicesByIdLogRequestsV2',
      method: 'get',
      path: '/api/v1/devices/{id}/log-requests',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1DevicesByIdLogRequestsV2Response = Awaited<
  ReturnType<typeof getApiV1DevicesByIdLogRequestsV2>
>;

export type GetApiV1DevicesByIdReleasesRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1DevicesByIdReleases']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1DevicesByIdReleases(
  client: HommikClient,
  options: GetApiV1DevicesByIdReleasesRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/devices/{id}/releases', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1DevicesByIdReleases', method: 'get', path: '/api/v1/devices/{id}/releases' },
    options.signal,
  );
}
export type GetApiV1DevicesByIdReleasesResponse = Awaited<
  ReturnType<typeof getApiV1DevicesByIdReleases>
>;

export type GetApiV1DevicesByIdReleasesV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1DevicesByIdReleases']>>,
  'parseAs'
>;
export function getApiV1DevicesByIdReleasesV2(
  client: HommikClient,
  options: GetApiV1DevicesByIdReleasesV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/devices/{id}/releases', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1DevicesByIdReleasesV2',
      method: 'get',
      path: '/api/v1/devices/{id}/releases',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1DevicesByIdReleasesV2Response = Awaited<
  ReturnType<typeof getApiV1DevicesByIdReleasesV2>
>;

export type GetApiV1DevicesByIdRemoteQrRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1DevicesByIdRemoteQr']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1DevicesByIdRemoteQr(
  client: HommikClient,
  options: GetApiV1DevicesByIdRemoteQrRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/devices/{id}/remote-qr', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1DevicesByIdRemoteQr', method: 'get', path: '/api/v1/devices/{id}/remote-qr' },
    options.signal,
  );
}
export type GetApiV1DevicesByIdRemoteQrResponse = Awaited<
  ReturnType<typeof getApiV1DevicesByIdRemoteQr>
>;

export type GetApiV1DevicesByIdRemoteQrV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1DevicesByIdRemoteQr']>>,
  'parseAs'
>;
export function getApiV1DevicesByIdRemoteQrV2(
  client: HommikClient,
  options: GetApiV1DevicesByIdRemoteQrV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/devices/{id}/remote-qr', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1DevicesByIdRemoteQrV2',
      method: 'get',
      path: '/api/v1/devices/{id}/remote-qr',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1DevicesByIdRemoteQrV2Response = Awaited<
  ReturnType<typeof getApiV1DevicesByIdRemoteQrV2>
>;

export type GetApiV1DevicesByIdStatusRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1DevicesByIdStatus']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1DevicesByIdStatus(
  client: HommikClient,
  options: GetApiV1DevicesByIdStatusRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/devices/{id}/status', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1DevicesByIdStatus', method: 'get', path: '/api/v1/devices/{id}/status' },
    options.signal,
  );
}
export type GetApiV1DevicesByIdStatusResponse = Awaited<
  ReturnType<typeof getApiV1DevicesByIdStatus>
>;

export type GetApiV1DevicesByIdStatusV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1DevicesByIdStatus']>>,
  'parseAs'
>;
export function getApiV1DevicesByIdStatusV2(
  client: HommikClient,
  options: GetApiV1DevicesByIdStatusV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/devices/{id}/status', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1DevicesByIdStatusV2',
      method: 'get',
      path: '/api/v1/devices/{id}/status',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1DevicesByIdStatusV2Response = Awaited<
  ReturnType<typeof getApiV1DevicesByIdStatusV2>
>;

export type GetApiV1DevicesByIdUpdateRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1DevicesByIdUpdate']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1DevicesByIdUpdate(
  client: HommikClient,
  options: GetApiV1DevicesByIdUpdateRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/devices/{id}/update', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1DevicesByIdUpdate', method: 'get', path: '/api/v1/devices/{id}/update' },
    options.signal,
  );
}
export type GetApiV1DevicesByIdUpdateResponse = Awaited<
  ReturnType<typeof getApiV1DevicesByIdUpdate>
>;

export type GetApiV1DevicesByIdUpdateV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1DevicesByIdUpdate']>>,
  'parseAs'
>;
export function getApiV1DevicesByIdUpdateV2(
  client: HommikClient,
  options: GetApiV1DevicesByIdUpdateV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/devices/{id}/update', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1DevicesByIdUpdateV2',
      method: 'get',
      path: '/api/v1/devices/{id}/update',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1DevicesByIdUpdateV2Response = Awaited<
  ReturnType<typeof getApiV1DevicesByIdUpdateV2>
>;

export type GetApiV1DisplayImageByKeyByVariantRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1DisplayImageByKeyByVariant']>>, 'parseAs'>,
  never
>;
export function getApiV1DisplayImageByKeyByVariant(
  client: HommikClient,
  options: GetApiV1DisplayImageByKeyByVariantRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/display/image/{key}/{variant}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'arrayBuffer',
      }),
    {
      id: 'getApiV1DisplayImageByKeyByVariant',
      method: 'get',
      path: '/api/v1/display/image/{key}/{variant}',
    },
    options.signal,
  );
}
export type GetApiV1DisplayImageByKeyByVariantResponse = Awaited<
  ReturnType<typeof getApiV1DisplayImageByKeyByVariant>
>;

export type GetApiV1DisplayMapByIdRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1DisplayMapById']>>, 'parseAs'>,
  never
>;
export function getApiV1DisplayMapById(
  client: HommikClient,
  options: GetApiV1DisplayMapByIdRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/display/map/{id}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'arrayBuffer',
      }),
    { id: 'getApiV1DisplayMapById', method: 'get', path: '/api/v1/display/map/{id}' },
    options.signal,
  );
}
export type GetApiV1DisplayMapByIdResponse = Awaited<ReturnType<typeof getApiV1DisplayMapById>>;

export type GetApiV1ElectricityRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1Electricity']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1Electricity(
  client: HommikClient,
  options: GetApiV1ElectricityRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/electricity', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1Electricity', method: 'get', path: '/api/v1/electricity' },
    options.signal,
  );
}
export type GetApiV1ElectricityResponse = Awaited<ReturnType<typeof getApiV1Electricity>>;

export type GetApiV1ElectricityV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1Electricity']>>,
  'parseAs'
>;
export function getApiV1ElectricityV2(
  client: HommikClient,
  options: GetApiV1ElectricityV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/electricity', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1ElectricityV2', method: 'get', path: '/api/v1/electricity', canonical: true },
    options.signal,
  );
}
export type GetApiV1ElectricityV2Response = Awaited<ReturnType<typeof getApiV1ElectricityV2>>;

export type GetApiV1ElectricityAppliancesRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1ElectricityAppliances']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1ElectricityAppliances(
  client: HommikClient,
  options: GetApiV1ElectricityAppliancesRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/electricity/appliances', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1ElectricityAppliances', method: 'get', path: '/api/v1/electricity/appliances' },
    options.signal,
  );
}
export type GetApiV1ElectricityAppliancesResponse = Awaited<
  ReturnType<typeof getApiV1ElectricityAppliances>
>;

export type GetApiV1ElectricityAppliancesV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1ElectricityAppliances']>>,
  'parseAs'
>;
export function getApiV1ElectricityAppliancesV2(
  client: HommikClient,
  options: GetApiV1ElectricityAppliancesV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/electricity/appliances', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1ElectricityAppliancesV2',
      method: 'get',
      path: '/api/v1/electricity/appliances',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1ElectricityAppliancesV2Response = Awaited<
  ReturnType<typeof getApiV1ElectricityAppliancesV2>
>;

export type GetApiV1ElectricityCostRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1ElectricityCost']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1ElectricityCost(
  client: HommikClient,
  options: GetApiV1ElectricityCostRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/electricity/cost', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1ElectricityCost', method: 'get', path: '/api/v1/electricity/cost' },
    options.signal,
  );
}
export type GetApiV1ElectricityCostResponse = Awaited<ReturnType<typeof getApiV1ElectricityCost>>;

export type GetApiV1ElectricityCostV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1ElectricityCost']>>,
  'parseAs'
>;
export function getApiV1ElectricityCostV2(
  client: HommikClient,
  options: GetApiV1ElectricityCostV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/electricity/cost', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1ElectricityCostV2',
      method: 'get',
      path: '/api/v1/electricity/cost',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1ElectricityCostV2Response = Awaited<
  ReturnType<typeof getApiV1ElectricityCostV2>
>;

export type GetApiV1ElectricityForecastRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1ElectricityForecast']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1ElectricityForecast(
  client: HommikClient,
  options: GetApiV1ElectricityForecastRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/electricity/forecast', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1ElectricityForecast', method: 'get', path: '/api/v1/electricity/forecast' },
    options.signal,
  );
}
export type GetApiV1ElectricityForecastResponse = Awaited<
  ReturnType<typeof getApiV1ElectricityForecast>
>;

export type GetApiV1ElectricityForecastV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1ElectricityForecast']>>,
  'parseAs'
>;
export function getApiV1ElectricityForecastV2(
  client: HommikClient,
  options: GetApiV1ElectricityForecastV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/electricity/forecast', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1ElectricityForecastV2',
      method: 'get',
      path: '/api/v1/electricity/forecast',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1ElectricityForecastV2Response = Awaited<
  ReturnType<typeof getApiV1ElectricityForecastV2>
>;

export type GetApiV1ElectricityForecastAccuracyRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1ElectricityForecastAccuracy']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1ElectricityForecastAccuracy(
  client: HommikClient,
  options: GetApiV1ElectricityForecastAccuracyRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/electricity/forecast/accuracy', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1ElectricityForecastAccuracy',
      method: 'get',
      path: '/api/v1/electricity/forecast/accuracy',
    },
    options.signal,
  );
}
export type GetApiV1ElectricityForecastAccuracyResponse = Awaited<
  ReturnType<typeof getApiV1ElectricityForecastAccuracy>
>;

export type GetApiV1ElectricityForecastAccuracyV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1ElectricityForecastAccuracy']>>,
  'parseAs'
>;
export function getApiV1ElectricityForecastAccuracyV2(
  client: HommikClient,
  options: GetApiV1ElectricityForecastAccuracyV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/electricity/forecast/accuracy', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1ElectricityForecastAccuracyV2',
      method: 'get',
      path: '/api/v1/electricity/forecast/accuracy',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1ElectricityForecastAccuracyV2Response = Awaited<
  ReturnType<typeof getApiV1ElectricityForecastAccuracyV2>
>;

export type GetApiV1ElectricityForecastBestDaysRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1ElectricityForecastBestDays']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1ElectricityForecastBestDays(
  client: HommikClient,
  options: GetApiV1ElectricityForecastBestDaysRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/electricity/forecast/best-days', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1ElectricityForecastBestDays',
      method: 'get',
      path: '/api/v1/electricity/forecast/best-days',
    },
    options.signal,
  );
}
export type GetApiV1ElectricityForecastBestDaysResponse = Awaited<
  ReturnType<typeof getApiV1ElectricityForecastBestDays>
>;

export type GetApiV1ElectricityForecastBestDaysV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1ElectricityForecastBestDays']>>,
  'parseAs'
>;
export function getApiV1ElectricityForecastBestDaysV2(
  client: HommikClient,
  options: GetApiV1ElectricityForecastBestDaysV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/electricity/forecast/best-days', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1ElectricityForecastBestDaysV2',
      method: 'get',
      path: '/api/v1/electricity/forecast/best-days',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1ElectricityForecastBestDaysV2Response = Awaited<
  ReturnType<typeof getApiV1ElectricityForecastBestDaysV2>
>;

export type GetApiV1ElectricityForecastSummaryRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1ElectricityForecastSummary']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1ElectricityForecastSummary(
  client: HommikClient,
  options: GetApiV1ElectricityForecastSummaryRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/electricity/forecast/summary', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1ElectricityForecastSummary',
      method: 'get',
      path: '/api/v1/electricity/forecast/summary',
    },
    options.signal,
  );
}
export type GetApiV1ElectricityForecastSummaryResponse = Awaited<
  ReturnType<typeof getApiV1ElectricityForecastSummary>
>;

export type GetApiV1ElectricityForecastSummaryV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1ElectricityForecastSummary']>>,
  'parseAs'
>;
export function getApiV1ElectricityForecastSummaryV2(
  client: HommikClient,
  options: GetApiV1ElectricityForecastSummaryV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/electricity/forecast/summary', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1ElectricityForecastSummaryV2',
      method: 'get',
      path: '/api/v1/electricity/forecast/summary',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1ElectricityForecastSummaryV2Response = Awaited<
  ReturnType<typeof getApiV1ElectricityForecastSummaryV2>
>;

export type GetApiV1ElectricityMonthRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1ElectricityMonth']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1ElectricityMonth(
  client: HommikClient,
  options: GetApiV1ElectricityMonthRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/electricity/month', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1ElectricityMonth', method: 'get', path: '/api/v1/electricity/month' },
    options.signal,
  );
}
export type GetApiV1ElectricityMonthResponse = Awaited<ReturnType<typeof getApiV1ElectricityMonth>>;

export type GetApiV1ElectricityMonthV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1ElectricityMonth']>>,
  'parseAs'
>;
export function getApiV1ElectricityMonthV2(
  client: HommikClient,
  options: GetApiV1ElectricityMonthV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/electricity/month', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1ElectricityMonthV2',
      method: 'get',
      path: '/api/v1/electricity/month',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1ElectricityMonthV2Response = Awaited<
  ReturnType<typeof getApiV1ElectricityMonthV2>
>;

export type GetApiV1ElectricityMonthlyEstimateRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1ElectricityMonthlyEstimate']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1ElectricityMonthlyEstimate(
  client: HommikClient,
  options: GetApiV1ElectricityMonthlyEstimateRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/electricity/monthly-estimate', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1ElectricityMonthlyEstimate',
      method: 'get',
      path: '/api/v1/electricity/monthly-estimate',
    },
    options.signal,
  );
}
export type GetApiV1ElectricityMonthlyEstimateResponse = Awaited<
  ReturnType<typeof getApiV1ElectricityMonthlyEstimate>
>;

export type GetApiV1ElectricityMonthlyEstimateV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1ElectricityMonthlyEstimate']>>,
  'parseAs'
>;
export function getApiV1ElectricityMonthlyEstimateV2(
  client: HommikClient,
  options: GetApiV1ElectricityMonthlyEstimateV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/electricity/monthly-estimate', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1ElectricityMonthlyEstimateV2',
      method: 'get',
      path: '/api/v1/electricity/monthly-estimate',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1ElectricityMonthlyEstimateV2Response = Awaited<
  ReturnType<typeof getApiV1ElectricityMonthlyEstimateV2>
>;

export type GetApiV1ElectricityNowSummaryRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1ElectricityNowSummary']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1ElectricityNowSummary(
  client: HommikClient,
  options: GetApiV1ElectricityNowSummaryRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/electricity/now-summary', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1ElectricityNowSummary', method: 'get', path: '/api/v1/electricity/now-summary' },
    options.signal,
  );
}
export type GetApiV1ElectricityNowSummaryResponse = Awaited<
  ReturnType<typeof getApiV1ElectricityNowSummary>
>;

export type GetApiV1ElectricityNowSummaryV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1ElectricityNowSummary']>>,
  'parseAs'
>;
export function getApiV1ElectricityNowSummaryV2(
  client: HommikClient,
  options: GetApiV1ElectricityNowSummaryV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/electricity/now-summary', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1ElectricityNowSummaryV2',
      method: 'get',
      path: '/api/v1/electricity/now-summary',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1ElectricityNowSummaryV2Response = Awaited<
  ReturnType<typeof getApiV1ElectricityNowSummaryV2>
>;

export type GetApiV1ElectricityPlanRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1ElectricityPlan']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1ElectricityPlan(
  client: HommikClient,
  options: GetApiV1ElectricityPlanRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/electricity/plan', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1ElectricityPlan', method: 'get', path: '/api/v1/electricity/plan' },
    options.signal,
  );
}
export type GetApiV1ElectricityPlanResponse = Awaited<ReturnType<typeof getApiV1ElectricityPlan>>;

export type GetApiV1ElectricityPlanV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1ElectricityPlan']>>,
  'parseAs'
>;
export function getApiV1ElectricityPlanV2(
  client: HommikClient,
  options: GetApiV1ElectricityPlanV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/electricity/plan', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1ElectricityPlanV2',
      method: 'get',
      path: '/api/v1/electricity/plan',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1ElectricityPlanV2Response = Awaited<
  ReturnType<typeof getApiV1ElectricityPlanV2>
>;

export type GetApiV1ElectricityStatsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1ElectricityStats']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1ElectricityStats(
  client: HommikClient,
  options: GetApiV1ElectricityStatsRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/electricity/stats', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1ElectricityStats', method: 'get', path: '/api/v1/electricity/stats' },
    options.signal,
  );
}
export type GetApiV1ElectricityStatsResponse = Awaited<ReturnType<typeof getApiV1ElectricityStats>>;

export type GetApiV1ElectricityStatsV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1ElectricityStats']>>,
  'parseAs'
>;
export function getApiV1ElectricityStatsV2(
  client: HommikClient,
  options: GetApiV1ElectricityStatsV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/electricity/stats', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1ElectricityStatsV2',
      method: 'get',
      path: '/api/v1/electricity/stats',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1ElectricityStatsV2Response = Awaited<
  ReturnType<typeof getApiV1ElectricityStatsV2>
>;

export type GetApiV1ElectricityTariffsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1ElectricityTariffs']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize' | 'collection'
>;
export function getApiV1ElectricityTariffs(
  client: HommikClient,
  options: GetApiV1ElectricityTariffsRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/electricity/tariffs', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1ElectricityTariffs', method: 'get', path: '/api/v1/electricity/tariffs' },
    options.signal,
  );
}
export type GetApiV1ElectricityTariffsResponse = Awaited<
  ReturnType<typeof getApiV1ElectricityTariffs>
>;

export type GetApiV1ElectricityTariffsV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1ElectricityTariffs']>>,
  'parseAs'
>;
export function getApiV1ElectricityTariffsV2(
  client: HommikClient,
  options: GetApiV1ElectricityTariffsV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/electricity/tariffs', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1ElectricityTariffsV2',
      method: 'get',
      path: '/api/v1/electricity/tariffs',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1ElectricityTariffsV2Response = Awaited<
  ReturnType<typeof getApiV1ElectricityTariffsV2>
>;

export type GetApiV1ElectricityWindowRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1ElectricityWindow']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1ElectricityWindow(
  client: HommikClient,
  options: GetApiV1ElectricityWindowRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/electricity/window', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1ElectricityWindow', method: 'get', path: '/api/v1/electricity/window' },
    options.signal,
  );
}
export type GetApiV1ElectricityWindowResponse = Awaited<
  ReturnType<typeof getApiV1ElectricityWindow>
>;

export type GetApiV1ElectricityWindowV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1ElectricityWindow']>>,
  'parseAs'
>;
export function getApiV1ElectricityWindowV2(
  client: HommikClient,
  options: GetApiV1ElectricityWindowV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/electricity/window', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1ElectricityWindowV2',
      method: 'get',
      path: '/api/v1/electricity/window',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1ElectricityWindowV2Response = Awaited<
  ReturnType<typeof getApiV1ElectricityWindowV2>
>;

export type GetApiV1EmailUnsubscribeRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1EmailUnsubscribe']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1EmailUnsubscribe(
  client: HommikClient,
  options: GetApiV1EmailUnsubscribeRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/email/unsubscribe', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1EmailUnsubscribe', method: 'get', path: '/api/v1/email/unsubscribe' },
    options.signal,
  );
}
export type GetApiV1EmailUnsubscribeResponse = Awaited<ReturnType<typeof getApiV1EmailUnsubscribe>>;

export type GetApiV1EmailUnsubscribeV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1EmailUnsubscribe']>>,
  'parseAs'
>;
export function getApiV1EmailUnsubscribeV2(
  client: HommikClient,
  options: GetApiV1EmailUnsubscribeV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/email/unsubscribe', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1EmailUnsubscribeV2',
      method: 'get',
      path: '/api/v1/email/unsubscribe',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1EmailUnsubscribeV2Response = Awaited<
  ReturnType<typeof getApiV1EmailUnsubscribeV2>
>;

export type GetApiV1EventsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1Events']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1Events(client: HommikClient, options: GetApiV1EventsRequest = {}) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/events', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1Events', method: 'get', path: '/api/v1/events' },
    options.signal,
  );
}
export type GetApiV1EventsResponse = Awaited<ReturnType<typeof getApiV1Events>>;

export type GetApiV1EventsV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1Events']>>,
  'parseAs'
>;
export function getApiV1EventsV2(client: HommikClient, options: GetApiV1EventsV2Request = {}) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/events', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1EventsV2', method: 'get', path: '/api/v1/events', canonical: true },
    options.signal,
  );
}
export type GetApiV1EventsV2Response = Awaited<ReturnType<typeof getApiV1EventsV2>>;

export type GetApiV1EventsByIdBriefingRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1EventsByIdBriefing']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1EventsByIdBriefing(
  client: HommikClient,
  options: GetApiV1EventsByIdBriefingRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/events/{id}/briefing', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1EventsByIdBriefing', method: 'get', path: '/api/v1/events/{id}/briefing' },
    options.signal,
  );
}
export type GetApiV1EventsByIdBriefingResponse = Awaited<
  ReturnType<typeof getApiV1EventsByIdBriefing>
>;

export type GetApiV1EventsByIdBriefingV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1EventsByIdBriefing']>>,
  'parseAs'
>;
export function getApiV1EventsByIdBriefingV2(
  client: HommikClient,
  options: GetApiV1EventsByIdBriefingV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/events/{id}/briefing', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1EventsByIdBriefingV2',
      method: 'get',
      path: '/api/v1/events/{id}/briefing',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1EventsByIdBriefingV2Response = Awaited<
  ReturnType<typeof getApiV1EventsByIdBriefingV2>
>;

export type GetApiV1EventsByIdBriefingAudioRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1EventsByIdBriefingAudio']>>, 'parseAs'>,
  'contentLanguage' | 'tz',
  { lang?: 'et' }
>;
export function getApiV1EventsByIdBriefingAudio(
  client: HommikClient,
  options: GetApiV1EventsByIdBriefingAudioRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/events/{id}/briefing/audio', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1EventsByIdBriefingAudio',
      method: 'get',
      path: '/api/v1/events/{id}/briefing/audio',
    },
    options.signal,
  );
}
export type GetApiV1EventsByIdBriefingAudioResponse = Awaited<
  ReturnType<typeof getApiV1EventsByIdBriefingAudio>
>;

export type GetApiV1EventsByIdBriefingAudioV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1EventsByIdBriefingAudio']>>,
  'parseAs'
>;
export function getApiV1EventsByIdBriefingAudioV2(
  client: HommikClient,
  options: GetApiV1EventsByIdBriefingAudioV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/events/{id}/briefing/audio', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1EventsByIdBriefingAudioV2',
      method: 'get',
      path: '/api/v1/events/{id}/briefing/audio',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1EventsByIdBriefingAudioV2Response = Awaited<
  ReturnType<typeof getApiV1EventsByIdBriefingAudioV2>
>;

export type GetApiV1GeoReverseRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1GeoReverse']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1GeoReverse(client: HommikClient, options: GetApiV1GeoReverseRequest) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/geo/reverse', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1GeoReverse', method: 'get', path: '/api/v1/geo/reverse' },
    options.signal,
  );
}
export type GetApiV1GeoReverseResponse = Awaited<ReturnType<typeof getApiV1GeoReverse>>;

export type GetApiV1GeoReverseV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1GeoReverse']>>,
  'parseAs'
>;
export function getApiV1GeoReverseV2(client: HommikClient, options: GetApiV1GeoReverseV2Request) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/geo/reverse', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1GeoReverseV2', method: 'get', path: '/api/v1/geo/reverse', canonical: true },
    options.signal,
  );
}
export type GetApiV1GeoReverseV2Response = Awaited<ReturnType<typeof getApiV1GeoReverseV2>>;

export type GetApiV1GeoSearchRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1GeoSearch']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1GeoSearch(client: HommikClient, options: GetApiV1GeoSearchRequest) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/geo/search', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1GeoSearch', method: 'get', path: '/api/v1/geo/search' },
    options.signal,
  );
}
export type GetApiV1GeoSearchResponse = Awaited<ReturnType<typeof getApiV1GeoSearch>>;

export type GetApiV1GeoSearchV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1GeoSearch']>>,
  'parseAs'
>;
export function getApiV1GeoSearchV2(client: HommikClient, options: GetApiV1GeoSearchV2Request) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/geo/search', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1GeoSearchV2', method: 'get', path: '/api/v1/geo/search', canonical: true },
    options.signal,
  );
}
export type GetApiV1GeoSearchV2Response = Awaited<ReturnType<typeof getApiV1GeoSearchV2>>;

export type GetApiV1HealthRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1Health']>>, 'parseAs'>,
  never
>;
export function getApiV1Health(client: HommikClient, options: GetApiV1HealthRequest = {}) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/health', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1Health', method: 'get', path: '/api/v1/health' },
    options.signal,
  );
}
export type GetApiV1HealthResponse = Awaited<ReturnType<typeof getApiV1Health>>;

export type GetApiV1HouseholdsByIdRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1HouseholdsById']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize' | 'collection'
>;
export function getApiV1HouseholdsById(
  client: HommikClient,
  options: GetApiV1HouseholdsByIdRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/households/{id}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1HouseholdsById', method: 'get', path: '/api/v1/households/{id}' },
    options.signal,
  );
}
export type GetApiV1HouseholdsByIdResponse = Awaited<ReturnType<typeof getApiV1HouseholdsById>>;

export type GetApiV1HouseholdsByIdV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1HouseholdsById']>>,
  'parseAs'
>;
export function getApiV1HouseholdsByIdV2(
  client: HommikClient,
  options: GetApiV1HouseholdsByIdV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/households/{id}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1HouseholdsByIdV2',
      method: 'get',
      path: '/api/v1/households/{id}',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1HouseholdsByIdV2Response = Awaited<ReturnType<typeof getApiV1HouseholdsByIdV2>>;

export type GetApiV1HouseholdsByIdInvitesRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1HouseholdsByIdInvites']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1HouseholdsByIdInvites(
  client: HommikClient,
  options: GetApiV1HouseholdsByIdInvitesRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/households/{id}/invites', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1HouseholdsByIdInvites', method: 'get', path: '/api/v1/households/{id}/invites' },
    options.signal,
  );
}
export type GetApiV1HouseholdsByIdInvitesResponse = Awaited<
  ReturnType<typeof getApiV1HouseholdsByIdInvites>
>;

export type GetApiV1HouseholdsByIdInvitesV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1HouseholdsByIdInvites']>>,
  'parseAs'
>;
export function getApiV1HouseholdsByIdInvitesV2(
  client: HommikClient,
  options: GetApiV1HouseholdsByIdInvitesV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/households/{id}/invites', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1HouseholdsByIdInvitesV2',
      method: 'get',
      path: '/api/v1/households/{id}/invites',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1HouseholdsByIdInvitesV2Response = Awaited<
  ReturnType<typeof getApiV1HouseholdsByIdInvitesV2>
>;

export type GetApiV1HouseholdsByIdSpaceRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1HouseholdsByIdSpace']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize' | 'collection'
>;
export function getApiV1HouseholdsByIdSpace(
  client: HommikClient,
  options: GetApiV1HouseholdsByIdSpaceRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/households/{id}/space', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1HouseholdsByIdSpace', method: 'get', path: '/api/v1/households/{id}/space' },
    options.signal,
  );
}
export type GetApiV1HouseholdsByIdSpaceResponse = Awaited<
  ReturnType<typeof getApiV1HouseholdsByIdSpace>
>;

export type GetApiV1HouseholdsByIdSpaceV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1HouseholdsByIdSpace']>>,
  'parseAs'
>;
export function getApiV1HouseholdsByIdSpaceV2(
  client: HommikClient,
  options: GetApiV1HouseholdsByIdSpaceV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/households/{id}/space', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1HouseholdsByIdSpaceV2',
      method: 'get',
      path: '/api/v1/households/{id}/space',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1HouseholdsByIdSpaceV2Response = Awaited<
  ReturnType<typeof getApiV1HouseholdsByIdSpaceV2>
>;

export type GetApiV1I18nByLangRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1I18nByLang']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1I18nByLang(client: HommikClient, options: GetApiV1I18nByLangRequest) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/i18n/{lang}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1I18nByLang', method: 'get', path: '/api/v1/i18n/{lang}' },
    options.signal,
  );
}
export type GetApiV1I18nByLangResponse = Awaited<ReturnType<typeof getApiV1I18nByLang>>;

export type GetApiV1I18nByLangV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1I18nByLang']>>,
  'parseAs'
>;
export function getApiV1I18nByLangV2(client: HommikClient, options: GetApiV1I18nByLangV2Request) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/i18n/{lang}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1I18nByLangV2', method: 'get', path: '/api/v1/i18n/{lang}', canonical: true },
    options.signal,
  );
}
export type GetApiV1I18nByLangV2Response = Awaited<ReturnType<typeof getApiV1I18nByLangV2>>;

export type GetApiV1ImgRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1Img']>>, 'parseAs'>,
  never
>;
export function getApiV1Img(client: HommikClient, options: GetApiV1ImgRequest = {}) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/img', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'arrayBuffer',
      }),
    { id: 'getApiV1Img', method: 'get', path: '/api/v1/img' },
    options.signal,
  );
}
export type GetApiV1ImgResponse = Awaited<ReturnType<typeof getApiV1Img>>;

export type GetApiV1ImgInfoRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1ImgInfo']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1ImgInfo(client: HommikClient, options: GetApiV1ImgInfoRequest = {}) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/img/info', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1ImgInfo', method: 'get', path: '/api/v1/img/info' },
    options.signal,
  );
}
export type GetApiV1ImgInfoResponse = Awaited<ReturnType<typeof getApiV1ImgInfo>>;

export type GetApiV1ImgInfoV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1ImgInfo']>>,
  'parseAs'
>;
export function getApiV1ImgInfoV2(client: HommikClient, options: GetApiV1ImgInfoV2Request = {}) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/img/info', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1ImgInfoV2', method: 'get', path: '/api/v1/img/info', canonical: true },
    options.signal,
  );
}
export type GetApiV1ImgInfoV2Response = Awaited<ReturnType<typeof getApiV1ImgInfoV2>>;

export type GetApiV1LayersRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1Layers']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1Layers(client: HommikClient, options: GetApiV1LayersRequest = {}) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/layers', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1Layers', method: 'get', path: '/api/v1/layers' },
    options.signal,
  );
}
export type GetApiV1LayersResponse = Awaited<ReturnType<typeof getApiV1Layers>>;

export type GetApiV1LayersV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1Layers']>>,
  'parseAs'
>;
export function getApiV1LayersV2(client: HommikClient, options: GetApiV1LayersV2Request = {}) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/layers', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1LayersV2', method: 'get', path: '/api/v1/layers', canonical: true },
    options.signal,
  );
}
export type GetApiV1LayersV2Response = Awaited<ReturnType<typeof getApiV1LayersV2>>;

export type GetApiV1LayersByIdRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1LayersById']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1LayersById(client: HommikClient, options: GetApiV1LayersByIdRequest) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/layers/{id}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1LayersById', method: 'get', path: '/api/v1/layers/{id}' },
    options.signal,
  );
}
export type GetApiV1LayersByIdResponse = Awaited<ReturnType<typeof getApiV1LayersById>>;

export type GetApiV1LayersByIdV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1LayersById']>>,
  'parseAs'
>;
export function getApiV1LayersByIdV2(client: HommikClient, options: GetApiV1LayersByIdV2Request) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/layers/{id}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1LayersByIdV2', method: 'get', path: '/api/v1/layers/{id}', canonical: true },
    options.signal,
  );
}
export type GetApiV1LayersByIdV2Response = Awaited<ReturnType<typeof getApiV1LayersByIdV2>>;

export type GetApiV1MapBasemapRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1MapBasemap']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1MapBasemap(client: HommikClient, options: GetApiV1MapBasemapRequest = {}) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/map/basemap', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MapBasemap', method: 'get', path: '/api/v1/map/basemap' },
    options.signal,
  );
}
export type GetApiV1MapBasemapResponse = Awaited<ReturnType<typeof getApiV1MapBasemap>>;

export type GetApiV1MapBasemapV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1MapBasemap']>>,
  'parseAs'
>;
export function getApiV1MapBasemapV2(
  client: HommikClient,
  options: GetApiV1MapBasemapV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/map/basemap', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MapBasemapV2', method: 'get', path: '/api/v1/map/basemap', canonical: true },
    options.signal,
  );
}
export type GetApiV1MapBasemapV2Response = Awaited<ReturnType<typeof getApiV1MapBasemapV2>>;

export type GetApiV1MapEstoniaRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1MapEstonia']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1MapEstonia(client: HommikClient, options: GetApiV1MapEstoniaRequest = {}) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/map/estonia', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MapEstonia', method: 'get', path: '/api/v1/map/estonia' },
    options.signal,
  );
}
export type GetApiV1MapEstoniaResponse = Awaited<ReturnType<typeof getApiV1MapEstonia>>;

export type GetApiV1MapEstoniaV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1MapEstonia']>>,
  'parseAs'
>;
export function getApiV1MapEstoniaV2(
  client: HommikClient,
  options: GetApiV1MapEstoniaV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/map/estonia', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MapEstoniaV2', method: 'get', path: '/api/v1/map/estonia', canonical: true },
    options.signal,
  );
}
export type GetApiV1MapEstoniaV2Response = Awaited<ReturnType<typeof getApiV1MapEstoniaV2>>;

export type GetApiV1MapEstoniaPmtilesRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1MapEstoniaPmtiles']>>, 'parseAs'>,
  never
>;
export function getApiV1MapEstoniaPmtiles(
  client: HommikClient,
  options: GetApiV1MapEstoniaPmtilesRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/map/estonia.pmtiles', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'arrayBuffer',
      }),
    { id: 'getApiV1MapEstoniaPmtiles', method: 'get', path: '/api/v1/map/estonia.pmtiles' },
    options.signal,
  );
}
export type GetApiV1MapEstoniaPmtilesResponse = Awaited<
  ReturnType<typeof getApiV1MapEstoniaPmtiles>
>;

export type GetApiV1MapStyleJsonRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1MapStyleJson']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1MapStyleJson(
  client: HommikClient,
  options: GetApiV1MapStyleJsonRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/map/style.json', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MapStyleJson', method: 'get', path: '/api/v1/map/style.json' },
    options.signal,
  );
}
export type GetApiV1MapStyleJsonResponse = Awaited<ReturnType<typeof getApiV1MapStyleJson>>;

export type GetApiV1MapStyleJsonV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1MapStyleJson']>>,
  'parseAs'
>;
export function getApiV1MapStyleJsonV2(
  client: HommikClient,
  options: GetApiV1MapStyleJsonV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/map/style.json', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1MapStyleJsonV2',
      method: 'get',
      path: '/api/v1/map/style.json',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1MapStyleJsonV2Response = Awaited<ReturnType<typeof getApiV1MapStyleJsonV2>>;

export type GetApiV1MapTilesByZByXByYMvtRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1MapTilesByZByXByYMvt']>>, 'parseAs'>,
  never
>;
export function getApiV1MapTilesByZByXByYMvt(
  client: HommikClient,
  options: GetApiV1MapTilesByZByXByYMvtRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/map/tiles/{z}/{x}/{y}.mvt', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'arrayBuffer',
      }),
    {
      id: 'getApiV1MapTilesByZByXByYMvt',
      method: 'get',
      path: '/api/v1/map/tiles/{z}/{x}/{y}.mvt',
    },
    options.signal,
  );
}
export type GetApiV1MapTilesByZByXByYMvtResponse = Awaited<
  ReturnType<typeof getApiV1MapTilesByZByXByYMvt>
>;

export type GetApiV1MapWorldPmtilesRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1MapWorldPmtiles']>>, 'parseAs'>,
  never
>;
export function getApiV1MapWorldPmtiles(
  client: HommikClient,
  options: GetApiV1MapWorldPmtilesRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/map/world.pmtiles', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'arrayBuffer',
      }),
    { id: 'getApiV1MapWorldPmtiles', method: 'get', path: '/api/v1/map/world.pmtiles' },
    options.signal,
  );
}
export type GetApiV1MapWorldPmtilesResponse = Awaited<ReturnType<typeof getApiV1MapWorldPmtiles>>;

export type GetApiV1MarketsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1Markets']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1Markets(client: HommikClient, options: GetApiV1MarketsRequest = {}) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/markets', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1Markets', method: 'get', path: '/api/v1/markets' },
    options.signal,
  );
}
export type GetApiV1MarketsResponse = Awaited<ReturnType<typeof getApiV1Markets>>;

export type GetApiV1MarketsV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1Markets']>>,
  'parseAs'
>;
export function getApiV1MarketsV2(client: HommikClient, options: GetApiV1MarketsV2Request = {}) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/markets', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MarketsV2', method: 'get', path: '/api/v1/markets', canonical: true },
    options.signal,
  );
}
export type GetApiV1MarketsV2Response = Awaited<ReturnType<typeof getApiV1MarketsV2>>;

export type GetApiV1MarketsBySymbolRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1MarketsBySymbol']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1MarketsBySymbol(
  client: HommikClient,
  options: GetApiV1MarketsBySymbolRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/markets/{symbol}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MarketsBySymbol', method: 'get', path: '/api/v1/markets/{symbol}' },
    options.signal,
  );
}
export type GetApiV1MarketsBySymbolResponse = Awaited<ReturnType<typeof getApiV1MarketsBySymbol>>;

export type GetApiV1MarketsBySymbolV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1MarketsBySymbol']>>,
  'parseAs'
>;
export function getApiV1MarketsBySymbolV2(
  client: HommikClient,
  options: GetApiV1MarketsBySymbolV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/markets/{symbol}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1MarketsBySymbolV2',
      method: 'get',
      path: '/api/v1/markets/{symbol}',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1MarketsBySymbolV2Response = Awaited<
  ReturnType<typeof getApiV1MarketsBySymbolV2>
>;

export type GetApiV1MarketsBySymbolCandlesRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1MarketsBySymbolCandles']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1MarketsBySymbolCandles(
  client: HommikClient,
  options: GetApiV1MarketsBySymbolCandlesRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/markets/{symbol}/candles', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1MarketsBySymbolCandles',
      method: 'get',
      path: '/api/v1/markets/{symbol}/candles',
    },
    options.signal,
  );
}
export type GetApiV1MarketsBySymbolCandlesResponse = Awaited<
  ReturnType<typeof getApiV1MarketsBySymbolCandles>
>;

export type GetApiV1MarketsBySymbolCandlesV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1MarketsBySymbolCandles']>>,
  'parseAs'
>;
export function getApiV1MarketsBySymbolCandlesV2(
  client: HommikClient,
  options: GetApiV1MarketsBySymbolCandlesV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/markets/{symbol}/candles', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1MarketsBySymbolCandlesV2',
      method: 'get',
      path: '/api/v1/markets/{symbol}/candles',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1MarketsBySymbolCandlesV2Response = Awaited<
  ReturnType<typeof getApiV1MarketsBySymbolCandlesV2>
>;

export type GetApiV1MarketsBySymbolNewsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1MarketsBySymbolNews']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1MarketsBySymbolNews(
  client: HommikClient,
  options: GetApiV1MarketsBySymbolNewsRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/markets/{symbol}/news', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MarketsBySymbolNews', method: 'get', path: '/api/v1/markets/{symbol}/news' },
    options.signal,
  );
}
export type GetApiV1MarketsBySymbolNewsResponse = Awaited<
  ReturnType<typeof getApiV1MarketsBySymbolNews>
>;

export type GetApiV1MarketsBySymbolNewsV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1MarketsBySymbolNews']>>,
  'parseAs'
>;
export function getApiV1MarketsBySymbolNewsV2(
  client: HommikClient,
  options: GetApiV1MarketsBySymbolNewsV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/markets/{symbol}/news', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1MarketsBySymbolNewsV2',
      method: 'get',
      path: '/api/v1/markets/{symbol}/news',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1MarketsBySymbolNewsV2Response = Awaited<
  ReturnType<typeof getApiV1MarketsBySymbolNewsV2>
>;

export type GetApiV1MarketsBySymbolProfileRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1MarketsBySymbolProfile']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1MarketsBySymbolProfile(
  client: HommikClient,
  options: GetApiV1MarketsBySymbolProfileRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/markets/{symbol}/profile', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1MarketsBySymbolProfile',
      method: 'get',
      path: '/api/v1/markets/{symbol}/profile',
    },
    options.signal,
  );
}
export type GetApiV1MarketsBySymbolProfileResponse = Awaited<
  ReturnType<typeof getApiV1MarketsBySymbolProfile>
>;

export type GetApiV1MarketsBySymbolProfileV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1MarketsBySymbolProfile']>>,
  'parseAs'
>;
export function getApiV1MarketsBySymbolProfileV2(
  client: HommikClient,
  options: GetApiV1MarketsBySymbolProfileV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/markets/{symbol}/profile', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1MarketsBySymbolProfileV2',
      method: 'get',
      path: '/api/v1/markets/{symbol}/profile',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1MarketsBySymbolProfileV2Response = Awaited<
  ReturnType<typeof getApiV1MarketsBySymbolProfileV2>
>;

export type GetApiV1MarketsHeatmapRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1MarketsHeatmap']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1MarketsHeatmap(
  client: HommikClient,
  options: GetApiV1MarketsHeatmapRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/markets/heatmap', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MarketsHeatmap', method: 'get', path: '/api/v1/markets/heatmap' },
    options.signal,
  );
}
export type GetApiV1MarketsHeatmapResponse = Awaited<ReturnType<typeof getApiV1MarketsHeatmap>>;

export type GetApiV1MarketsHeatmapV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1MarketsHeatmap']>>,
  'parseAs'
>;
export function getApiV1MarketsHeatmapV2(
  client: HommikClient,
  options: GetApiV1MarketsHeatmapV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/markets/heatmap', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1MarketsHeatmapV2',
      method: 'get',
      path: '/api/v1/markets/heatmap',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1MarketsHeatmapV2Response = Awaited<ReturnType<typeof getApiV1MarketsHeatmapV2>>;

export type GetApiV1MarketsMoversRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1MarketsMovers']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize' | 'collection'
>;
export function getApiV1MarketsMovers(
  client: HommikClient,
  options: GetApiV1MarketsMoversRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/markets/movers', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MarketsMovers', method: 'get', path: '/api/v1/markets/movers' },
    options.signal,
  );
}
export type GetApiV1MarketsMoversResponse = Awaited<ReturnType<typeof getApiV1MarketsMovers>>;

export type GetApiV1MarketsMoversV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1MarketsMovers']>>,
  'parseAs'
>;
export function getApiV1MarketsMoversV2(
  client: HommikClient,
  options: GetApiV1MarketsMoversV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/markets/movers', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1MarketsMoversV2',
      method: 'get',
      path: '/api/v1/markets/movers',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1MarketsMoversV2Response = Awaited<ReturnType<typeof getApiV1MarketsMoversV2>>;

export type GetApiV1MarketsSearchRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1MarketsSearch']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1MarketsSearch(
  client: HommikClient,
  options: GetApiV1MarketsSearchRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/markets/search', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MarketsSearch', method: 'get', path: '/api/v1/markets/search' },
    options.signal,
  );
}
export type GetApiV1MarketsSearchResponse = Awaited<ReturnType<typeof getApiV1MarketsSearch>>;

export type GetApiV1MarketsSearchV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1MarketsSearch']>>,
  'parseAs'
>;
export function getApiV1MarketsSearchV2(
  client: HommikClient,
  options: GetApiV1MarketsSearchV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/markets/search', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1MarketsSearchV2',
      method: 'get',
      path: '/api/v1/markets/search',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1MarketsSearchV2Response = Awaited<ReturnType<typeof getApiV1MarketsSearchV2>>;

export type GetApiV1MarketsWhatifRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1MarketsWhatif']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1MarketsWhatif(client: HommikClient, options: GetApiV1MarketsWhatifRequest) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/markets/whatif', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MarketsWhatif', method: 'get', path: '/api/v1/markets/whatif' },
    options.signal,
  );
}
export type GetApiV1MarketsWhatifResponse = Awaited<ReturnType<typeof getApiV1MarketsWhatif>>;

export type GetApiV1MarketsWhatifV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1MarketsWhatif']>>,
  'parseAs'
>;
export function getApiV1MarketsWhatifV2(
  client: HommikClient,
  options: GetApiV1MarketsWhatifV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/markets/whatif', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1MarketsWhatifV2',
      method: 'get',
      path: '/api/v1/markets/whatif',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1MarketsWhatifV2Response = Awaited<ReturnType<typeof getApiV1MarketsWhatifV2>>;

export type GetApiV1MeActivityRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1MeActivity']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1MeActivity(client: HommikClient, options: GetApiV1MeActivityRequest = {}) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/me/activity', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MeActivity', method: 'get', path: '/api/v1/me/activity' },
    options.signal,
  );
}
export type GetApiV1MeActivityResponse = Awaited<ReturnType<typeof getApiV1MeActivity>>;

export type GetApiV1MeActivityV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1MeActivity']>>,
  'parseAs'
>;
export function getApiV1MeActivityV2(
  client: HommikClient,
  options: GetApiV1MeActivityV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/me/activity', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MeActivityV2', method: 'get', path: '/api/v1/me/activity', canonical: true },
    options.signal,
  );
}
export type GetApiV1MeActivityV2Response = Awaited<ReturnType<typeof getApiV1MeActivityV2>>;

export type GetApiV1MeAdminAccessRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1MeAdminAccess']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1MeAdminAccess(
  client: HommikClient,
  options: GetApiV1MeAdminAccessRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/me/admin-access', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MeAdminAccess', method: 'get', path: '/api/v1/me/admin-access' },
    options.signal,
  );
}
export type GetApiV1MeAdminAccessResponse = Awaited<ReturnType<typeof getApiV1MeAdminAccess>>;

export type GetApiV1MeAdminAccessV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1MeAdminAccess']>>,
  'parseAs'
>;
export function getApiV1MeAdminAccessV2(
  client: HommikClient,
  options: GetApiV1MeAdminAccessV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/me/admin-access', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1MeAdminAccessV2',
      method: 'get',
      path: '/api/v1/me/admin-access',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1MeAdminAccessV2Response = Awaited<ReturnType<typeof getApiV1MeAdminAccessV2>>;

export type GetApiV1MeAdminModeRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1MeAdminMode']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1MeAdminMode(
  client: HommikClient,
  options: GetApiV1MeAdminModeRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/me/admin-mode', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MeAdminMode', method: 'get', path: '/api/v1/me/admin-mode' },
    options.signal,
  );
}
export type GetApiV1MeAdminModeResponse = Awaited<ReturnType<typeof getApiV1MeAdminMode>>;

export type GetApiV1MeAdminModeV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1MeAdminMode']>>,
  'parseAs'
>;
export function getApiV1MeAdminModeV2(
  client: HommikClient,
  options: GetApiV1MeAdminModeV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/me/admin-mode', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MeAdminModeV2', method: 'get', path: '/api/v1/me/admin-mode', canonical: true },
    options.signal,
  );
}
export type GetApiV1MeAdminModeV2Response = Awaited<ReturnType<typeof getApiV1MeAdminModeV2>>;

export type GetApiV1MeAgendaRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1MeAgenda']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize' | 'collection'
>;
export function getApiV1MeAgenda(client: HommikClient, options: GetApiV1MeAgendaRequest) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/me/agenda', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MeAgenda', method: 'get', path: '/api/v1/me/agenda' },
    options.signal,
  );
}
export type GetApiV1MeAgendaResponse = Awaited<ReturnType<typeof getApiV1MeAgenda>>;

export type GetApiV1MeAgendaV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1MeAgenda']>>,
  'parseAs'
>;
export function getApiV1MeAgendaV2(client: HommikClient, options: GetApiV1MeAgendaV2Request) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/me/agenda', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MeAgendaV2', method: 'get', path: '/api/v1/me/agenda', canonical: true },
    options.signal,
  );
}
export type GetApiV1MeAgendaV2Response = Awaited<ReturnType<typeof getApiV1MeAgendaV2>>;

export type GetApiV1MeAgendaNextRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1MeAgendaNext']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1MeAgendaNext(
  client: HommikClient,
  options: GetApiV1MeAgendaNextRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/me/agenda/next', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MeAgendaNext', method: 'get', path: '/api/v1/me/agenda/next' },
    options.signal,
  );
}
export type GetApiV1MeAgendaNextResponse = Awaited<ReturnType<typeof getApiV1MeAgendaNext>>;

export type GetApiV1MeAgendaNextV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1MeAgendaNext']>>,
  'parseAs'
>;
export function getApiV1MeAgendaNextV2(
  client: HommikClient,
  options: GetApiV1MeAgendaNextV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/me/agenda/next', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1MeAgendaNextV2',
      method: 'get',
      path: '/api/v1/me/agenda/next',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1MeAgendaNextV2Response = Awaited<ReturnType<typeof getApiV1MeAgendaNextV2>>;

export type GetApiV1MeAlertRulesRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1MeAlertRules']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1MeAlertRules(
  client: HommikClient,
  options: GetApiV1MeAlertRulesRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/me/alert-rules', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MeAlertRules', method: 'get', path: '/api/v1/me/alert-rules' },
    options.signal,
  );
}
export type GetApiV1MeAlertRulesResponse = Awaited<ReturnType<typeof getApiV1MeAlertRules>>;

export type GetApiV1MeAlertRulesV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1MeAlertRules']>>,
  'parseAs'
>;
export function getApiV1MeAlertRulesV2(
  client: HommikClient,
  options: GetApiV1MeAlertRulesV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/me/alert-rules', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1MeAlertRulesV2',
      method: 'get',
      path: '/api/v1/me/alert-rules',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1MeAlertRulesV2Response = Awaited<ReturnType<typeof getApiV1MeAlertRulesV2>>;

export type GetApiV1MeAlertsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1MeAlerts']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1MeAlerts(client: HommikClient, options: GetApiV1MeAlertsRequest = {}) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/me/alerts', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MeAlerts', method: 'get', path: '/api/v1/me/alerts' },
    options.signal,
  );
}
export type GetApiV1MeAlertsResponse = Awaited<ReturnType<typeof getApiV1MeAlerts>>;

export type GetApiV1MeAlertsV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1MeAlerts']>>,
  'parseAs'
>;
export function getApiV1MeAlertsV2(client: HommikClient, options: GetApiV1MeAlertsV2Request = {}) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/me/alerts', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MeAlertsV2', method: 'get', path: '/api/v1/me/alerts', canonical: true },
    options.signal,
  );
}
export type GetApiV1MeAlertsV2Response = Awaited<ReturnType<typeof getApiV1MeAlertsV2>>;

export type GetApiV1MeAnalyticsSettingsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1MeAnalyticsSettings']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1MeAnalyticsSettings(
  client: HommikClient,
  options: GetApiV1MeAnalyticsSettingsRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/me/analytics-settings', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MeAnalyticsSettings', method: 'get', path: '/api/v1/me/analytics-settings' },
    options.signal,
  );
}
export type GetApiV1MeAnalyticsSettingsResponse = Awaited<
  ReturnType<typeof getApiV1MeAnalyticsSettings>
>;

export type GetApiV1MeAnalyticsSettingsV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1MeAnalyticsSettings']>>,
  'parseAs'
>;
export function getApiV1MeAnalyticsSettingsV2(
  client: HommikClient,
  options: GetApiV1MeAnalyticsSettingsV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/me/analytics-settings', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1MeAnalyticsSettingsV2',
      method: 'get',
      path: '/api/v1/me/analytics-settings',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1MeAnalyticsSettingsV2Response = Awaited<
  ReturnType<typeof getApiV1MeAnalyticsSettingsV2>
>;

export type GetApiV1MeAutomationsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1MeAutomations']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1MeAutomations(
  client: HommikClient,
  options: GetApiV1MeAutomationsRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/me/automations', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MeAutomations', method: 'get', path: '/api/v1/me/automations' },
    options.signal,
  );
}
export type GetApiV1MeAutomationsResponse = Awaited<ReturnType<typeof getApiV1MeAutomations>>;

export type GetApiV1MeAutomationsV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1MeAutomations']>>,
  'parseAs'
>;
export function getApiV1MeAutomationsV2(
  client: HommikClient,
  options: GetApiV1MeAutomationsV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/me/automations', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1MeAutomationsV2',
      method: 'get',
      path: '/api/v1/me/automations',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1MeAutomationsV2Response = Awaited<ReturnType<typeof getApiV1MeAutomationsV2>>;

export type GetApiV1MeAutomationsByIdRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1MeAutomationsById']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1MeAutomationsById(
  client: HommikClient,
  options: GetApiV1MeAutomationsByIdRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/me/automations/{id}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MeAutomationsById', method: 'get', path: '/api/v1/me/automations/{id}' },
    options.signal,
  );
}
export type GetApiV1MeAutomationsByIdResponse = Awaited<
  ReturnType<typeof getApiV1MeAutomationsById>
>;

export type GetApiV1MeAutomationsByIdV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1MeAutomationsById']>>,
  'parseAs'
>;
export function getApiV1MeAutomationsByIdV2(
  client: HommikClient,
  options: GetApiV1MeAutomationsByIdV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/me/automations/{id}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1MeAutomationsByIdV2',
      method: 'get',
      path: '/api/v1/me/automations/{id}',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1MeAutomationsByIdV2Response = Awaited<
  ReturnType<typeof getApiV1MeAutomationsByIdV2>
>;

export type GetApiV1MeAutomationsByIdActionsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1MeAutomationsByIdActions']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1MeAutomationsByIdActions(
  client: HommikClient,
  options: GetApiV1MeAutomationsByIdActionsRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/me/automations/{id}/actions', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1MeAutomationsByIdActions',
      method: 'get',
      path: '/api/v1/me/automations/{id}/actions',
    },
    options.signal,
  );
}
export type GetApiV1MeAutomationsByIdActionsResponse = Awaited<
  ReturnType<typeof getApiV1MeAutomationsByIdActions>
>;

export type GetApiV1MeAutomationsByIdActionsV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1MeAutomationsByIdActions']>>,
  'parseAs'
>;
export function getApiV1MeAutomationsByIdActionsV2(
  client: HommikClient,
  options: GetApiV1MeAutomationsByIdActionsV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/me/automations/{id}/actions', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1MeAutomationsByIdActionsV2',
      method: 'get',
      path: '/api/v1/me/automations/{id}/actions',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1MeAutomationsByIdActionsV2Response = Awaited<
  ReturnType<typeof getApiV1MeAutomationsByIdActionsV2>
>;

export type GetApiV1MeAutomationsByIdScheduleRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1MeAutomationsByIdSchedule']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1MeAutomationsByIdSchedule(
  client: HommikClient,
  options: GetApiV1MeAutomationsByIdScheduleRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/me/automations/{id}/schedule', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1MeAutomationsByIdSchedule',
      method: 'get',
      path: '/api/v1/me/automations/{id}/schedule',
    },
    options.signal,
  );
}
export type GetApiV1MeAutomationsByIdScheduleResponse = Awaited<
  ReturnType<typeof getApiV1MeAutomationsByIdSchedule>
>;

export type GetApiV1MeAutomationsByIdScheduleV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1MeAutomationsByIdSchedule']>>,
  'parseAs'
>;
export function getApiV1MeAutomationsByIdScheduleV2(
  client: HommikClient,
  options: GetApiV1MeAutomationsByIdScheduleV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/me/automations/{id}/schedule', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1MeAutomationsByIdScheduleV2',
      method: 'get',
      path: '/api/v1/me/automations/{id}/schedule',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1MeAutomationsByIdScheduleV2Response = Awaited<
  ReturnType<typeof getApiV1MeAutomationsByIdScheduleV2>
>;

export type GetApiV1MeAutomationsSavingsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1MeAutomationsSavings']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1MeAutomationsSavings(
  client: HommikClient,
  options: GetApiV1MeAutomationsSavingsRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/me/automations/savings', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MeAutomationsSavings', method: 'get', path: '/api/v1/me/automations/savings' },
    options.signal,
  );
}
export type GetApiV1MeAutomationsSavingsResponse = Awaited<
  ReturnType<typeof getApiV1MeAutomationsSavings>
>;

export type GetApiV1MeAutomationsSavingsV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1MeAutomationsSavings']>>,
  'parseAs'
>;
export function getApiV1MeAutomationsSavingsV2(
  client: HommikClient,
  options: GetApiV1MeAutomationsSavingsV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/me/automations/savings', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1MeAutomationsSavingsV2',
      method: 'get',
      path: '/api/v1/me/automations/savings',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1MeAutomationsSavingsV2Response = Awaited<
  ReturnType<typeof getApiV1MeAutomationsSavingsV2>
>;

export type GetApiV1MeCalendarsByIdRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1MeCalendarsById']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1MeCalendarsById(
  client: HommikClient,
  options: GetApiV1MeCalendarsByIdRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/me/calendars/{id}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MeCalendarsById', method: 'get', path: '/api/v1/me/calendars/{id}' },
    options.signal,
  );
}
export type GetApiV1MeCalendarsByIdResponse = Awaited<ReturnType<typeof getApiV1MeCalendarsById>>;

export type GetApiV1MeCalendarsByIdV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1MeCalendarsById']>>,
  'parseAs'
>;
export function getApiV1MeCalendarsByIdV2(
  client: HommikClient,
  options: GetApiV1MeCalendarsByIdV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/me/calendars/{id}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1MeCalendarsByIdV2',
      method: 'get',
      path: '/api/v1/me/calendars/{id}',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1MeCalendarsByIdV2Response = Awaited<
  ReturnType<typeof getApiV1MeCalendarsByIdV2>
>;

export type GetApiV1MeCalendarsConnectionsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1MeCalendarsConnections']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize' | 'collection'
>;
export function getApiV1MeCalendarsConnections(
  client: HommikClient,
  options: GetApiV1MeCalendarsConnectionsRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/me/calendars/connections', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1MeCalendarsConnections',
      method: 'get',
      path: '/api/v1/me/calendars/connections',
    },
    options.signal,
  );
}
export type GetApiV1MeCalendarsConnectionsResponse = Awaited<
  ReturnType<typeof getApiV1MeCalendarsConnections>
>;

export type GetApiV1MeCalendarsConnectionsV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1MeCalendarsConnections']>>,
  'parseAs'
>;
export function getApiV1MeCalendarsConnectionsV2(
  client: HommikClient,
  options: GetApiV1MeCalendarsConnectionsV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/me/calendars/connections', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1MeCalendarsConnectionsV2',
      method: 'get',
      path: '/api/v1/me/calendars/connections',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1MeCalendarsConnectionsV2Response = Awaited<
  ReturnType<typeof getApiV1MeCalendarsConnectionsV2>
>;

export type GetApiV1MeCalendarsOauthGoogleCallbackRequest = LegacyRequest<
  Omit<
    FetchOptions<WireOperation<operations['getApiV1MeCalendarsOauthGoogleCallback']>>,
    'parseAs'
  >,
  never
>;
export function getApiV1MeCalendarsOauthGoogleCallback(
  client: HommikClient,
  options: GetApiV1MeCalendarsOauthGoogleCallbackRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/me/calendars/oauth/google/callback', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'text',
        redirect: 'manual',
      }),
    {
      id: 'getApiV1MeCalendarsOauthGoogleCallback',
      method: 'get',
      path: '/api/v1/me/calendars/oauth/google/callback',
    },
    options.signal,
  );
}
export type GetApiV1MeCalendarsOauthGoogleCallbackResponse = Awaited<
  ReturnType<typeof getApiV1MeCalendarsOauthGoogleCallback>
>;

export type GetApiV1MeClockSettingsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1MeClockSettings']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1MeClockSettings(
  client: HommikClient,
  options: GetApiV1MeClockSettingsRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/me/clock-settings', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MeClockSettings', method: 'get', path: '/api/v1/me/clock-settings' },
    options.signal,
  );
}
export type GetApiV1MeClockSettingsResponse = Awaited<ReturnType<typeof getApiV1MeClockSettings>>;

export type GetApiV1MeClockSettingsV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1MeClockSettings']>>,
  'parseAs'
>;
export function getApiV1MeClockSettingsV2(
  client: HommikClient,
  options: GetApiV1MeClockSettingsV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/me/clock-settings', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1MeClockSettingsV2',
      method: 'get',
      path: '/api/v1/me/clock-settings',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1MeClockSettingsV2Response = Awaited<
  ReturnType<typeof getApiV1MeClockSettingsV2>
>;

export type GetApiV1MeDevicesRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1MeDevices']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1MeDevices(client: HommikClient, options: GetApiV1MeDevicesRequest = {}) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/me/devices', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MeDevices', method: 'get', path: '/api/v1/me/devices' },
    options.signal,
  );
}
export type GetApiV1MeDevicesResponse = Awaited<ReturnType<typeof getApiV1MeDevices>>;

export type GetApiV1MeDevicesV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1MeDevices']>>,
  'parseAs'
>;
export function getApiV1MeDevicesV2(
  client: HommikClient,
  options: GetApiV1MeDevicesV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/me/devices', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MeDevicesV2', method: 'get', path: '/api/v1/me/devices', canonical: true },
    options.signal,
  );
}
export type GetApiV1MeDevicesV2Response = Awaited<ReturnType<typeof getApiV1MeDevicesV2>>;

export type GetApiV1MeDevicesByIdRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1MeDevicesById']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1MeDevicesById(client: HommikClient, options: GetApiV1MeDevicesByIdRequest) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/me/devices/{id}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MeDevicesById', method: 'get', path: '/api/v1/me/devices/{id}' },
    options.signal,
  );
}
export type GetApiV1MeDevicesByIdResponse = Awaited<ReturnType<typeof getApiV1MeDevicesById>>;

export type GetApiV1MeDevicesByIdV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1MeDevicesById']>>,
  'parseAs'
>;
export function getApiV1MeDevicesByIdV2(
  client: HommikClient,
  options: GetApiV1MeDevicesByIdV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/me/devices/{id}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1MeDevicesByIdV2',
      method: 'get',
      path: '/api/v1/me/devices/{id}',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1MeDevicesByIdV2Response = Awaited<ReturnType<typeof getApiV1MeDevicesByIdV2>>;

export type GetApiV1MeDevicesByIdCommandsByActionIdRequest = LegacyRequest<
  Omit<
    FetchOptions<WireOperation<operations['getApiV1MeDevicesByIdCommandsByActionId']>>,
    'parseAs'
  >,
  'lang' | 'tz'
>;
export function getApiV1MeDevicesByIdCommandsByActionId(
  client: HommikClient,
  options: GetApiV1MeDevicesByIdCommandsByActionIdRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/me/devices/{id}/commands/{actionId}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1MeDevicesByIdCommandsByActionId',
      method: 'get',
      path: '/api/v1/me/devices/{id}/commands/{actionId}',
    },
    options.signal,
  );
}
export type GetApiV1MeDevicesByIdCommandsByActionIdResponse = Awaited<
  ReturnType<typeof getApiV1MeDevicesByIdCommandsByActionId>
>;

export type GetApiV1MeDevicesByIdCommandsByActionIdV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1MeDevicesByIdCommandsByActionId']>>,
  'parseAs'
>;
export function getApiV1MeDevicesByIdCommandsByActionIdV2(
  client: HommikClient,
  options: GetApiV1MeDevicesByIdCommandsByActionIdV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/me/devices/{id}/commands/{actionId}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1MeDevicesByIdCommandsByActionIdV2',
      method: 'get',
      path: '/api/v1/me/devices/{id}/commands/{actionId}',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1MeDevicesByIdCommandsByActionIdV2Response = Awaited<
  ReturnType<typeof getApiV1MeDevicesByIdCommandsByActionIdV2>
>;

export type GetApiV1MeDevicesByIdLogConsentsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1MeDevicesByIdLogConsents']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1MeDevicesByIdLogConsents(
  client: HommikClient,
  options: GetApiV1MeDevicesByIdLogConsentsRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/me/devices/{id}/log-consents', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1MeDevicesByIdLogConsents',
      method: 'get',
      path: '/api/v1/me/devices/{id}/log-consents',
    },
    options.signal,
  );
}
export type GetApiV1MeDevicesByIdLogConsentsResponse = Awaited<
  ReturnType<typeof getApiV1MeDevicesByIdLogConsents>
>;

export type GetApiV1MeDevicesByIdLogConsentsV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1MeDevicesByIdLogConsents']>>,
  'parseAs'
>;
export function getApiV1MeDevicesByIdLogConsentsV2(
  client: HommikClient,
  options: GetApiV1MeDevicesByIdLogConsentsV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/me/devices/{id}/log-consents', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1MeDevicesByIdLogConsentsV2',
      method: 'get',
      path: '/api/v1/me/devices/{id}/log-consents',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1MeDevicesByIdLogConsentsV2Response = Awaited<
  ReturnType<typeof getApiV1MeDevicesByIdLogConsentsV2>
>;

export type GetApiV1MediaByKeyWebpRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1MediaByKeyWebp']>>, 'parseAs'>,
  never
>;
export function getApiV1MediaByKeyWebp(
  client: HommikClient,
  options: GetApiV1MediaByKeyWebpRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/media/{key}.webp', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'arrayBuffer',
      }),
    { id: 'getApiV1MediaByKeyWebp', method: 'get', path: '/api/v1/media/{key}.webp' },
    options.signal,
  );
}
export type GetApiV1MediaByKeyWebpResponse = Awaited<ReturnType<typeof getApiV1MediaByKeyWebp>>;

export type GetApiV1MeDigestTodayRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1MeDigestToday']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1MeDigestToday(
  client: HommikClient,
  options: GetApiV1MeDigestTodayRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/me/digest/today', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MeDigestToday', method: 'get', path: '/api/v1/me/digest/today' },
    options.signal,
  );
}
export type GetApiV1MeDigestTodayResponse = Awaited<ReturnType<typeof getApiV1MeDigestToday>>;

export type GetApiV1MeDigestTodayV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1MeDigestToday']>>,
  'parseAs'
>;
export function getApiV1MeDigestTodayV2(
  client: HommikClient,
  options: GetApiV1MeDigestTodayV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/me/digest/today', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1MeDigestTodayV2',
      method: 'get',
      path: '/api/v1/me/digest/today',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1MeDigestTodayV2Response = Awaited<ReturnType<typeof getApiV1MeDigestTodayV2>>;

export type GetApiV1MeDigestTodayAudioRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1MeDigestTodayAudio']>>, 'parseAs'>,
  'contentLanguage' | 'tz',
  { lang?: 'et' }
>;
export function getApiV1MeDigestTodayAudio(
  client: HommikClient,
  options: GetApiV1MeDigestTodayAudioRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/me/digest/today/audio', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MeDigestTodayAudio', method: 'get', path: '/api/v1/me/digest/today/audio' },
    options.signal,
  );
}
export type GetApiV1MeDigestTodayAudioResponse = Awaited<
  ReturnType<typeof getApiV1MeDigestTodayAudio>
>;

export type GetApiV1MeDigestTodayAudioV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1MeDigestTodayAudio']>>,
  'parseAs'
>;
export function getApiV1MeDigestTodayAudioV2(
  client: HommikClient,
  options: GetApiV1MeDigestTodayAudioV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/me/digest/today/audio', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1MeDigestTodayAudioV2',
      method: 'get',
      path: '/api/v1/me/digest/today/audio',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1MeDigestTodayAudioV2Response = Awaited<
  ReturnType<typeof getApiV1MeDigestTodayAudioV2>
>;

export type GetApiV1MeEmailSettingsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1MeEmailSettings']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1MeEmailSettings(
  client: HommikClient,
  options: GetApiV1MeEmailSettingsRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/me/email-settings', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MeEmailSettings', method: 'get', path: '/api/v1/me/email-settings' },
    options.signal,
  );
}
export type GetApiV1MeEmailSettingsResponse = Awaited<ReturnType<typeof getApiV1MeEmailSettings>>;

export type GetApiV1MeEmailSettingsV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1MeEmailSettings']>>,
  'parseAs'
>;
export function getApiV1MeEmailSettingsV2(
  client: HommikClient,
  options: GetApiV1MeEmailSettingsV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/me/email-settings', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1MeEmailSettingsV2',
      method: 'get',
      path: '/api/v1/me/email-settings',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1MeEmailSettingsV2Response = Awaited<
  ReturnType<typeof getApiV1MeEmailSettingsV2>
>;

export type GetApiV1MeEnergySettingsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1MeEnergySettings']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1MeEnergySettings(
  client: HommikClient,
  options: GetApiV1MeEnergySettingsRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/me/energy-settings', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MeEnergySettings', method: 'get', path: '/api/v1/me/energy-settings' },
    options.signal,
  );
}
export type GetApiV1MeEnergySettingsResponse = Awaited<ReturnType<typeof getApiV1MeEnergySettings>>;

export type GetApiV1MeEnergySettingsV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1MeEnergySettings']>>,
  'parseAs'
>;
export function getApiV1MeEnergySettingsV2(
  client: HommikClient,
  options: GetApiV1MeEnergySettingsV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/me/energy-settings', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1MeEnergySettingsV2',
      method: 'get',
      path: '/api/v1/me/energy-settings',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1MeEnergySettingsV2Response = Awaited<
  ReturnType<typeof getApiV1MeEnergySettingsV2>
>;

export type GetApiV1MeExperimentsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1MeExperiments']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1MeExperiments(
  client: HommikClient,
  options: GetApiV1MeExperimentsRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/me/experiments', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MeExperiments', method: 'get', path: '/api/v1/me/experiments' },
    options.signal,
  );
}
export type GetApiV1MeExperimentsResponse = Awaited<ReturnType<typeof getApiV1MeExperiments>>;

export type GetApiV1MeExperimentsV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1MeExperiments']>>,
  'parseAs'
>;
export function getApiV1MeExperimentsV2(
  client: HommikClient,
  options: GetApiV1MeExperimentsV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/me/experiments', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1MeExperimentsV2',
      method: 'get',
      path: '/api/v1/me/experiments',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1MeExperimentsV2Response = Awaited<ReturnType<typeof getApiV1MeExperimentsV2>>;

export type GetApiV1MeExportRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1MeExport']>>, 'parseAs'>,
  never
>;
export function getApiV1MeExport(client: HommikClient, options: GetApiV1MeExportRequest = {}) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/me/export', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MeExport', method: 'get', path: '/api/v1/me/export' },
    options.signal,
  );
}
export type GetApiV1MeExportResponse = Awaited<ReturnType<typeof getApiV1MeExport>>;

export type GetApiV1MeFeatureFlagsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1MeFeatureFlags']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1MeFeatureFlags(
  client: HommikClient,
  options: GetApiV1MeFeatureFlagsRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/me/feature-flags', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MeFeatureFlags', method: 'get', path: '/api/v1/me/feature-flags' },
    options.signal,
  );
}
export type GetApiV1MeFeatureFlagsResponse = Awaited<ReturnType<typeof getApiV1MeFeatureFlags>>;

export type GetApiV1MeFeatureFlagsV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1MeFeatureFlags']>>,
  'parseAs'
>;
export function getApiV1MeFeatureFlagsV2(
  client: HommikClient,
  options: GetApiV1MeFeatureFlagsV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/me/feature-flags', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1MeFeatureFlagsV2',
      method: 'get',
      path: '/api/v1/me/feature-flags',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1MeFeatureFlagsV2Response = Awaited<ReturnType<typeof getApiV1MeFeatureFlagsV2>>;

export type GetApiV1MeFeedbackRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1MeFeedback']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1MeFeedback(client: HommikClient, options: GetApiV1MeFeedbackRequest) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/me/feedback', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MeFeedback', method: 'get', path: '/api/v1/me/feedback' },
    options.signal,
  );
}
export type GetApiV1MeFeedbackResponse = Awaited<ReturnType<typeof getApiV1MeFeedback>>;

export type GetApiV1MeFeedbackV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1MeFeedback']>>,
  'parseAs'
>;
export function getApiV1MeFeedbackV2(client: HommikClient, options: GetApiV1MeFeedbackV2Request) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/me/feedback', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MeFeedbackV2', method: 'get', path: '/api/v1/me/feedback', canonical: true },
    options.signal,
  );
}
export type GetApiV1MeFeedbackV2Response = Awaited<ReturnType<typeof getApiV1MeFeedbackV2>>;

export type GetApiV1MeForecastSettingsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1MeForecastSettings']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1MeForecastSettings(
  client: HommikClient,
  options: GetApiV1MeForecastSettingsRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/me/forecast-settings', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MeForecastSettings', method: 'get', path: '/api/v1/me/forecast-settings' },
    options.signal,
  );
}
export type GetApiV1MeForecastSettingsResponse = Awaited<
  ReturnType<typeof getApiV1MeForecastSettings>
>;

export type GetApiV1MeForecastSettingsV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1MeForecastSettings']>>,
  'parseAs'
>;
export function getApiV1MeForecastSettingsV2(
  client: HommikClient,
  options: GetApiV1MeForecastSettingsV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/me/forecast-settings', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1MeForecastSettingsV2',
      method: 'get',
      path: '/api/v1/me/forecast-settings',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1MeForecastSettingsV2Response = Awaited<
  ReturnType<typeof getApiV1MeForecastSettingsV2>
>;

export type GetApiV1MeHistoryRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1MeHistory']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1MeHistory(client: HommikClient, options: GetApiV1MeHistoryRequest = {}) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/me/history', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MeHistory', method: 'get', path: '/api/v1/me/history' },
    options.signal,
  );
}
export type GetApiV1MeHistoryResponse = Awaited<ReturnType<typeof getApiV1MeHistory>>;

export type GetApiV1MeHistoryV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1MeHistory']>>,
  'parseAs'
>;
export function getApiV1MeHistoryV2(
  client: HommikClient,
  options: GetApiV1MeHistoryV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/me/history', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MeHistoryV2', method: 'get', path: '/api/v1/me/history', canonical: true },
    options.signal,
  );
}
export type GetApiV1MeHistoryV2Response = Awaited<ReturnType<typeof getApiV1MeHistoryV2>>;

export type GetApiV1MeHouseholdsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1MeHouseholds']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1MeHouseholds(
  client: HommikClient,
  options: GetApiV1MeHouseholdsRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/me/households', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MeHouseholds', method: 'get', path: '/api/v1/me/households' },
    options.signal,
  );
}
export type GetApiV1MeHouseholdsResponse = Awaited<ReturnType<typeof getApiV1MeHouseholds>>;

export type GetApiV1MeHouseholdsV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1MeHouseholds']>>,
  'parseAs'
>;
export function getApiV1MeHouseholdsV2(
  client: HommikClient,
  options: GetApiV1MeHouseholdsV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/me/households', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MeHouseholdsV2', method: 'get', path: '/api/v1/me/households', canonical: true },
    options.signal,
  );
}
export type GetApiV1MeHouseholdsV2Response = Awaited<ReturnType<typeof getApiV1MeHouseholdsV2>>;

export type GetApiV1MeImagesRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1MeImages']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1MeImages(client: HommikClient, options: GetApiV1MeImagesRequest) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/me/images', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MeImages', method: 'get', path: '/api/v1/me/images' },
    options.signal,
  );
}
export type GetApiV1MeImagesResponse = Awaited<ReturnType<typeof getApiV1MeImages>>;

export type GetApiV1MeImagesV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1MeImages']>>,
  'parseAs'
>;
export function getApiV1MeImagesV2(client: HommikClient, options: GetApiV1MeImagesV2Request) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/me/images', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MeImagesV2', method: 'get', path: '/api/v1/me/images', canonical: true },
    options.signal,
  );
}
export type GetApiV1MeImagesV2Response = Awaited<ReturnType<typeof getApiV1MeImagesV2>>;

export type GetApiV1MeIntegrationsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1MeIntegrations']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1MeIntegrations(
  client: HommikClient,
  options: GetApiV1MeIntegrationsRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/me/integrations', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MeIntegrations', method: 'get', path: '/api/v1/me/integrations' },
    options.signal,
  );
}
export type GetApiV1MeIntegrationsResponse = Awaited<ReturnType<typeof getApiV1MeIntegrations>>;

export type GetApiV1MeIntegrationsV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1MeIntegrations']>>,
  'parseAs'
>;
export function getApiV1MeIntegrationsV2(
  client: HommikClient,
  options: GetApiV1MeIntegrationsV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/me/integrations', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1MeIntegrationsV2',
      method: 'get',
      path: '/api/v1/me/integrations',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1MeIntegrationsV2Response = Awaited<ReturnType<typeof getApiV1MeIntegrationsV2>>;

export type GetApiV1MeIntegrationsActionsByIdRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1MeIntegrationsActionsById']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1MeIntegrationsActionsById(
  client: HommikClient,
  options: GetApiV1MeIntegrationsActionsByIdRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/me/integrations/actions/{id}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1MeIntegrationsActionsById',
      method: 'get',
      path: '/api/v1/me/integrations/actions/{id}',
    },
    options.signal,
  );
}
export type GetApiV1MeIntegrationsActionsByIdResponse = Awaited<
  ReturnType<typeof getApiV1MeIntegrationsActionsById>
>;

export type GetApiV1MeIntegrationsActionsByIdV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1MeIntegrationsActionsById']>>,
  'parseAs'
>;
export function getApiV1MeIntegrationsActionsByIdV2(
  client: HommikClient,
  options: GetApiV1MeIntegrationsActionsByIdV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/me/integrations/actions/{id}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1MeIntegrationsActionsByIdV2',
      method: 'get',
      path: '/api/v1/me/integrations/actions/{id}',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1MeIntegrationsActionsByIdV2Response = Awaited<
  ReturnType<typeof getApiV1MeIntegrationsActionsByIdV2>
>;

export type GetApiV1MeIntegrationsHomeassistantRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1MeIntegrationsHomeassistant']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1MeIntegrationsHomeassistant(
  client: HommikClient,
  options: GetApiV1MeIntegrationsHomeassistantRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/me/integrations/homeassistant', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1MeIntegrationsHomeassistant',
      method: 'get',
      path: '/api/v1/me/integrations/homeassistant',
    },
    options.signal,
  );
}
export type GetApiV1MeIntegrationsHomeassistantResponse = Awaited<
  ReturnType<typeof getApiV1MeIntegrationsHomeassistant>
>;

export type GetApiV1MeIntegrationsHomeassistantV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1MeIntegrationsHomeassistant']>>,
  'parseAs'
>;
export function getApiV1MeIntegrationsHomeassistantV2(
  client: HommikClient,
  options: GetApiV1MeIntegrationsHomeassistantV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/me/integrations/homeassistant', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1MeIntegrationsHomeassistantV2',
      method: 'get',
      path: '/api/v1/me/integrations/homeassistant',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1MeIntegrationsHomeassistantV2Response = Awaited<
  ReturnType<typeof getApiV1MeIntegrationsHomeassistantV2>
>;

export type GetApiV1MeIntegrationsHomeassistantEntitiesRequest = LegacyRequest<
  Omit<
    FetchOptions<WireOperation<operations['getApiV1MeIntegrationsHomeassistantEntities']>>,
    'parseAs'
  >,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1MeIntegrationsHomeassistantEntities(
  client: HommikClient,
  options: GetApiV1MeIntegrationsHomeassistantEntitiesRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/me/integrations/homeassistant/entities', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1MeIntegrationsHomeassistantEntities',
      method: 'get',
      path: '/api/v1/me/integrations/homeassistant/entities',
    },
    options.signal,
  );
}
export type GetApiV1MeIntegrationsHomeassistantEntitiesResponse = Awaited<
  ReturnType<typeof getApiV1MeIntegrationsHomeassistantEntities>
>;

export type GetApiV1MeIntegrationsHomeassistantEntitiesV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1MeIntegrationsHomeassistantEntities']>>,
  'parseAs'
>;
export function getApiV1MeIntegrationsHomeassistantEntitiesV2(
  client: HommikClient,
  options: GetApiV1MeIntegrationsHomeassistantEntitiesV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/me/integrations/homeassistant/entities', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1MeIntegrationsHomeassistantEntitiesV2',
      method: 'get',
      path: '/api/v1/me/integrations/homeassistant/entities',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1MeIntegrationsHomeassistantEntitiesV2Response = Awaited<
  ReturnType<typeof getApiV1MeIntegrationsHomeassistantEntitiesV2>
>;

export type GetApiV1MeIntegrationsIndoorRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1MeIntegrationsIndoor']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1MeIntegrationsIndoor(
  client: HommikClient,
  options: GetApiV1MeIntegrationsIndoorRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/me/integrations/indoor', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MeIntegrationsIndoor', method: 'get', path: '/api/v1/me/integrations/indoor' },
    options.signal,
  );
}
export type GetApiV1MeIntegrationsIndoorResponse = Awaited<
  ReturnType<typeof getApiV1MeIntegrationsIndoor>
>;

export type GetApiV1MeIntegrationsIndoorV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1MeIntegrationsIndoor']>>,
  'parseAs'
>;
export function getApiV1MeIntegrationsIndoorV2(
  client: HommikClient,
  options: GetApiV1MeIntegrationsIndoorV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/me/integrations/indoor', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1MeIntegrationsIndoorV2',
      method: 'get',
      path: '/api/v1/me/integrations/indoor',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1MeIntegrationsIndoorV2Response = Awaited<
  ReturnType<typeof getApiV1MeIntegrationsIndoorV2>
>;

export type GetApiV1MeIntegrationsShellyRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1MeIntegrationsShelly']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1MeIntegrationsShelly(
  client: HommikClient,
  options: GetApiV1MeIntegrationsShellyRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/me/integrations/shelly', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MeIntegrationsShelly', method: 'get', path: '/api/v1/me/integrations/shelly' },
    options.signal,
  );
}
export type GetApiV1MeIntegrationsShellyResponse = Awaited<
  ReturnType<typeof getApiV1MeIntegrationsShelly>
>;

export type GetApiV1MeIntegrationsShellyV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1MeIntegrationsShelly']>>,
  'parseAs'
>;
export function getApiV1MeIntegrationsShellyV2(
  client: HommikClient,
  options: GetApiV1MeIntegrationsShellyV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/me/integrations/shelly', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1MeIntegrationsShellyV2',
      method: 'get',
      path: '/api/v1/me/integrations/shelly',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1MeIntegrationsShellyV2Response = Awaited<
  ReturnType<typeof getApiV1MeIntegrationsShellyV2>
>;

export type GetApiV1MeIntegrationsShellyByIdRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1MeIntegrationsShellyById']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1MeIntegrationsShellyById(
  client: HommikClient,
  options: GetApiV1MeIntegrationsShellyByIdRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/me/integrations/shelly/{id}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1MeIntegrationsShellyById',
      method: 'get',
      path: '/api/v1/me/integrations/shelly/{id}',
    },
    options.signal,
  );
}
export type GetApiV1MeIntegrationsShellyByIdResponse = Awaited<
  ReturnType<typeof getApiV1MeIntegrationsShellyById>
>;

export type GetApiV1MeIntegrationsShellyByIdV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1MeIntegrationsShellyById']>>,
  'parseAs'
>;
export function getApiV1MeIntegrationsShellyByIdV2(
  client: HommikClient,
  options: GetApiV1MeIntegrationsShellyByIdV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/me/integrations/shelly/{id}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1MeIntegrationsShellyByIdV2',
      method: 'get',
      path: '/api/v1/me/integrations/shelly/{id}',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1MeIntegrationsShellyByIdV2Response = Awaited<
  ReturnType<typeof getApiV1MeIntegrationsShellyByIdV2>
>;

export type GetApiV1MeLoanRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1MeLoan']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1MeLoan(client: HommikClient, options: GetApiV1MeLoanRequest = {}) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/me/loan', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MeLoan', method: 'get', path: '/api/v1/me/loan' },
    options.signal,
  );
}
export type GetApiV1MeLoanResponse = Awaited<ReturnType<typeof getApiV1MeLoan>>;

export type GetApiV1MeLoanV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1MeLoan']>>,
  'parseAs'
>;
export function getApiV1MeLoanV2(client: HommikClient, options: GetApiV1MeLoanV2Request = {}) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/me/loan', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MeLoanV2', method: 'get', path: '/api/v1/me/loan', canonical: true },
    options.signal,
  );
}
export type GetApiV1MeLoanV2Response = Awaited<ReturnType<typeof getApiV1MeLoanV2>>;

export type GetApiV1MeNewsFiltersRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1MeNewsFilters']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1MeNewsFilters(
  client: HommikClient,
  options: GetApiV1MeNewsFiltersRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/me/news-filters', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MeNewsFilters', method: 'get', path: '/api/v1/me/news-filters' },
    options.signal,
  );
}
export type GetApiV1MeNewsFiltersResponse = Awaited<ReturnType<typeof getApiV1MeNewsFilters>>;

export type GetApiV1MeNewsFiltersV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1MeNewsFilters']>>,
  'parseAs'
>;
export function getApiV1MeNewsFiltersV2(
  client: HommikClient,
  options: GetApiV1MeNewsFiltersV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/me/news-filters', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1MeNewsFiltersV2',
      method: 'get',
      path: '/api/v1/me/news-filters',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1MeNewsFiltersV2Response = Awaited<ReturnType<typeof getApiV1MeNewsFiltersV2>>;

export type GetApiV1MeNotificationsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1MeNotifications']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1MeNotifications(
  client: HommikClient,
  options: GetApiV1MeNotificationsRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/me/notifications', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MeNotifications', method: 'get', path: '/api/v1/me/notifications' },
    options.signal,
  );
}
export type GetApiV1MeNotificationsResponse = Awaited<ReturnType<typeof getApiV1MeNotifications>>;

export type GetApiV1MeNotificationsV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1MeNotifications']>>,
  'parseAs'
>;
export function getApiV1MeNotificationsV2(
  client: HommikClient,
  options: GetApiV1MeNotificationsV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/me/notifications', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1MeNotificationsV2',
      method: 'get',
      path: '/api/v1/me/notifications',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1MeNotificationsV2Response = Awaited<
  ReturnType<typeof getApiV1MeNotificationsV2>
>;

export type GetApiV1MeParcelsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1MeParcels']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1MeParcels(client: HommikClient, options: GetApiV1MeParcelsRequest = {}) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/me/parcels', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MeParcels', method: 'get', path: '/api/v1/me/parcels' },
    options.signal,
  );
}
export type GetApiV1MeParcelsResponse = Awaited<ReturnType<typeof getApiV1MeParcels>>;

export type GetApiV1MeParcelsV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1MeParcels']>>,
  'parseAs'
>;
export function getApiV1MeParcelsV2(
  client: HommikClient,
  options: GetApiV1MeParcelsV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/me/parcels', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MeParcelsV2', method: 'get', path: '/api/v1/me/parcels', canonical: true },
    options.signal,
  );
}
export type GetApiV1MeParcelsV2Response = Awaited<ReturnType<typeof getApiV1MeParcelsV2>>;

export type GetApiV1MePortfolioRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1MePortfolio']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1MePortfolio(
  client: HommikClient,
  options: GetApiV1MePortfolioRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/me/portfolio', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MePortfolio', method: 'get', path: '/api/v1/me/portfolio' },
    options.signal,
  );
}
export type GetApiV1MePortfolioResponse = Awaited<ReturnType<typeof getApiV1MePortfolio>>;

export type GetApiV1MePortfolioV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1MePortfolio']>>,
  'parseAs'
>;
export function getApiV1MePortfolioV2(
  client: HommikClient,
  options: GetApiV1MePortfolioV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/me/portfolio', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MePortfolioV2', method: 'get', path: '/api/v1/me/portfolio', canonical: true },
    options.signal,
  );
}
export type GetApiV1MePortfolioV2Response = Awaited<ReturnType<typeof getApiV1MePortfolioV2>>;

export type GetApiV1MePreferencesRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1MePreferences']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1MePreferences(
  client: HommikClient,
  options: GetApiV1MePreferencesRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/me/preferences', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MePreferences', method: 'get', path: '/api/v1/me/preferences' },
    options.signal,
  );
}
export type GetApiV1MePreferencesResponse = Awaited<ReturnType<typeof getApiV1MePreferences>>;

export type GetApiV1MePreferencesV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1MePreferences']>>,
  'parseAs'
>;
export function getApiV1MePreferencesV2(
  client: HommikClient,
  options: GetApiV1MePreferencesV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/me/preferences', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1MePreferencesV2',
      method: 'get',
      path: '/api/v1/me/preferences',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1MePreferencesV2Response = Awaited<ReturnType<typeof getApiV1MePreferencesV2>>;

export type GetApiV1MePushSettingsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1MePushSettings']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1MePushSettings(
  client: HommikClient,
  options: GetApiV1MePushSettingsRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/me/push-settings', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MePushSettings', method: 'get', path: '/api/v1/me/push-settings' },
    options.signal,
  );
}
export type GetApiV1MePushSettingsResponse = Awaited<ReturnType<typeof getApiV1MePushSettings>>;

export type GetApiV1MePushSettingsV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1MePushSettings']>>,
  'parseAs'
>;
export function getApiV1MePushSettingsV2(
  client: HommikClient,
  options: GetApiV1MePushSettingsV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/me/push-settings', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1MePushSettingsV2',
      method: 'get',
      path: '/api/v1/me/push-settings',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1MePushSettingsV2Response = Awaited<ReturnType<typeof getApiV1MePushSettingsV2>>;

export type GetApiV1MePushSubscriptionsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1MePushSubscriptions']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1MePushSubscriptions(
  client: HommikClient,
  options: GetApiV1MePushSubscriptionsRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/me/push-subscriptions', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MePushSubscriptions', method: 'get', path: '/api/v1/me/push-subscriptions' },
    options.signal,
  );
}
export type GetApiV1MePushSubscriptionsResponse = Awaited<
  ReturnType<typeof getApiV1MePushSubscriptions>
>;

export type GetApiV1MePushSubscriptionsV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1MePushSubscriptions']>>,
  'parseAs'
>;
export function getApiV1MePushSubscriptionsV2(
  client: HommikClient,
  options: GetApiV1MePushSubscriptionsV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/me/push-subscriptions', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1MePushSubscriptionsV2',
      method: 'get',
      path: '/api/v1/me/push-subscriptions',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1MePushSubscriptionsV2Response = Awaited<
  ReturnType<typeof getApiV1MePushSubscriptionsV2>
>;

export type GetApiV1MeRecommendationsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1MeRecommendations']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1MeRecommendations(
  client: HommikClient,
  options: GetApiV1MeRecommendationsRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/me/recommendations', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MeRecommendations', method: 'get', path: '/api/v1/me/recommendations' },
    options.signal,
  );
}
export type GetApiV1MeRecommendationsResponse = Awaited<
  ReturnType<typeof getApiV1MeRecommendations>
>;

export type GetApiV1MeRecommendationsV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1MeRecommendations']>>,
  'parseAs'
>;
export function getApiV1MeRecommendationsV2(
  client: HommikClient,
  options: GetApiV1MeRecommendationsV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/me/recommendations', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1MeRecommendationsV2',
      method: 'get',
      path: '/api/v1/me/recommendations',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1MeRecommendationsV2Response = Awaited<
  ReturnType<typeof getApiV1MeRecommendationsV2>
>;

export type GetApiV1MeSavedRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1MeSaved']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1MeSaved(client: HommikClient, options: GetApiV1MeSavedRequest = {}) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/me/saved', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MeSaved', method: 'get', path: '/api/v1/me/saved' },
    options.signal,
  );
}
export type GetApiV1MeSavedResponse = Awaited<ReturnType<typeof getApiV1MeSaved>>;

export type GetApiV1MeSavedV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1MeSaved']>>,
  'parseAs'
>;
export function getApiV1MeSavedV2(client: HommikClient, options: GetApiV1MeSavedV2Request = {}) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/me/saved', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MeSavedV2', method: 'get', path: '/api/v1/me/saved', canonical: true },
    options.signal,
  );
}
export type GetApiV1MeSavedV2Response = Awaited<ReturnType<typeof getApiV1MeSavedV2>>;

export type GetApiV1MeSetupNextRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1MeSetupNext']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1MeSetupNext(
  client: HommikClient,
  options: GetApiV1MeSetupNextRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/me/setup/next', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MeSetupNext', method: 'get', path: '/api/v1/me/setup/next' },
    options.signal,
  );
}
export type GetApiV1MeSetupNextResponse = Awaited<ReturnType<typeof getApiV1MeSetupNext>>;

export type GetApiV1MeSetupNextV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1MeSetupNext']>>,
  'parseAs'
>;
export function getApiV1MeSetupNextV2(
  client: HommikClient,
  options: GetApiV1MeSetupNextV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/me/setup/next', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MeSetupNextV2', method: 'get', path: '/api/v1/me/setup/next', canonical: true },
    options.signal,
  );
}
export type GetApiV1MeSetupNextV2Response = Awaited<ReturnType<typeof getApiV1MeSetupNextV2>>;

export type GetApiV1MeStopsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1MeStops']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1MeStops(client: HommikClient, options: GetApiV1MeStopsRequest = {}) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/me/stops', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MeStops', method: 'get', path: '/api/v1/me/stops' },
    options.signal,
  );
}
export type GetApiV1MeStopsResponse = Awaited<ReturnType<typeof getApiV1MeStops>>;

export type GetApiV1MeStopsV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1MeStops']>>,
  'parseAs'
>;
export function getApiV1MeStopsV2(client: HommikClient, options: GetApiV1MeStopsV2Request = {}) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/me/stops', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MeStopsV2', method: 'get', path: '/api/v1/me/stops', canonical: true },
    options.signal,
  );
}
export type GetApiV1MeStopsV2Response = Awaited<ReturnType<typeof getApiV1MeStopsV2>>;

export type GetApiV1MeTransportFavouritesRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1MeTransportFavourites']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1MeTransportFavourites(
  client: HommikClient,
  options: GetApiV1MeTransportFavouritesRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/me/transport/favourites', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1MeTransportFavourites', method: 'get', path: '/api/v1/me/transport/favourites' },
    options.signal,
  );
}
export type GetApiV1MeTransportFavouritesResponse = Awaited<
  ReturnType<typeof getApiV1MeTransportFavourites>
>;

export type GetApiV1MeTransportFavouritesV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1MeTransportFavourites']>>,
  'parseAs'
>;
export function getApiV1MeTransportFavouritesV2(
  client: HommikClient,
  options: GetApiV1MeTransportFavouritesV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/me/transport/favourites', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1MeTransportFavouritesV2',
      method: 'get',
      path: '/api/v1/me/transport/favourites',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1MeTransportFavouritesV2Response = Awaited<
  ReturnType<typeof getApiV1MeTransportFavouritesV2>
>;

export type GetApiV1NamedayRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1Nameday']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1Nameday(client: HommikClient, options: GetApiV1NamedayRequest = {}) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/nameday', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1Nameday', method: 'get', path: '/api/v1/nameday' },
    options.signal,
  );
}
export type GetApiV1NamedayResponse = Awaited<ReturnType<typeof getApiV1Nameday>>;

export type GetApiV1NamedayV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1Nameday']>>,
  'parseAs'
>;
export function getApiV1NamedayV2(client: HommikClient, options: GetApiV1NamedayV2Request = {}) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/nameday', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1NamedayV2', method: 'get', path: '/api/v1/nameday', canonical: true },
    options.signal,
  );
}
export type GetApiV1NamedayV2Response = Awaited<ReturnType<typeof getApiV1NamedayV2>>;

export type GetApiV1NarrationAudioByIdRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1NarrationAudioById']>>, 'parseAs'>,
  never
>;
export function getApiV1NarrationAudioById(
  client: HommikClient,
  options: GetApiV1NarrationAudioByIdRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/narration/audio/{id}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'arrayBuffer',
      }),
    { id: 'getApiV1NarrationAudioById', method: 'get', path: '/api/v1/narration/audio/{id}' },
    options.signal,
  );
}
export type GetApiV1NarrationAudioByIdResponse = Awaited<
  ReturnType<typeof getApiV1NarrationAudioById>
>;

export type GetApiV1NewsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1News']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1News(client: HommikClient, options: GetApiV1NewsRequest = {}) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/news', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1News', method: 'get', path: '/api/v1/news' },
    options.signal,
  );
}
export type GetApiV1NewsResponse = Awaited<ReturnType<typeof getApiV1News>>;

export type GetApiV1NewsV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1News']>>,
  'parseAs'
>;
export function getApiV1NewsV2(client: HommikClient, options: GetApiV1NewsV2Request = {}) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/news', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1NewsV2', method: 'get', path: '/api/v1/news', canonical: true },
    options.signal,
  );
}
export type GetApiV1NewsV2Response = Awaited<ReturnType<typeof getApiV1NewsV2>>;

export type GetApiV1NewsByIdTranslationRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1NewsByIdTranslation']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1NewsByIdTranslation(
  client: HommikClient,
  options: GetApiV1NewsByIdTranslationRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/news/{id}/translation', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1NewsByIdTranslation', method: 'get', path: '/api/v1/news/{id}/translation' },
    options.signal,
  );
}
export type GetApiV1NewsByIdTranslationResponse = Awaited<
  ReturnType<typeof getApiV1NewsByIdTranslation>
>;

export type GetApiV1NewsByIdTranslationV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1NewsByIdTranslation']>>,
  'parseAs'
>;
export function getApiV1NewsByIdTranslationV2(
  client: HommikClient,
  options: GetApiV1NewsByIdTranslationV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/news/{id}/translation', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1NewsByIdTranslationV2',
      method: 'get',
      path: '/api/v1/news/{id}/translation',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1NewsByIdTranslationV2Response = Awaited<
  ReturnType<typeof getApiV1NewsByIdTranslationV2>
>;

export type GetApiV1NewsSourcesRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1NewsSources']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1NewsSources(
  client: HommikClient,
  options: GetApiV1NewsSourcesRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/news/sources', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1NewsSources', method: 'get', path: '/api/v1/news/sources' },
    options.signal,
  );
}
export type GetApiV1NewsSourcesResponse = Awaited<ReturnType<typeof getApiV1NewsSources>>;

export type GetApiV1NewsSourcesV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1NewsSources']>>,
  'parseAs'
>;
export function getApiV1NewsSourcesV2(
  client: HommikClient,
  options: GetApiV1NewsSourcesV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/news/sources', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1NewsSourcesV2', method: 'get', path: '/api/v1/news/sources', canonical: true },
    options.signal,
  );
}
export type GetApiV1NewsSourcesV2Response = Awaited<ReturnType<typeof getApiV1NewsSourcesV2>>;

export type GetApiV1NewsStoriesRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1NewsStories']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1NewsStories(
  client: HommikClient,
  options: GetApiV1NewsStoriesRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/news/stories', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1NewsStories', method: 'get', path: '/api/v1/news/stories' },
    options.signal,
  );
}
export type GetApiV1NewsStoriesResponse = Awaited<ReturnType<typeof getApiV1NewsStories>>;

export type GetApiV1NewsStoriesV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1NewsStories']>>,
  'parseAs'
>;
export function getApiV1NewsStoriesV2(
  client: HommikClient,
  options: GetApiV1NewsStoriesV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/news/stories', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1NewsStoriesV2', method: 'get', path: '/api/v1/news/stories', canonical: true },
    options.signal,
  );
}
export type GetApiV1NewsStoriesV2Response = Awaited<ReturnType<typeof getApiV1NewsStoriesV2>>;

export type GetApiV1NewsStoriesByIdCoverageRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1NewsStoriesByIdCoverage']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize' | 'collection'
>;
export function getApiV1NewsStoriesByIdCoverage(
  client: HommikClient,
  options: GetApiV1NewsStoriesByIdCoverageRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/news/stories/{id}/coverage', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1NewsStoriesByIdCoverage',
      method: 'get',
      path: '/api/v1/news/stories/{id}/coverage',
    },
    options.signal,
  );
}
export type GetApiV1NewsStoriesByIdCoverageResponse = Awaited<
  ReturnType<typeof getApiV1NewsStoriesByIdCoverage>
>;

export type GetApiV1NewsStoriesByIdCoverageV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1NewsStoriesByIdCoverage']>>,
  'parseAs'
>;
export function getApiV1NewsStoriesByIdCoverageV2(
  client: HommikClient,
  options: GetApiV1NewsStoriesByIdCoverageV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/news/stories/{id}/coverage', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1NewsStoriesByIdCoverageV2',
      method: 'get',
      path: '/api/v1/news/stories/{id}/coverage',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1NewsStoriesByIdCoverageV2Response = Awaited<
  ReturnType<typeof getApiV1NewsStoriesByIdCoverageV2>
>;

export type GetApiV1NewsStoriesByIdSummaryRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1NewsStoriesByIdSummary']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1NewsStoriesByIdSummary(
  client: HommikClient,
  options: GetApiV1NewsStoriesByIdSummaryRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/news/stories/{id}/summary', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1NewsStoriesByIdSummary',
      method: 'get',
      path: '/api/v1/news/stories/{id}/summary',
    },
    options.signal,
  );
}
export type GetApiV1NewsStoriesByIdSummaryResponse = Awaited<
  ReturnType<typeof getApiV1NewsStoriesByIdSummary>
>;

export type GetApiV1NewsStoriesByIdSummaryV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1NewsStoriesByIdSummary']>>,
  'parseAs'
>;
export function getApiV1NewsStoriesByIdSummaryV2(
  client: HommikClient,
  options: GetApiV1NewsStoriesByIdSummaryV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/news/stories/{id}/summary', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1NewsStoriesByIdSummaryV2',
      method: 'get',
      path: '/api/v1/news/stories/{id}/summary',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1NewsStoriesByIdSummaryV2Response = Awaited<
  ReturnType<typeof getApiV1NewsStoriesByIdSummaryV2>
>;

export type GetApiV1NewsTrendingRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1NewsTrending']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1NewsTrending(
  client: HommikClient,
  options: GetApiV1NewsTrendingRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/news/trending', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1NewsTrending', method: 'get', path: '/api/v1/news/trending' },
    options.signal,
  );
}
export type GetApiV1NewsTrendingResponse = Awaited<ReturnType<typeof getApiV1NewsTrending>>;

export type GetApiV1NewsTrendingV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1NewsTrending']>>,
  'parseAs'
>;
export function getApiV1NewsTrendingV2(
  client: HommikClient,
  options: GetApiV1NewsTrendingV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/news/trending', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1NewsTrendingV2', method: 'get', path: '/api/v1/news/trending', canonical: true },
    options.signal,
  );
}
export type GetApiV1NewsTrendingV2Response = Awaited<ReturnType<typeof getApiV1NewsTrendingV2>>;

export type GetApiV1OnboardingRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1Onboarding']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1Onboarding(client: HommikClient, options: GetApiV1OnboardingRequest = {}) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/onboarding', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1Onboarding', method: 'get', path: '/api/v1/onboarding' },
    options.signal,
  );
}
export type GetApiV1OnboardingResponse = Awaited<ReturnType<typeof getApiV1Onboarding>>;

export type GetApiV1OnboardingV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1Onboarding']>>,
  'parseAs'
>;
export function getApiV1OnboardingV2(
  client: HommikClient,
  options: GetApiV1OnboardingV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/onboarding', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1OnboardingV2', method: 'get', path: '/api/v1/onboarding', canonical: true },
    options.signal,
  );
}
export type GetApiV1OnboardingV2Response = Awaited<ReturnType<typeof getApiV1OnboardingV2>>;

export type GetApiV1OnboardingDraftsByIdGeoReverseRequest = LegacyRequest<
  Omit<
    FetchOptions<WireOperation<operations['getApiV1OnboardingDraftsByIdGeoReverse']>>,
    'parseAs'
  >,
  'lang' | 'tz'
>;
export function getApiV1OnboardingDraftsByIdGeoReverse(
  client: HommikClient,
  options: GetApiV1OnboardingDraftsByIdGeoReverseRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/onboarding/drafts/{id}/geo/reverse', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1OnboardingDraftsByIdGeoReverse',
      method: 'get',
      path: '/api/v1/onboarding/drafts/{id}/geo/reverse',
    },
    options.signal,
  );
}
export type GetApiV1OnboardingDraftsByIdGeoReverseResponse = Awaited<
  ReturnType<typeof getApiV1OnboardingDraftsByIdGeoReverse>
>;

export type GetApiV1OnboardingDraftsByIdGeoReverseV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1OnboardingDraftsByIdGeoReverse']>>,
  'parseAs'
>;
export function getApiV1OnboardingDraftsByIdGeoReverseV2(
  client: HommikClient,
  options: GetApiV1OnboardingDraftsByIdGeoReverseV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/onboarding/drafts/{id}/geo/reverse', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1OnboardingDraftsByIdGeoReverseV2',
      method: 'get',
      path: '/api/v1/onboarding/drafts/{id}/geo/reverse',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1OnboardingDraftsByIdGeoReverseV2Response = Awaited<
  ReturnType<typeof getApiV1OnboardingDraftsByIdGeoReverseV2>
>;

export type GetApiV1OnboardingDraftsByIdGeoSearchRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1OnboardingDraftsByIdGeoSearch']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1OnboardingDraftsByIdGeoSearch(
  client: HommikClient,
  options: GetApiV1OnboardingDraftsByIdGeoSearchRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/onboarding/drafts/{id}/geo/search', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1OnboardingDraftsByIdGeoSearch',
      method: 'get',
      path: '/api/v1/onboarding/drafts/{id}/geo/search',
    },
    options.signal,
  );
}
export type GetApiV1OnboardingDraftsByIdGeoSearchResponse = Awaited<
  ReturnType<typeof getApiV1OnboardingDraftsByIdGeoSearch>
>;

export type GetApiV1OnboardingDraftsByIdGeoSearchV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1OnboardingDraftsByIdGeoSearch']>>,
  'parseAs'
>;
export function getApiV1OnboardingDraftsByIdGeoSearchV2(
  client: HommikClient,
  options: GetApiV1OnboardingDraftsByIdGeoSearchV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/onboarding/drafts/{id}/geo/search', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1OnboardingDraftsByIdGeoSearchV2',
      method: 'get',
      path: '/api/v1/onboarding/drafts/{id}/geo/search',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1OnboardingDraftsByIdGeoSearchV2Response = Awaited<
  ReturnType<typeof getApiV1OnboardingDraftsByIdGeoSearchV2>
>;

export type GetApiV1OnboardingDraftsByIdPreviewRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1OnboardingDraftsByIdPreview']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1OnboardingDraftsByIdPreview(
  client: HommikClient,
  options: GetApiV1OnboardingDraftsByIdPreviewRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/onboarding/drafts/{id}/preview', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1OnboardingDraftsByIdPreview',
      method: 'get',
      path: '/api/v1/onboarding/drafts/{id}/preview',
    },
    options.signal,
  );
}
export type GetApiV1OnboardingDraftsByIdPreviewResponse = Awaited<
  ReturnType<typeof getApiV1OnboardingDraftsByIdPreview>
>;

export type GetApiV1OnboardingDraftsByIdPreviewV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1OnboardingDraftsByIdPreview']>>,
  'parseAs'
>;
export function getApiV1OnboardingDraftsByIdPreviewV2(
  client: HommikClient,
  options: GetApiV1OnboardingDraftsByIdPreviewV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/onboarding/drafts/{id}/preview', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1OnboardingDraftsByIdPreviewV2',
      method: 'get',
      path: '/api/v1/onboarding/drafts/{id}/preview',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1OnboardingDraftsByIdPreviewV2Response = Awaited<
  ReturnType<typeof getApiV1OnboardingDraftsByIdPreviewV2>
>;

export type GetApiV1OnboardingDraftsByIdTransportFavouritesRequest = LegacyRequest<
  Omit<
    FetchOptions<WireOperation<operations['getApiV1OnboardingDraftsByIdTransportFavourites']>>,
    'parseAs'
  >,
  'lang' | 'tz'
>;
export function getApiV1OnboardingDraftsByIdTransportFavourites(
  client: HommikClient,
  options: GetApiV1OnboardingDraftsByIdTransportFavouritesRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/onboarding/drafts/{id}/transport/favourites', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1OnboardingDraftsByIdTransportFavourites',
      method: 'get',
      path: '/api/v1/onboarding/drafts/{id}/transport/favourites',
    },
    options.signal,
  );
}
export type GetApiV1OnboardingDraftsByIdTransportFavouritesResponse = Awaited<
  ReturnType<typeof getApiV1OnboardingDraftsByIdTransportFavourites>
>;

export type GetApiV1OnboardingDraftsByIdTransportFavouritesV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1OnboardingDraftsByIdTransportFavourites']>>,
  'parseAs'
>;
export function getApiV1OnboardingDraftsByIdTransportFavouritesV2(
  client: HommikClient,
  options: GetApiV1OnboardingDraftsByIdTransportFavouritesV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/onboarding/drafts/{id}/transport/favourites', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1OnboardingDraftsByIdTransportFavouritesV2',
      method: 'get',
      path: '/api/v1/onboarding/drafts/{id}/transport/favourites',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1OnboardingDraftsByIdTransportFavouritesV2Response = Awaited<
  ReturnType<typeof getApiV1OnboardingDraftsByIdTransportFavouritesV2>
>;

export type GetApiV1OnboardingQuestionsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1OnboardingQuestions']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1OnboardingQuestions(
  client: HommikClient,
  options: GetApiV1OnboardingQuestionsRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/onboarding/questions', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1OnboardingQuestions', method: 'get', path: '/api/v1/onboarding/questions' },
    options.signal,
  );
}
export type GetApiV1OnboardingQuestionsResponse = Awaited<
  ReturnType<typeof getApiV1OnboardingQuestions>
>;

export type GetApiV1OnboardingQuestionsV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1OnboardingQuestions']>>,
  'parseAs'
>;
export function getApiV1OnboardingQuestionsV2(
  client: HommikClient,
  options: GetApiV1OnboardingQuestionsV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/onboarding/questions', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1OnboardingQuestionsV2',
      method: 'get',
      path: '/api/v1/onboarding/questions',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1OnboardingQuestionsV2Response = Awaited<
  ReturnType<typeof getApiV1OnboardingQuestionsV2>
>;

export type GetApiV1ParcelsCarriersRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1ParcelsCarriers']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1ParcelsCarriers(
  client: HommikClient,
  options: GetApiV1ParcelsCarriersRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/parcels/carriers', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1ParcelsCarriers', method: 'get', path: '/api/v1/parcels/carriers' },
    options.signal,
  );
}
export type GetApiV1ParcelsCarriersResponse = Awaited<ReturnType<typeof getApiV1ParcelsCarriers>>;

export type GetApiV1ParcelsCarriersV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1ParcelsCarriers']>>,
  'parseAs'
>;
export function getApiV1ParcelsCarriersV2(
  client: HommikClient,
  options: GetApiV1ParcelsCarriersV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/parcels/carriers', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1ParcelsCarriersV2',
      method: 'get',
      path: '/api/v1/parcels/carriers',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1ParcelsCarriersV2Response = Awaited<
  ReturnType<typeof getApiV1ParcelsCarriersV2>
>;

export type GetApiV1PresetsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1Presets']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1Presets(client: HommikClient, options: GetApiV1PresetsRequest = {}) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/presets', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1Presets', method: 'get', path: '/api/v1/presets' },
    options.signal,
  );
}
export type GetApiV1PresetsResponse = Awaited<ReturnType<typeof getApiV1Presets>>;

export type GetApiV1PresetsV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1Presets']>>,
  'parseAs'
>;
export function getApiV1PresetsV2(client: HommikClient, options: GetApiV1PresetsV2Request = {}) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/presets', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1PresetsV2', method: 'get', path: '/api/v1/presets', canonical: true },
    options.signal,
  );
}
export type GetApiV1PresetsV2Response = Awaited<ReturnType<typeof getApiV1PresetsV2>>;

export type GetApiV1PublicIntroRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1PublicIntro']>>, 'parseAs'>,
  'contentLanguage' | 'tz',
  { lang?: 'et' | 'en' }
>;
export function getApiV1PublicIntro(
  client: HommikClient,
  options: GetApiV1PublicIntroRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/public/intro', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1PublicIntro', method: 'get', path: '/api/v1/public/intro' },
    options.signal,
  );
}
export type GetApiV1PublicIntroResponse = Awaited<ReturnType<typeof getApiV1PublicIntro>>;

export type GetApiV1PublicIntroV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1PublicIntro']>>,
  'parseAs'
>;
export function getApiV1PublicIntroV2(
  client: HommikClient,
  options: GetApiV1PublicIntroV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/public/intro', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1PublicIntroV2', method: 'get', path: '/api/v1/public/intro', canonical: true },
    options.signal,
  );
}
export type GetApiV1PublicIntroV2Response = Awaited<ReturnType<typeof getApiV1PublicIntroV2>>;

export type GetApiV1PushKeyRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1PushKey']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1PushKey(client: HommikClient, options: GetApiV1PushKeyRequest = {}) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/push/key', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1PushKey', method: 'get', path: '/api/v1/push/key' },
    options.signal,
  );
}
export type GetApiV1PushKeyResponse = Awaited<ReturnType<typeof getApiV1PushKey>>;

export type GetApiV1PushKeyV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1PushKey']>>,
  'parseAs'
>;
export function getApiV1PushKeyV2(client: HommikClient, options: GetApiV1PushKeyV2Request = {}) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/push/key', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1PushKeyV2', method: 'get', path: '/api/v1/push/key', canonical: true },
    options.signal,
  );
}
export type GetApiV1PushKeyV2Response = Awaited<ReturnType<typeof getApiV1PushKeyV2>>;

export type GetApiV1RByTokenRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1RByToken']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1RByToken(client: HommikClient, options: GetApiV1RByTokenRequest) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/r/{token}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1RByToken', method: 'get', path: '/api/v1/r/{token}' },
    options.signal,
  );
}
export type GetApiV1RByTokenResponse = Awaited<ReturnType<typeof getApiV1RByToken>>;

export type GetApiV1RByTokenV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1RByToken']>>,
  'parseAs'
>;
export function getApiV1RByTokenV2(client: HommikClient, options: GetApiV1RByTokenV2Request) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/r/{token}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1RByTokenV2', method: 'get', path: '/api/v1/r/{token}', canonical: true },
    options.signal,
  );
}
export type GetApiV1RByTokenV2Response = Awaited<ReturnType<typeof getApiV1RByTokenV2>>;

export type GetApiV1ReferenceCoverageRegionsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1ReferenceCoverageRegions']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1ReferenceCoverageRegions(
  client: HommikClient,
  options: GetApiV1ReferenceCoverageRegionsRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/reference/coverage-regions', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1ReferenceCoverageRegions',
      method: 'get',
      path: '/api/v1/reference/coverage-regions',
    },
    options.signal,
  );
}
export type GetApiV1ReferenceCoverageRegionsResponse = Awaited<
  ReturnType<typeof getApiV1ReferenceCoverageRegions>
>;

export type GetApiV1ReferenceCoverageRegionsV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1ReferenceCoverageRegions']>>,
  'parseAs'
>;
export function getApiV1ReferenceCoverageRegionsV2(
  client: HommikClient,
  options: GetApiV1ReferenceCoverageRegionsV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/reference/coverage-regions', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1ReferenceCoverageRegionsV2',
      method: 'get',
      path: '/api/v1/reference/coverage-regions',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1ReferenceCoverageRegionsV2Response = Awaited<
  ReturnType<typeof getApiV1ReferenceCoverageRegionsV2>
>;

export type GetApiV1ReferenceOfficialSourcesRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1ReferenceOfficialSources']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1ReferenceOfficialSources(
  client: HommikClient,
  options: GetApiV1ReferenceOfficialSourcesRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/reference/official-sources', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1ReferenceOfficialSources',
      method: 'get',
      path: '/api/v1/reference/official-sources',
    },
    options.signal,
  );
}
export type GetApiV1ReferenceOfficialSourcesResponse = Awaited<
  ReturnType<typeof getApiV1ReferenceOfficialSources>
>;

export type GetApiV1ReferenceOfficialSourcesV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1ReferenceOfficialSources']>>,
  'parseAs'
>;
export function getApiV1ReferenceOfficialSourcesV2(
  client: HommikClient,
  options: GetApiV1ReferenceOfficialSourcesV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/reference/official-sources', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1ReferenceOfficialSourcesV2',
      method: 'get',
      path: '/api/v1/reference/official-sources',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1ReferenceOfficialSourcesV2Response = Awaited<
  ReturnType<typeof getApiV1ReferenceOfficialSourcesV2>
>;

export type GetApiV1ReleasesRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1Releases']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1Releases(client: HommikClient, options: GetApiV1ReleasesRequest) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/releases', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1Releases', method: 'get', path: '/api/v1/releases' },
    options.signal,
  );
}
export type GetApiV1ReleasesResponse = Awaited<ReturnType<typeof getApiV1Releases>>;

export type GetApiV1ReleasesV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1Releases']>>,
  'parseAs'
>;
export function getApiV1ReleasesV2(client: HommikClient, options: GetApiV1ReleasesV2Request) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/releases', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1ReleasesV2', method: 'get', path: '/api/v1/releases', canonical: true },
    options.signal,
  );
}
export type GetApiV1ReleasesV2Response = Awaited<ReturnType<typeof getApiV1ReleasesV2>>;

export type GetApiV1RemoteByDeviceIdRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1RemoteByDeviceId']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1RemoteByDeviceId(
  client: HommikClient,
  options: GetApiV1RemoteByDeviceIdRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/remote/{deviceId}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1RemoteByDeviceId', method: 'get', path: '/api/v1/remote/{deviceId}' },
    options.signal,
  );
}
export type GetApiV1RemoteByDeviceIdResponse = Awaited<ReturnType<typeof getApiV1RemoteByDeviceId>>;

export type GetApiV1RemoteByDeviceIdV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1RemoteByDeviceId']>>,
  'parseAs'
>;
export function getApiV1RemoteByDeviceIdV2(
  client: HommikClient,
  options: GetApiV1RemoteByDeviceIdV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/remote/{deviceId}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1RemoteByDeviceIdV2',
      method: 'get',
      path: '/api/v1/remote/{deviceId}',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1RemoteByDeviceIdV2Response = Awaited<
  ReturnType<typeof getApiV1RemoteByDeviceIdV2>
>;

export type GetApiV1RemoteByDeviceIdGeoSearchRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1RemoteByDeviceIdGeoSearch']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1RemoteByDeviceIdGeoSearch(
  client: HommikClient,
  options: GetApiV1RemoteByDeviceIdGeoSearchRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/remote/{deviceId}/geo/search', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1RemoteByDeviceIdGeoSearch',
      method: 'get',
      path: '/api/v1/remote/{deviceId}/geo/search',
    },
    options.signal,
  );
}
export type GetApiV1RemoteByDeviceIdGeoSearchResponse = Awaited<
  ReturnType<typeof getApiV1RemoteByDeviceIdGeoSearch>
>;

export type GetApiV1RemoteByDeviceIdGeoSearchV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1RemoteByDeviceIdGeoSearch']>>,
  'parseAs'
>;
export function getApiV1RemoteByDeviceIdGeoSearchV2(
  client: HommikClient,
  options: GetApiV1RemoteByDeviceIdGeoSearchV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/remote/{deviceId}/geo/search', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1RemoteByDeviceIdGeoSearchV2',
      method: 'get',
      path: '/api/v1/remote/{deviceId}/geo/search',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1RemoteByDeviceIdGeoSearchV2Response = Awaited<
  ReturnType<typeof getApiV1RemoteByDeviceIdGeoSearchV2>
>;

export type GetApiV1SByCodeRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1SByCode']>>, 'parseAs'>,
  never
>;
export function getApiV1SByCode(client: HommikClient, options: GetApiV1SByCodeRequest) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/s/{code}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'text',
        redirect: 'manual',
      }),
    { id: 'getApiV1SByCode', method: 'get', path: '/api/v1/s/{code}' },
    options.signal,
  );
}
export type GetApiV1SByCodeResponse = Awaited<ReturnType<typeof getApiV1SByCode>>;

export type GetApiV1ScreenRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1Screen']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1Screen(client: HommikClient, options: GetApiV1ScreenRequest) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/screen', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1Screen', method: 'get', path: '/api/v1/screen' },
    options.signal,
  );
}
export type GetApiV1ScreenResponse = Awaited<ReturnType<typeof getApiV1Screen>>;

export type GetApiV1ScreenV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1Screen']>>,
  'parseAs'
>;
export function getApiV1ScreenV2(client: HommikClient, options: GetApiV1ScreenV2Request) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/screen', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1ScreenV2', method: 'get', path: '/api/v1/screen', canonical: true },
    options.signal,
  );
}
export type GetApiV1ScreenV2Response = Awaited<ReturnType<typeof getApiV1ScreenV2>>;

export type GetApiV1SearchRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1Search']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1Search(client: HommikClient, options: GetApiV1SearchRequest) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/search', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1Search', method: 'get', path: '/api/v1/search' },
    options.signal,
  );
}
export type GetApiV1SearchResponse = Awaited<ReturnType<typeof getApiV1Search>>;

export type GetApiV1SearchV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1Search']>>,
  'parseAs'
>;
export function getApiV1SearchV2(client: HommikClient, options: GetApiV1SearchV2Request) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/search', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1SearchV2', method: 'get', path: '/api/v1/search', canonical: true },
    options.signal,
  );
}
export type GetApiV1SearchV2Response = Awaited<ReturnType<typeof getApiV1SearchV2>>;

export type GetApiV1SettingsSchemaRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1SettingsSchema']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1SettingsSchema(
  client: HommikClient,
  options: GetApiV1SettingsSchemaRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/settings/schema', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1SettingsSchema', method: 'get', path: '/api/v1/settings/schema' },
    options.signal,
  );
}
export type GetApiV1SettingsSchemaResponse = Awaited<ReturnType<typeof getApiV1SettingsSchema>>;

export type GetApiV1SettingsSchemaV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1SettingsSchema']>>,
  'parseAs'
>;
export function getApiV1SettingsSchemaV2(
  client: HommikClient,
  options: GetApiV1SettingsSchemaV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/settings/schema', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1SettingsSchemaV2',
      method: 'get',
      path: '/api/v1/settings/schema',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1SettingsSchemaV2Response = Awaited<ReturnType<typeof getApiV1SettingsSchemaV2>>;

export type GetApiV1SetupByTokenRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1SetupByToken']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1SetupByToken(client: HommikClient, options: GetApiV1SetupByTokenRequest) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/setup/{token}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1SetupByToken', method: 'get', path: '/api/v1/setup/{token}' },
    options.signal,
  );
}
export type GetApiV1SetupByTokenResponse = Awaited<ReturnType<typeof getApiV1SetupByToken>>;

export type GetApiV1SetupByTokenV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1SetupByToken']>>,
  'parseAs'
>;
export function getApiV1SetupByTokenV2(
  client: HommikClient,
  options: GetApiV1SetupByTokenV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/setup/{token}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1SetupByTokenV2', method: 'get', path: '/api/v1/setup/{token}', canonical: true },
    options.signal,
  );
}
export type GetApiV1SetupByTokenV2Response = Awaited<ReturnType<typeof getApiV1SetupByTokenV2>>;

export type GetApiV1SignalsCentralBanksRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1SignalsCentralBanks']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1SignalsCentralBanks(
  client: HommikClient,
  options: GetApiV1SignalsCentralBanksRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/signals/central-banks', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1SignalsCentralBanks', method: 'get', path: '/api/v1/signals/central-banks' },
    options.signal,
  );
}
export type GetApiV1SignalsCentralBanksResponse = Awaited<
  ReturnType<typeof getApiV1SignalsCentralBanks>
>;

export type GetApiV1SignalsCentralBanksV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1SignalsCentralBanks']>>,
  'parseAs'
>;
export function getApiV1SignalsCentralBanksV2(
  client: HommikClient,
  options: GetApiV1SignalsCentralBanksV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/signals/central-banks', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1SignalsCentralBanksV2',
      method: 'get',
      path: '/api/v1/signals/central-banks',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1SignalsCentralBanksV2Response = Awaited<
  ReturnType<typeof getApiV1SignalsCentralBanksV2>
>;

export type GetApiV1SignalsCommoditiesRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1SignalsCommodities']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1SignalsCommodities(
  client: HommikClient,
  options: GetApiV1SignalsCommoditiesRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/signals/commodities', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1SignalsCommodities', method: 'get', path: '/api/v1/signals/commodities' },
    options.signal,
  );
}
export type GetApiV1SignalsCommoditiesResponse = Awaited<
  ReturnType<typeof getApiV1SignalsCommodities>
>;

export type GetApiV1SignalsCommoditiesV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1SignalsCommodities']>>,
  'parseAs'
>;
export function getApiV1SignalsCommoditiesV2(
  client: HommikClient,
  options: GetApiV1SignalsCommoditiesV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/signals/commodities', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1SignalsCommoditiesV2',
      method: 'get',
      path: '/api/v1/signals/commodities',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1SignalsCommoditiesV2Response = Awaited<
  ReturnType<typeof getApiV1SignalsCommoditiesV2>
>;

export type GetApiV1SignalsEuriborRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1SignalsEuribor']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1SignalsEuribor(
  client: HommikClient,
  options: GetApiV1SignalsEuriborRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/signals/euribor', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1SignalsEuribor', method: 'get', path: '/api/v1/signals/euribor' },
    options.signal,
  );
}
export type GetApiV1SignalsEuriborResponse = Awaited<ReturnType<typeof getApiV1SignalsEuribor>>;

export type GetApiV1SignalsEuriborV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1SignalsEuribor']>>,
  'parseAs'
>;
export function getApiV1SignalsEuriborV2(
  client: HommikClient,
  options: GetApiV1SignalsEuriborV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/signals/euribor', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1SignalsEuriborV2',
      method: 'get',
      path: '/api/v1/signals/euribor',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1SignalsEuriborV2Response = Awaited<ReturnType<typeof getApiV1SignalsEuriborV2>>;

export type GetApiV1SignalsMacroRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1SignalsMacro']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1SignalsMacro(
  client: HommikClient,
  options: GetApiV1SignalsMacroRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/signals/macro', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1SignalsMacro', method: 'get', path: '/api/v1/signals/macro' },
    options.signal,
  );
}
export type GetApiV1SignalsMacroResponse = Awaited<ReturnType<typeof getApiV1SignalsMacro>>;

export type GetApiV1SignalsMacroV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1SignalsMacro']>>,
  'parseAs'
>;
export function getApiV1SignalsMacroV2(
  client: HommikClient,
  options: GetApiV1SignalsMacroV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/signals/macro', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1SignalsMacroV2', method: 'get', path: '/api/v1/signals/macro', canonical: true },
    options.signal,
  );
}
export type GetApiV1SignalsMacroV2Response = Awaited<ReturnType<typeof getApiV1SignalsMacroV2>>;

export type GetApiV1StreamRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1Stream']>>, 'parseAs'>,
  never
>;
export function getApiV1Stream(client: HommikClient, options: GetApiV1StreamRequest = {}) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/stream', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'stream',
      }),
    { id: 'getApiV1Stream', method: 'get', path: '/api/v1/stream', stream: true },
    options.signal,
  );
}
export type GetApiV1StreamResponse = Awaited<ReturnType<typeof getApiV1Stream>>;

export type GetApiV1TimeRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1Time']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1Time(client: HommikClient, options: GetApiV1TimeRequest) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/time', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1Time', method: 'get', path: '/api/v1/time' },
    options.signal,
  );
}
export type GetApiV1TimeResponse = Awaited<ReturnType<typeof getApiV1Time>>;

export type GetApiV1TimeV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1Time']>>,
  'parseAs'
>;
export function getApiV1TimeV2(client: HommikClient, options: GetApiV1TimeV2Request) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/time', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1TimeV2', method: 'get', path: '/api/v1/time', canonical: true },
    options.signal,
  );
}
export type GetApiV1TimeV2Response = Awaited<ReturnType<typeof getApiV1TimeV2>>;

export type GetApiV1TimelineSummaryRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1TimelineSummary']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1TimelineSummary(
  client: HommikClient,
  options: GetApiV1TimelineSummaryRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/timeline/summary', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1TimelineSummary', method: 'get', path: '/api/v1/timeline/summary' },
    options.signal,
  );
}
export type GetApiV1TimelineSummaryResponse = Awaited<ReturnType<typeof getApiV1TimelineSummary>>;

export type GetApiV1TimelineSummaryV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1TimelineSummary']>>,
  'parseAs'
>;
export function getApiV1TimelineSummaryV2(
  client: HommikClient,
  options: GetApiV1TimelineSummaryV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/timeline/summary', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1TimelineSummaryV2',
      method: 'get',
      path: '/api/v1/timeline/summary',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1TimelineSummaryV2Response = Awaited<
  ReturnType<typeof getApiV1TimelineSummaryV2>
>;

export type GetApiV1TransportAirportRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1TransportAirport']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1TransportAirport(
  client: HommikClient,
  options: GetApiV1TransportAirportRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/transport/airport', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1TransportAirport', method: 'get', path: '/api/v1/transport/airport' },
    options.signal,
  );
}
export type GetApiV1TransportAirportResponse = Awaited<ReturnType<typeof getApiV1TransportAirport>>;

export type GetApiV1TransportAirportV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1TransportAirport']>>,
  'parseAs'
>;
export function getApiV1TransportAirportV2(
  client: HommikClient,
  options: GetApiV1TransportAirportV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/transport/airport', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1TransportAirportV2',
      method: 'get',
      path: '/api/v1/transport/airport',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1TransportAirportV2Response = Awaited<
  ReturnType<typeof getApiV1TransportAirportV2>
>;

export type GetApiV1TransportDeparturesRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1TransportDepartures']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1TransportDepartures(
  client: HommikClient,
  options: GetApiV1TransportDeparturesRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/transport/departures', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1TransportDepartures', method: 'get', path: '/api/v1/transport/departures' },
    options.signal,
  );
}
export type GetApiV1TransportDeparturesResponse = Awaited<
  ReturnType<typeof getApiV1TransportDepartures>
>;

export type GetApiV1TransportDeparturesV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1TransportDepartures']>>,
  'parseAs'
>;
export function getApiV1TransportDeparturesV2(
  client: HommikClient,
  options: GetApiV1TransportDeparturesV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/transport/departures', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1TransportDeparturesV2',
      method: 'get',
      path: '/api/v1/transport/departures',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1TransportDeparturesV2Response = Awaited<
  ReturnType<typeof getApiV1TransportDeparturesV2>
>;

export type GetApiV1TransportLinesByIdShapeRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1TransportLinesByIdShape']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1TransportLinesByIdShape(
  client: HommikClient,
  options: GetApiV1TransportLinesByIdShapeRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/transport/lines/{id}/shape', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1TransportLinesByIdShape',
      method: 'get',
      path: '/api/v1/transport/lines/{id}/shape',
    },
    options.signal,
  );
}
export type GetApiV1TransportLinesByIdShapeResponse = Awaited<
  ReturnType<typeof getApiV1TransportLinesByIdShape>
>;

export type GetApiV1TransportLinesByIdShapeV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1TransportLinesByIdShape']>>,
  'parseAs'
>;
export function getApiV1TransportLinesByIdShapeV2(
  client: HommikClient,
  options: GetApiV1TransportLinesByIdShapeV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/transport/lines/{id}/shape', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1TransportLinesByIdShapeV2',
      method: 'get',
      path: '/api/v1/transport/lines/{id}/shape',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1TransportLinesByIdShapeV2Response = Awaited<
  ReturnType<typeof getApiV1TransportLinesByIdShapeV2>
>;

export type GetApiV1TransportStatusRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1TransportStatus']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1TransportStatus(
  client: HommikClient,
  options: GetApiV1TransportStatusRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/transport/status', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1TransportStatus', method: 'get', path: '/api/v1/transport/status' },
    options.signal,
  );
}
export type GetApiV1TransportStatusResponse = Awaited<ReturnType<typeof getApiV1TransportStatus>>;

export type GetApiV1TransportStatusV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1TransportStatus']>>,
  'parseAs'
>;
export function getApiV1TransportStatusV2(
  client: HommikClient,
  options: GetApiV1TransportStatusV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/transport/status', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1TransportStatusV2',
      method: 'get',
      path: '/api/v1/transport/status',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1TransportStatusV2Response = Awaited<
  ReturnType<typeof getApiV1TransportStatusV2>
>;

export type GetApiV1TransportStopsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1TransportStops']>>, 'parseAs'>,
  'lang' | 'tz' | 'cursor' | 'pageSize'
>;
export function getApiV1TransportStops(
  client: HommikClient,
  options: GetApiV1TransportStopsRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/transport/stops', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1TransportStops', method: 'get', path: '/api/v1/transport/stops' },
    options.signal,
  );
}
export type GetApiV1TransportStopsResponse = Awaited<ReturnType<typeof getApiV1TransportStops>>;

export type GetApiV1TransportStopsV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1TransportStops']>>,
  'parseAs'
>;
export function getApiV1TransportStopsV2(
  client: HommikClient,
  options: GetApiV1TransportStopsV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/transport/stops', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1TransportStopsV2',
      method: 'get',
      path: '/api/v1/transport/stops',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1TransportStopsV2Response = Awaited<ReturnType<typeof getApiV1TransportStopsV2>>;

export type GetApiV1TransportStopsByIdRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1TransportStopsById']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1TransportStopsById(
  client: HommikClient,
  options: GetApiV1TransportStopsByIdRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/transport/stops/{id}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1TransportStopsById', method: 'get', path: '/api/v1/transport/stops/{id}' },
    options.signal,
  );
}
export type GetApiV1TransportStopsByIdResponse = Awaited<
  ReturnType<typeof getApiV1TransportStopsById>
>;

export type GetApiV1TransportStopsByIdV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1TransportStopsById']>>,
  'parseAs'
>;
export function getApiV1TransportStopsByIdV2(
  client: HommikClient,
  options: GetApiV1TransportStopsByIdV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/transport/stops/{id}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1TransportStopsByIdV2',
      method: 'get',
      path: '/api/v1/transport/stops/{id}',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1TransportStopsByIdV2Response = Awaited<
  ReturnType<typeof getApiV1TransportStopsByIdV2>
>;

export type GetApiV1TransportStopsNearbyRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1TransportStopsNearby']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1TransportStopsNearby(
  client: HommikClient,
  options: GetApiV1TransportStopsNearbyRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/transport/stops/nearby', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1TransportStopsNearby', method: 'get', path: '/api/v1/transport/stops/nearby' },
    options.signal,
  );
}
export type GetApiV1TransportStopsNearbyResponse = Awaited<
  ReturnType<typeof getApiV1TransportStopsNearby>
>;

export type GetApiV1TransportStopsNearbyV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1TransportStopsNearby']>>,
  'parseAs'
>;
export function getApiV1TransportStopsNearbyV2(
  client: HommikClient,
  options: GetApiV1TransportStopsNearbyV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/transport/stops/nearby', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1TransportStopsNearbyV2',
      method: 'get',
      path: '/api/v1/transport/stops/nearby',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1TransportStopsNearbyV2Response = Awaited<
  ReturnType<typeof getApiV1TransportStopsNearbyV2>
>;

export type GetApiV1TransportStopsViewportRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1TransportStopsViewport']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1TransportStopsViewport(
  client: HommikClient,
  options: GetApiV1TransportStopsViewportRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/transport/stops/viewport', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1TransportStopsViewport',
      method: 'get',
      path: '/api/v1/transport/stops/viewport',
    },
    options.signal,
  );
}
export type GetApiV1TransportStopsViewportResponse = Awaited<
  ReturnType<typeof getApiV1TransportStopsViewport>
>;

export type GetApiV1TransportStopsViewportV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1TransportStopsViewport']>>,
  'parseAs'
>;
export function getApiV1TransportStopsViewportV2(
  client: HommikClient,
  options: GetApiV1TransportStopsViewportV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/transport/stops/viewport', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1TransportStopsViewportV2',
      method: 'get',
      path: '/api/v1/transport/stops/viewport',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1TransportStopsViewportV2Response = Awaited<
  ReturnType<typeof getApiV1TransportStopsViewportV2>
>;

export type GetApiV1TransportVehiclesRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1TransportVehicles']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1TransportVehicles(
  client: HommikClient,
  options: GetApiV1TransportVehiclesRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/transport/vehicles', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1TransportVehicles', method: 'get', path: '/api/v1/transport/vehicles' },
    options.signal,
  );
}
export type GetApiV1TransportVehiclesResponse = Awaited<
  ReturnType<typeof getApiV1TransportVehicles>
>;

export type GetApiV1TransportVehiclesV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1TransportVehicles']>>,
  'parseAs'
>;
export function getApiV1TransportVehiclesV2(
  client: HommikClient,
  options: GetApiV1TransportVehiclesV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/transport/vehicles', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1TransportVehiclesV2',
      method: 'get',
      path: '/api/v1/transport/vehicles',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1TransportVehiclesV2Response = Awaited<
  ReturnType<typeof getApiV1TransportVehiclesV2>
>;

export type GetApiV1WeatherRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1Weather']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1Weather(client: HommikClient, options: GetApiV1WeatherRequest = {}) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/weather', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1Weather', method: 'get', path: '/api/v1/weather' },
    options.signal,
  );
}
export type GetApiV1WeatherResponse = Awaited<ReturnType<typeof getApiV1Weather>>;

export type GetApiV1WeatherV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1Weather']>>,
  'parseAs'
>;
export function getApiV1WeatherV2(client: HommikClient, options: GetApiV1WeatherV2Request = {}) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/weather', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1WeatherV2', method: 'get', path: '/api/v1/weather', canonical: true },
    options.signal,
  );
}
export type GetApiV1WeatherV2Response = Awaited<ReturnType<typeof getApiV1WeatherV2>>;

export type GetApiV1WeatherCompareRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1WeatherCompare']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1WeatherCompare(
  client: HommikClient,
  options: GetApiV1WeatherCompareRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/weather/compare', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1WeatherCompare', method: 'get', path: '/api/v1/weather/compare' },
    options.signal,
  );
}
export type GetApiV1WeatherCompareResponse = Awaited<ReturnType<typeof getApiV1WeatherCompare>>;

export type GetApiV1WeatherCompareV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1WeatherCompare']>>,
  'parseAs'
>;
export function getApiV1WeatherCompareV2(
  client: HommikClient,
  options: GetApiV1WeatherCompareV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/weather/compare', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1WeatherCompareV2',
      method: 'get',
      path: '/api/v1/weather/compare',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1WeatherCompareV2Response = Awaited<ReturnType<typeof getApiV1WeatherCompareV2>>;

export type GetApiV1WeatherNatureRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1WeatherNature']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1WeatherNature(
  client: HommikClient,
  options: GetApiV1WeatherNatureRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/weather/nature', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1WeatherNature', method: 'get', path: '/api/v1/weather/nature' },
    options.signal,
  );
}
export type GetApiV1WeatherNatureResponse = Awaited<ReturnType<typeof getApiV1WeatherNature>>;

export type GetApiV1WeatherNatureV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1WeatherNature']>>,
  'parseAs'
>;
export function getApiV1WeatherNatureV2(
  client: HommikClient,
  options: GetApiV1WeatherNatureV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/weather/nature', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1WeatherNatureV2',
      method: 'get',
      path: '/api/v1/weather/nature',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1WeatherNatureV2Response = Awaited<ReturnType<typeof getApiV1WeatherNatureV2>>;

export type GetApiV1WeatherNowcastRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1WeatherNowcast']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1WeatherNowcast(
  client: HommikClient,
  options: GetApiV1WeatherNowcastRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/weather/nowcast', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1WeatherNowcast', method: 'get', path: '/api/v1/weather/nowcast' },
    options.signal,
  );
}
export type GetApiV1WeatherNowcastResponse = Awaited<ReturnType<typeof getApiV1WeatherNowcast>>;

export type GetApiV1WeatherNowcastV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1WeatherNowcast']>>,
  'parseAs'
>;
export function getApiV1WeatherNowcastV2(
  client: HommikClient,
  options: GetApiV1WeatherNowcastV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/weather/nowcast', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'getApiV1WeatherNowcastV2',
      method: 'get',
      path: '/api/v1/weather/nowcast',
      canonical: true,
    },
    options.signal,
  );
}
export type GetApiV1WeatherNowcastV2Response = Awaited<ReturnType<typeof getApiV1WeatherNowcastV2>>;

export type GetApiV1WeatherRadarRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getApiV1WeatherRadar']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function getApiV1WeatherRadar(
  client: HommikClient,
  options: GetApiV1WeatherRadarRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/weather/radar', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1WeatherRadar', method: 'get', path: '/api/v1/weather/radar' },
    options.signal,
  );
}
export type GetApiV1WeatherRadarResponse = Awaited<ReturnType<typeof getApiV1WeatherRadar>>;

export type GetApiV1WeatherRadarV2Request = Omit<
  FetchOptions<WireOperation<operations['getApiV1WeatherRadar']>>,
  'parseAs'
>;
export function getApiV1WeatherRadarV2(
  client: HommikClient,
  options: GetApiV1WeatherRadarV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.GET('/api/v1/weather/radar', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getApiV1WeatherRadarV2', method: 'get', path: '/api/v1/weather/radar', canonical: true },
    options.signal,
  );
}
export type GetApiV1WeatherRadarV2Response = Awaited<ReturnType<typeof getApiV1WeatherRadarV2>>;

export type GetApiV1WeatherRadarTilesByTimeByZByXByYPngRequest = LegacyRequest<
  Omit<
    FetchOptions<WireOperation<operations['getApiV1WeatherRadarTilesByTimeByZByXByYPng']>>,
    'parseAs'
  >,
  never
>;
export function getApiV1WeatherRadarTilesByTimeByZByXByYPng(
  client: HommikClient,
  options: GetApiV1WeatherRadarTilesByTimeByZByXByYPngRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.GET('/api/v1/weather/radar/tiles/{time}/{z}/{x}/{y}.png', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'arrayBuffer',
      }),
    {
      id: 'getApiV1WeatherRadarTilesByTimeByZByXByYPng',
      method: 'get',
      path: '/api/v1/weather/radar/tiles/{time}/{z}/{x}/{y}.png',
    },
    options.signal,
  );
}
export type GetApiV1WeatherRadarTilesByTimeByZByXByYPngResponse = Awaited<
  ReturnType<typeof getApiV1WeatherRadarTilesByTimeByZByXByYPng>
>;

export type GetHealthRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getHealth']>>, 'parseAs'>,
  never
>;
export function getHealth(client: HommikClient, options: GetHealthRequest = {}) {
  return client.execute(
    (signal) =>
      client.raw.GET('/health', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getHealth', method: 'get', path: '/health' },
    options.signal,
  );
}
export type GetHealthResponse = Awaited<ReturnType<typeof getHealth>>;

export type GetHealthReadyRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getHealthReady']>>, 'parseAs'>,
  never
>;
export function getHealthReady(client: HommikClient, options: GetHealthReadyRequest = {}) {
  return client.execute(
    (signal) =>
      client.raw.GET('/health/ready', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getHealthReady', method: 'get', path: '/health/ready' },
    options.signal,
  );
}
export type GetHealthReadyResponse = Awaited<ReturnType<typeof getHealthReady>>;

export type GetHealthStartupRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getHealthStartup']>>, 'parseAs'>,
  never
>;
export function getHealthStartup(client: HommikClient, options: GetHealthStartupRequest = {}) {
  return client.execute(
    (signal) =>
      client.raw.GET('/health/startup', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getHealthStartup', method: 'get', path: '/health/startup' },
    options.signal,
  );
}
export type GetHealthStartupResponse = Awaited<ReturnType<typeof getHealthStartup>>;

export type GetLiveRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getLive']>>, 'parseAs'>,
  never
>;
export function getLive(client: HommikClient, options: GetLiveRequest = {}) {
  return client.execute(
    (signal) =>
      client.raw.GET('/live', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getLive', method: 'get', path: '/live' },
    options.signal,
  );
}
export type GetLiveResponse = Awaited<ReturnType<typeof getLive>>;

export type GetMetricsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getMetrics']>>, 'parseAs'>,
  never
>;
export function getMetrics(client: HommikClient, options: GetMetricsRequest = {}) {
  return client.execute(
    (signal) =>
      client.raw.GET('/metrics', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'text',
      }),
    { id: 'getMetrics', method: 'get', path: '/metrics' },
    options.signal,
  );
}
export type GetMetricsResponse = Awaited<ReturnType<typeof getMetrics>>;

export type GetReadyRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['getReady']>>, 'parseAs'>,
  never
>;
export function getReady(client: HommikClient, options: GetReadyRequest = {}) {
  return client.execute(
    (signal) =>
      client.raw.GET('/ready', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'getReady', method: 'get', path: '/ready' },
    options.signal,
  );
}
export type GetReadyResponse = Awaited<ReturnType<typeof getReady>>;

export type PatchApiV1AdminDeviceReleasesByIdRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['patchApiV1AdminDeviceReleasesById']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function patchApiV1AdminDeviceReleasesById(
  client: HommikClient,
  options: PatchApiV1AdminDeviceReleasesByIdRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.PATCH('/api/v1/admin/device-releases/{id}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'patchApiV1AdminDeviceReleasesById',
      method: 'patch',
      path: '/api/v1/admin/device-releases/{id}',
    },
    options.signal,
  );
}
export type PatchApiV1AdminDeviceReleasesByIdResponse = Awaited<
  ReturnType<typeof patchApiV1AdminDeviceReleasesById>
>;

export type PatchApiV1AdminDeviceReleasesByIdV2Request = Omit<
  FetchOptions<WireOperation<operations['patchApiV1AdminDeviceReleasesById']>>,
  'parseAs'
>;
export function patchApiV1AdminDeviceReleasesByIdV2(
  client: HommikClient,
  options: PatchApiV1AdminDeviceReleasesByIdV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.PATCH('/api/v1/admin/device-releases/{id}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'patchApiV1AdminDeviceReleasesByIdV2',
      method: 'patch',
      path: '/api/v1/admin/device-releases/{id}',
      canonical: true,
    },
    options.signal,
  );
}
export type PatchApiV1AdminDeviceReleasesByIdV2Response = Awaited<
  ReturnType<typeof patchApiV1AdminDeviceReleasesByIdV2>
>;

export type PatchApiV1AdminExperimentsByIdRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['patchApiV1AdminExperimentsById']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function patchApiV1AdminExperimentsById(
  client: HommikClient,
  options: PatchApiV1AdminExperimentsByIdRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.PATCH('/api/v1/admin/experiments/{id}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'patchApiV1AdminExperimentsById',
      method: 'patch',
      path: '/api/v1/admin/experiments/{id}',
    },
    options.signal,
  );
}
export type PatchApiV1AdminExperimentsByIdResponse = Awaited<
  ReturnType<typeof patchApiV1AdminExperimentsById>
>;

export type PatchApiV1AdminExperimentsByIdV2Request = Omit<
  FetchOptions<WireOperation<operations['patchApiV1AdminExperimentsById']>>,
  'parseAs'
>;
export function patchApiV1AdminExperimentsByIdV2(
  client: HommikClient,
  options: PatchApiV1AdminExperimentsByIdV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.PATCH('/api/v1/admin/experiments/{id}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'patchApiV1AdminExperimentsByIdV2',
      method: 'patch',
      path: '/api/v1/admin/experiments/{id}',
      canonical: true,
    },
    options.signal,
  );
}
export type PatchApiV1AdminExperimentsByIdV2Response = Awaited<
  ReturnType<typeof patchApiV1AdminExperimentsByIdV2>
>;

export type PatchApiV1AdminFeedbackByIdRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['patchApiV1AdminFeedbackById']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function patchApiV1AdminFeedbackById(
  client: HommikClient,
  options: PatchApiV1AdminFeedbackByIdRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.PATCH('/api/v1/admin/feedback/{id}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'patchApiV1AdminFeedbackById', method: 'patch', path: '/api/v1/admin/feedback/{id}' },
    options.signal,
  );
}
export type PatchApiV1AdminFeedbackByIdResponse = Awaited<
  ReturnType<typeof patchApiV1AdminFeedbackById>
>;

export type PatchApiV1AdminFeedbackByIdV2Request = Omit<
  FetchOptions<WireOperation<operations['patchApiV1AdminFeedbackById']>>,
  'parseAs'
>;
export function patchApiV1AdminFeedbackByIdV2(
  client: HommikClient,
  options: PatchApiV1AdminFeedbackByIdV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.PATCH('/api/v1/admin/feedback/{id}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'patchApiV1AdminFeedbackByIdV2',
      method: 'patch',
      path: '/api/v1/admin/feedback/{id}',
      canonical: true,
    },
    options.signal,
  );
}
export type PatchApiV1AdminFeedbackByIdV2Response = Awaited<
  ReturnType<typeof patchApiV1AdminFeedbackByIdV2>
>;

export type PatchApiV1AdminUsersByIdRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['patchApiV1AdminUsersById']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function patchApiV1AdminUsersById(
  client: HommikClient,
  options: PatchApiV1AdminUsersByIdRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.PATCH('/api/v1/admin/users/{id}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'patchApiV1AdminUsersById', method: 'patch', path: '/api/v1/admin/users/{id}' },
    options.signal,
  );
}
export type PatchApiV1AdminUsersByIdResponse = Awaited<ReturnType<typeof patchApiV1AdminUsersById>>;

export type PatchApiV1AdminUsersByIdV2Request = Omit<
  FetchOptions<WireOperation<operations['patchApiV1AdminUsersById']>>,
  'parseAs'
>;
export function patchApiV1AdminUsersByIdV2(
  client: HommikClient,
  options: PatchApiV1AdminUsersByIdV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.PATCH('/api/v1/admin/users/{id}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'patchApiV1AdminUsersByIdV2',
      method: 'patch',
      path: '/api/v1/admin/users/{id}',
      canonical: true,
    },
    options.signal,
  );
}
export type PatchApiV1AdminUsersByIdV2Response = Awaited<
  ReturnType<typeof patchApiV1AdminUsersByIdV2>
>;

export type PatchApiV1HouseholdsByIdRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['patchApiV1HouseholdsById']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function patchApiV1HouseholdsById(
  client: HommikClient,
  options: PatchApiV1HouseholdsByIdRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.PATCH('/api/v1/households/{id}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'patchApiV1HouseholdsById', method: 'patch', path: '/api/v1/households/{id}' },
    options.signal,
  );
}
export type PatchApiV1HouseholdsByIdResponse = Awaited<ReturnType<typeof patchApiV1HouseholdsById>>;

export type PatchApiV1HouseholdsByIdV2Request = Omit<
  FetchOptions<WireOperation<operations['patchApiV1HouseholdsById']>>,
  'parseAs'
>;
export function patchApiV1HouseholdsByIdV2(
  client: HommikClient,
  options: PatchApiV1HouseholdsByIdV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.PATCH('/api/v1/households/{id}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'patchApiV1HouseholdsByIdV2',
      method: 'patch',
      path: '/api/v1/households/{id}',
      canonical: true,
    },
    options.signal,
  );
}
export type PatchApiV1HouseholdsByIdV2Response = Awaited<
  ReturnType<typeof patchApiV1HouseholdsByIdV2>
>;

export type PatchApiV1HouseholdsByIdListsByListIdRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['patchApiV1HouseholdsByIdListsByListId']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function patchApiV1HouseholdsByIdListsByListId(
  client: HommikClient,
  options: PatchApiV1HouseholdsByIdListsByListIdRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.PATCH('/api/v1/households/{id}/lists/{listId}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'patchApiV1HouseholdsByIdListsByListId',
      method: 'patch',
      path: '/api/v1/households/{id}/lists/{listId}',
    },
    options.signal,
  );
}
export type PatchApiV1HouseholdsByIdListsByListIdResponse = Awaited<
  ReturnType<typeof patchApiV1HouseholdsByIdListsByListId>
>;

export type PatchApiV1HouseholdsByIdListsByListIdV2Request = Omit<
  FetchOptions<WireOperation<operations['patchApiV1HouseholdsByIdListsByListId']>>,
  'parseAs'
>;
export function patchApiV1HouseholdsByIdListsByListIdV2(
  client: HommikClient,
  options: PatchApiV1HouseholdsByIdListsByListIdV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.PATCH('/api/v1/households/{id}/lists/{listId}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'patchApiV1HouseholdsByIdListsByListIdV2',
      method: 'patch',
      path: '/api/v1/households/{id}/lists/{listId}',
      canonical: true,
    },
    options.signal,
  );
}
export type PatchApiV1HouseholdsByIdListsByListIdV2Response = Awaited<
  ReturnType<typeof patchApiV1HouseholdsByIdListsByListIdV2>
>;

export type PatchApiV1HouseholdsByIdListsByListIdItemsByItemIdRequest = LegacyRequest<
  Omit<
    FetchOptions<WireOperation<operations['patchApiV1HouseholdsByIdListsByListIdItemsByItemId']>>,
    'parseAs'
  >,
  'lang' | 'tz'
>;
export function patchApiV1HouseholdsByIdListsByListIdItemsByItemId(
  client: HommikClient,
  options: PatchApiV1HouseholdsByIdListsByListIdItemsByItemIdRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.PATCH('/api/v1/households/{id}/lists/{listId}/items/{itemId}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'patchApiV1HouseholdsByIdListsByListIdItemsByItemId',
      method: 'patch',
      path: '/api/v1/households/{id}/lists/{listId}/items/{itemId}',
    },
    options.signal,
  );
}
export type PatchApiV1HouseholdsByIdListsByListIdItemsByItemIdResponse = Awaited<
  ReturnType<typeof patchApiV1HouseholdsByIdListsByListIdItemsByItemId>
>;

export type PatchApiV1HouseholdsByIdListsByListIdItemsByItemIdV2Request = Omit<
  FetchOptions<WireOperation<operations['patchApiV1HouseholdsByIdListsByListIdItemsByItemId']>>,
  'parseAs'
>;
export function patchApiV1HouseholdsByIdListsByListIdItemsByItemIdV2(
  client: HommikClient,
  options: PatchApiV1HouseholdsByIdListsByListIdItemsByItemIdV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.PATCH('/api/v1/households/{id}/lists/{listId}/items/{itemId}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'patchApiV1HouseholdsByIdListsByListIdItemsByItemIdV2',
      method: 'patch',
      path: '/api/v1/households/{id}/lists/{listId}/items/{itemId}',
      canonical: true,
    },
    options.signal,
  );
}
export type PatchApiV1HouseholdsByIdListsByListIdItemsByItemIdV2Response = Awaited<
  ReturnType<typeof patchApiV1HouseholdsByIdListsByListIdItemsByItemIdV2>
>;

export type PatchApiV1HouseholdsByIdNotesByNoteIdRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['patchApiV1HouseholdsByIdNotesByNoteId']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function patchApiV1HouseholdsByIdNotesByNoteId(
  client: HommikClient,
  options: PatchApiV1HouseholdsByIdNotesByNoteIdRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.PATCH('/api/v1/households/{id}/notes/{noteId}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'patchApiV1HouseholdsByIdNotesByNoteId',
      method: 'patch',
      path: '/api/v1/households/{id}/notes/{noteId}',
    },
    options.signal,
  );
}
export type PatchApiV1HouseholdsByIdNotesByNoteIdResponse = Awaited<
  ReturnType<typeof patchApiV1HouseholdsByIdNotesByNoteId>
>;

export type PatchApiV1HouseholdsByIdNotesByNoteIdV2Request = Omit<
  FetchOptions<WireOperation<operations['patchApiV1HouseholdsByIdNotesByNoteId']>>,
  'parseAs'
>;
export function patchApiV1HouseholdsByIdNotesByNoteIdV2(
  client: HommikClient,
  options: PatchApiV1HouseholdsByIdNotesByNoteIdV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.PATCH('/api/v1/households/{id}/notes/{noteId}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'patchApiV1HouseholdsByIdNotesByNoteIdV2',
      method: 'patch',
      path: '/api/v1/households/{id}/notes/{noteId}',
      canonical: true,
    },
    options.signal,
  );
}
export type PatchApiV1HouseholdsByIdNotesByNoteIdV2Response = Awaited<
  ReturnType<typeof patchApiV1HouseholdsByIdNotesByNoteIdV2>
>;

export type PatchApiV1HouseholdsByIdRemindersByReminderIdRequest = LegacyRequest<
  Omit<
    FetchOptions<WireOperation<operations['patchApiV1HouseholdsByIdRemindersByReminderId']>>,
    'parseAs'
  >,
  'lang' | 'tz'
>;
export function patchApiV1HouseholdsByIdRemindersByReminderId(
  client: HommikClient,
  options: PatchApiV1HouseholdsByIdRemindersByReminderIdRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.PATCH('/api/v1/households/{id}/reminders/{reminderId}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'patchApiV1HouseholdsByIdRemindersByReminderId',
      method: 'patch',
      path: '/api/v1/households/{id}/reminders/{reminderId}',
    },
    options.signal,
  );
}
export type PatchApiV1HouseholdsByIdRemindersByReminderIdResponse = Awaited<
  ReturnType<typeof patchApiV1HouseholdsByIdRemindersByReminderId>
>;

export type PatchApiV1HouseholdsByIdRemindersByReminderIdV2Request = Omit<
  FetchOptions<WireOperation<operations['patchApiV1HouseholdsByIdRemindersByReminderId']>>,
  'parseAs'
>;
export function patchApiV1HouseholdsByIdRemindersByReminderIdV2(
  client: HommikClient,
  options: PatchApiV1HouseholdsByIdRemindersByReminderIdV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.PATCH('/api/v1/households/{id}/reminders/{reminderId}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'patchApiV1HouseholdsByIdRemindersByReminderIdV2',
      method: 'patch',
      path: '/api/v1/households/{id}/reminders/{reminderId}',
      canonical: true,
    },
    options.signal,
  );
}
export type PatchApiV1HouseholdsByIdRemindersByReminderIdV2Response = Awaited<
  ReturnType<typeof patchApiV1HouseholdsByIdRemindersByReminderIdV2>
>;

export type PatchApiV1MeAutomationsByIdRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['patchApiV1MeAutomationsById']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function patchApiV1MeAutomationsById(
  client: HommikClient,
  options: PatchApiV1MeAutomationsByIdRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.PATCH('/api/v1/me/automations/{id}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'patchApiV1MeAutomationsById', method: 'patch', path: '/api/v1/me/automations/{id}' },
    options.signal,
  );
}
export type PatchApiV1MeAutomationsByIdResponse = Awaited<
  ReturnType<typeof patchApiV1MeAutomationsById>
>;

export type PatchApiV1MeAutomationsByIdV2Request = Omit<
  FetchOptions<WireOperation<operations['patchApiV1MeAutomationsById']>>,
  'parseAs'
>;
export function patchApiV1MeAutomationsByIdV2(
  client: HommikClient,
  options: PatchApiV1MeAutomationsByIdV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.PATCH('/api/v1/me/automations/{id}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'patchApiV1MeAutomationsByIdV2',
      method: 'patch',
      path: '/api/v1/me/automations/{id}',
      canonical: true,
    },
    options.signal,
  );
}
export type PatchApiV1MeAutomationsByIdV2Response = Awaited<
  ReturnType<typeof patchApiV1MeAutomationsByIdV2>
>;

export type PatchApiV1MeAutomationsByIdMoneyRequest = Omit<
  FetchOptions<
    WireOperation<operations['patchApiV1MeAutomationsById'], 'application/vnd.hommik.v2+json'>
  >,
  'parseAs'
>;
export function patchApiV1MeAutomationsByIdMoney(
  client: HommikClient,
  options: PatchApiV1MeAutomationsByIdMoneyRequest,
) {
  return client.execute(
    (signal) =>
      client.rawMoney.PATCH('/api/v1/me/automations/{id}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'patchApiV1MeAutomationsByIdMoney',
      method: 'patch',
      path: '/api/v1/me/automations/{id}',
      canonical: true,
    },
    options.signal,
  );
}
export type PatchApiV1MeAutomationsByIdMoneyResponse = Awaited<
  ReturnType<typeof patchApiV1MeAutomationsByIdMoney>
>;

export type PatchApiV1MeCalendarsByIdRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['patchApiV1MeCalendarsById']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function patchApiV1MeCalendarsById(
  client: HommikClient,
  options: PatchApiV1MeCalendarsByIdRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.PATCH('/api/v1/me/calendars/{id}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'patchApiV1MeCalendarsById', method: 'patch', path: '/api/v1/me/calendars/{id}' },
    options.signal,
  );
}
export type PatchApiV1MeCalendarsByIdResponse = Awaited<
  ReturnType<typeof patchApiV1MeCalendarsById>
>;

export type PatchApiV1MeCalendarsByIdV2Request = Omit<
  FetchOptions<WireOperation<operations['patchApiV1MeCalendarsById']>>,
  'parseAs'
>;
export function patchApiV1MeCalendarsByIdV2(
  client: HommikClient,
  options: PatchApiV1MeCalendarsByIdV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.PATCH('/api/v1/me/calendars/{id}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'patchApiV1MeCalendarsByIdV2',
      method: 'patch',
      path: '/api/v1/me/calendars/{id}',
      canonical: true,
    },
    options.signal,
  );
}
export type PatchApiV1MeCalendarsByIdV2Response = Awaited<
  ReturnType<typeof patchApiV1MeCalendarsByIdV2>
>;

export type PatchApiV1MeCalendarsConnectionsByIdRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['patchApiV1MeCalendarsConnectionsById']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function patchApiV1MeCalendarsConnectionsById(
  client: HommikClient,
  options: PatchApiV1MeCalendarsConnectionsByIdRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.PATCH('/api/v1/me/calendars/connections/{id}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'patchApiV1MeCalendarsConnectionsById',
      method: 'patch',
      path: '/api/v1/me/calendars/connections/{id}',
    },
    options.signal,
  );
}
export type PatchApiV1MeCalendarsConnectionsByIdResponse = Awaited<
  ReturnType<typeof patchApiV1MeCalendarsConnectionsById>
>;

export type PatchApiV1MeCalendarsConnectionsByIdV2Request = Omit<
  FetchOptions<WireOperation<operations['patchApiV1MeCalendarsConnectionsById']>>,
  'parseAs'
>;
export function patchApiV1MeCalendarsConnectionsByIdV2(
  client: HommikClient,
  options: PatchApiV1MeCalendarsConnectionsByIdV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.PATCH('/api/v1/me/calendars/connections/{id}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'patchApiV1MeCalendarsConnectionsByIdV2',
      method: 'patch',
      path: '/api/v1/me/calendars/connections/{id}',
      canonical: true,
    },
    options.signal,
  );
}
export type PatchApiV1MeCalendarsConnectionsByIdV2Response = Awaited<
  ReturnType<typeof patchApiV1MeCalendarsConnectionsByIdV2>
>;

export type PatchApiV1MeDevicesByIdRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['patchApiV1MeDevicesById']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function patchApiV1MeDevicesById(
  client: HommikClient,
  options: PatchApiV1MeDevicesByIdRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.PATCH('/api/v1/me/devices/{id}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'patchApiV1MeDevicesById', method: 'patch', path: '/api/v1/me/devices/{id}' },
    options.signal,
  );
}
export type PatchApiV1MeDevicesByIdResponse = Awaited<ReturnType<typeof patchApiV1MeDevicesById>>;

export type PatchApiV1MeDevicesByIdV2Request = Omit<
  FetchOptions<WireOperation<operations['patchApiV1MeDevicesById']>>,
  'parseAs'
>;
export function patchApiV1MeDevicesByIdV2(
  client: HommikClient,
  options: PatchApiV1MeDevicesByIdV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.PATCH('/api/v1/me/devices/{id}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'patchApiV1MeDevicesByIdV2',
      method: 'patch',
      path: '/api/v1/me/devices/{id}',
      canonical: true,
    },
    options.signal,
  );
}
export type PatchApiV1MeDevicesByIdV2Response = Awaited<
  ReturnType<typeof patchApiV1MeDevicesByIdV2>
>;

export type PatchApiV1MeImagesByIdRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['patchApiV1MeImagesById']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function patchApiV1MeImagesById(
  client: HommikClient,
  options: PatchApiV1MeImagesByIdRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.PATCH('/api/v1/me/images/{id}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'patchApiV1MeImagesById', method: 'patch', path: '/api/v1/me/images/{id}' },
    options.signal,
  );
}
export type PatchApiV1MeImagesByIdResponse = Awaited<ReturnType<typeof patchApiV1MeImagesById>>;

export type PatchApiV1MeImagesByIdV2Request = Omit<
  FetchOptions<WireOperation<operations['patchApiV1MeImagesById']>>,
  'parseAs'
>;
export function patchApiV1MeImagesByIdV2(
  client: HommikClient,
  options: PatchApiV1MeImagesByIdV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.PATCH('/api/v1/me/images/{id}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'patchApiV1MeImagesByIdV2',
      method: 'patch',
      path: '/api/v1/me/images/{id}',
      canonical: true,
    },
    options.signal,
  );
}
export type PatchApiV1MeImagesByIdV2Response = Awaited<ReturnType<typeof patchApiV1MeImagesByIdV2>>;

export type PatchApiV1MeNotificationsByIdRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['patchApiV1MeNotificationsById']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function patchApiV1MeNotificationsById(
  client: HommikClient,
  options: PatchApiV1MeNotificationsByIdRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.PATCH('/api/v1/me/notifications/{id}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'patchApiV1MeNotificationsById', method: 'patch', path: '/api/v1/me/notifications/{id}' },
    options.signal,
  );
}
export type PatchApiV1MeNotificationsByIdResponse = Awaited<
  ReturnType<typeof patchApiV1MeNotificationsById>
>;

export type PatchApiV1MeNotificationsByIdV2Request = Omit<
  FetchOptions<WireOperation<operations['patchApiV1MeNotificationsById']>>,
  'parseAs'
>;
export function patchApiV1MeNotificationsByIdV2(
  client: HommikClient,
  options: PatchApiV1MeNotificationsByIdV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.PATCH('/api/v1/me/notifications/{id}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'patchApiV1MeNotificationsByIdV2',
      method: 'patch',
      path: '/api/v1/me/notifications/{id}',
      canonical: true,
    },
    options.signal,
  );
}
export type PatchApiV1MeNotificationsByIdV2Response = Awaited<
  ReturnType<typeof patchApiV1MeNotificationsByIdV2>
>;

export type PatchApiV1RemoteByDeviceIdProfileRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['patchApiV1RemoteByDeviceIdProfile']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function patchApiV1RemoteByDeviceIdProfile(
  client: HommikClient,
  options: PatchApiV1RemoteByDeviceIdProfileRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.PATCH('/api/v1/remote/{deviceId}/profile', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'patchApiV1RemoteByDeviceIdProfile',
      method: 'patch',
      path: '/api/v1/remote/{deviceId}/profile',
    },
    options.signal,
  );
}
export type PatchApiV1RemoteByDeviceIdProfileResponse = Awaited<
  ReturnType<typeof patchApiV1RemoteByDeviceIdProfile>
>;

export type PatchApiV1RemoteByDeviceIdProfileV2Request = Omit<
  FetchOptions<WireOperation<operations['patchApiV1RemoteByDeviceIdProfile']>>,
  'parseAs'
>;
export function patchApiV1RemoteByDeviceIdProfileV2(
  client: HommikClient,
  options: PatchApiV1RemoteByDeviceIdProfileV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.PATCH('/api/v1/remote/{deviceId}/profile', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'patchApiV1RemoteByDeviceIdProfileV2',
      method: 'patch',
      path: '/api/v1/remote/{deviceId}/profile',
      canonical: true,
    },
    options.signal,
  );
}
export type PatchApiV1RemoteByDeviceIdProfileV2Response = Awaited<
  ReturnType<typeof patchApiV1RemoteByDeviceIdProfileV2>
>;

export type PostApiV1AdminBroadcastsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1AdminBroadcasts']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1AdminBroadcasts(
  client: HommikClient,
  options: PostApiV1AdminBroadcastsRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/admin/broadcasts', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'postApiV1AdminBroadcasts', method: 'post', path: '/api/v1/admin/broadcasts' },
    options.signal,
  );
}
export type PostApiV1AdminBroadcastsResponse = Awaited<ReturnType<typeof postApiV1AdminBroadcasts>>;

export type PostApiV1AdminBroadcastsV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1AdminBroadcasts']>>,
  'parseAs'
>;
export function postApiV1AdminBroadcastsV2(
  client: HommikClient,
  options: PostApiV1AdminBroadcastsV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/admin/broadcasts', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1AdminBroadcastsV2',
      method: 'post',
      path: '/api/v1/admin/broadcasts',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1AdminBroadcastsV2Response = Awaited<
  ReturnType<typeof postApiV1AdminBroadcastsV2>
>;

export type PostApiV1AdminClassifiersRetrainRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1AdminClassifiersRetrain']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1AdminClassifiersRetrain(
  client: HommikClient,
  options: PostApiV1AdminClassifiersRetrainRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/admin/classifiers/retrain', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1AdminClassifiersRetrain',
      method: 'post',
      path: '/api/v1/admin/classifiers/retrain',
    },
    options.signal,
  );
}
export type PostApiV1AdminClassifiersRetrainResponse = Awaited<
  ReturnType<typeof postApiV1AdminClassifiersRetrain>
>;

export type PostApiV1AdminClassifiersRetrainV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1AdminClassifiersRetrain']>>,
  'parseAs'
>;
export function postApiV1AdminClassifiersRetrainV2(
  client: HommikClient,
  options: PostApiV1AdminClassifiersRetrainV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/admin/classifiers/retrain', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1AdminClassifiersRetrainV2',
      method: 'post',
      path: '/api/v1/admin/classifiers/retrain',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1AdminClassifiersRetrainV2Response = Awaited<
  ReturnType<typeof postApiV1AdminClassifiersRetrainV2>
>;

export type PostApiV1AdminDataQualityAlertsByIdAckRequest = LegacyRequest<
  Omit<
    FetchOptions<WireOperation<operations['postApiV1AdminDataQualityAlertsByIdAck']>>,
    'parseAs'
  >,
  'lang' | 'tz'
>;
export function postApiV1AdminDataQualityAlertsByIdAck(
  client: HommikClient,
  options: PostApiV1AdminDataQualityAlertsByIdAckRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/admin/data-quality/alerts/{id}/ack', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1AdminDataQualityAlertsByIdAck',
      method: 'post',
      path: '/api/v1/admin/data-quality/alerts/{id}/ack',
    },
    options.signal,
  );
}
export type PostApiV1AdminDataQualityAlertsByIdAckResponse = Awaited<
  ReturnType<typeof postApiV1AdminDataQualityAlertsByIdAck>
>;

export type PostApiV1AdminDataQualityAlertsByIdAckV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1AdminDataQualityAlertsByIdAck']>>,
  'parseAs'
>;
export function postApiV1AdminDataQualityAlertsByIdAckV2(
  client: HommikClient,
  options: PostApiV1AdminDataQualityAlertsByIdAckV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/admin/data-quality/alerts/{id}/ack', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1AdminDataQualityAlertsByIdAckV2',
      method: 'post',
      path: '/api/v1/admin/data-quality/alerts/{id}/ack',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1AdminDataQualityAlertsByIdAckV2Response = Awaited<
  ReturnType<typeof postApiV1AdminDataQualityAlertsByIdAckV2>
>;

export type PostApiV1AdminDeviceReleasesRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1AdminDeviceReleases']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1AdminDeviceReleases(
  client: HommikClient,
  options: PostApiV1AdminDeviceReleasesRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/admin/device-releases', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'postApiV1AdminDeviceReleases', method: 'post', path: '/api/v1/admin/device-releases' },
    options.signal,
  );
}
export type PostApiV1AdminDeviceReleasesResponse = Awaited<
  ReturnType<typeof postApiV1AdminDeviceReleases>
>;

export type PostApiV1AdminDeviceReleasesV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1AdminDeviceReleases']>>,
  'parseAs'
>;
export function postApiV1AdminDeviceReleasesV2(
  client: HommikClient,
  options: PostApiV1AdminDeviceReleasesV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/admin/device-releases', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1AdminDeviceReleasesV2',
      method: 'post',
      path: '/api/v1/admin/device-releases',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1AdminDeviceReleasesV2Response = Awaited<
  ReturnType<typeof postApiV1AdminDeviceReleasesV2>
>;

export type PostApiV1AdminDevicesByIdLogRequestsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1AdminDevicesByIdLogRequests']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1AdminDevicesByIdLogRequests(
  client: HommikClient,
  options: PostApiV1AdminDevicesByIdLogRequestsRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/admin/devices/{id}/log-requests', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1AdminDevicesByIdLogRequests',
      method: 'post',
      path: '/api/v1/admin/devices/{id}/log-requests',
    },
    options.signal,
  );
}
export type PostApiV1AdminDevicesByIdLogRequestsResponse = Awaited<
  ReturnType<typeof postApiV1AdminDevicesByIdLogRequests>
>;

export type PostApiV1AdminDevicesByIdLogRequestsV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1AdminDevicesByIdLogRequests']>>,
  'parseAs'
>;
export function postApiV1AdminDevicesByIdLogRequestsV2(
  client: HommikClient,
  options: PostApiV1AdminDevicesByIdLogRequestsV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/admin/devices/{id}/log-requests', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1AdminDevicesByIdLogRequestsV2',
      method: 'post',
      path: '/api/v1/admin/devices/{id}/log-requests',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1AdminDevicesByIdLogRequestsV2Response = Awaited<
  ReturnType<typeof postApiV1AdminDevicesByIdLogRequestsV2>
>;

export type PostApiV1AdminExperimentsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1AdminExperiments']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1AdminExperiments(
  client: HommikClient,
  options: PostApiV1AdminExperimentsRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/admin/experiments', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'postApiV1AdminExperiments', method: 'post', path: '/api/v1/admin/experiments' },
    options.signal,
  );
}
export type PostApiV1AdminExperimentsResponse = Awaited<
  ReturnType<typeof postApiV1AdminExperiments>
>;

export type PostApiV1AdminExperimentsV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1AdminExperiments']>>,
  'parseAs'
>;
export function postApiV1AdminExperimentsV2(
  client: HommikClient,
  options: PostApiV1AdminExperimentsV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/admin/experiments', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1AdminExperimentsV2',
      method: 'post',
      path: '/api/v1/admin/experiments',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1AdminExperimentsV2Response = Awaited<
  ReturnType<typeof postApiV1AdminExperimentsV2>
>;

export type PostApiV1AdminFeatureFlagsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1AdminFeatureFlags']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1AdminFeatureFlags(
  client: HommikClient,
  options: PostApiV1AdminFeatureFlagsRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/admin/feature-flags', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'postApiV1AdminFeatureFlags', method: 'post', path: '/api/v1/admin/feature-flags' },
    options.signal,
  );
}
export type PostApiV1AdminFeatureFlagsResponse = Awaited<
  ReturnType<typeof postApiV1AdminFeatureFlags>
>;

export type PostApiV1AdminFeatureFlagsV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1AdminFeatureFlags']>>,
  'parseAs'
>;
export function postApiV1AdminFeatureFlagsV2(
  client: HommikClient,
  options: PostApiV1AdminFeatureFlagsV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/admin/feature-flags', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1AdminFeatureFlagsV2',
      method: 'post',
      path: '/api/v1/admin/feature-flags',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1AdminFeatureFlagsV2Response = Awaited<
  ReturnType<typeof postApiV1AdminFeatureFlagsV2>
>;

export type PostApiV1AdminJobsByNameRunsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1AdminJobsByNameRuns']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1AdminJobsByNameRuns(
  client: HommikClient,
  options: PostApiV1AdminJobsByNameRunsRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/admin/jobs/{name}/runs', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'postApiV1AdminJobsByNameRuns', method: 'post', path: '/api/v1/admin/jobs/{name}/runs' },
    options.signal,
  );
}
export type PostApiV1AdminJobsByNameRunsResponse = Awaited<
  ReturnType<typeof postApiV1AdminJobsByNameRuns>
>;

export type PostApiV1AdminJobsByNameRunsV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1AdminJobsByNameRuns']>>,
  'parseAs'
>;
export function postApiV1AdminJobsByNameRunsV2(
  client: HommikClient,
  options: PostApiV1AdminJobsByNameRunsV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/admin/jobs/{name}/runs', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1AdminJobsByNameRunsV2',
      method: 'post',
      path: '/api/v1/admin/jobs/{name}/runs',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1AdminJobsByNameRunsV2Response = Awaited<
  ReturnType<typeof postApiV1AdminJobsByNameRunsV2>
>;

export type PostApiV1AdminReleasesRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1AdminReleases']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1AdminReleases(
  client: HommikClient,
  options: PostApiV1AdminReleasesRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/admin/releases', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'postApiV1AdminReleases', method: 'post', path: '/api/v1/admin/releases' },
    options.signal,
  );
}
export type PostApiV1AdminReleasesResponse = Awaited<ReturnType<typeof postApiV1AdminReleases>>;

export type PostApiV1AdminReleasesV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1AdminReleases']>>,
  'parseAs'
>;
export function postApiV1AdminReleasesV2(
  client: HommikClient,
  options: PostApiV1AdminReleasesV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/admin/releases', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1AdminReleasesV2',
      method: 'post',
      path: '/api/v1/admin/releases',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1AdminReleasesV2Response = Awaited<ReturnType<typeof postApiV1AdminReleasesV2>>;

export type PostApiV1AdminTariffsComponentsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1AdminTariffsComponents']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1AdminTariffsComponents(
  client: HommikClient,
  options: PostApiV1AdminTariffsComponentsRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/admin/tariffs/components', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1AdminTariffsComponents',
      method: 'post',
      path: '/api/v1/admin/tariffs/components',
    },
    options.signal,
  );
}
export type PostApiV1AdminTariffsComponentsResponse = Awaited<
  ReturnType<typeof postApiV1AdminTariffsComponents>
>;

export type PostApiV1AdminTariffsComponentsV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1AdminTariffsComponents']>>,
  'parseAs'
>;
export function postApiV1AdminTariffsComponentsV2(
  client: HommikClient,
  options: PostApiV1AdminTariffsComponentsV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/admin/tariffs/components', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1AdminTariffsComponentsV2',
      method: 'post',
      path: '/api/v1/admin/tariffs/components',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1AdminTariffsComponentsV2Response = Awaited<
  ReturnType<typeof postApiV1AdminTariffsComponentsV2>
>;

export type PostApiV1AdminTariffsComponentsMoneyRequest = Omit<
  FetchOptions<
    WireOperation<operations['postApiV1AdminTariffsComponents'], 'application/vnd.hommik.v2+json'>
  >,
  'parseAs'
>;
export function postApiV1AdminTariffsComponentsMoney(
  client: HommikClient,
  options: PostApiV1AdminTariffsComponentsMoneyRequest,
) {
  return client.execute(
    (signal) =>
      client.rawMoney.POST('/api/v1/admin/tariffs/components', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1AdminTariffsComponentsMoney',
      method: 'post',
      path: '/api/v1/admin/tariffs/components',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1AdminTariffsComponentsMoneyResponse = Awaited<
  ReturnType<typeof postApiV1AdminTariffsComponentsMoney>
>;

export type PostApiV1AdminTariffsNetworkRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1AdminTariffsNetwork']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1AdminTariffsNetwork(
  client: HommikClient,
  options: PostApiV1AdminTariffsNetworkRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/admin/tariffs/network', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'postApiV1AdminTariffsNetwork', method: 'post', path: '/api/v1/admin/tariffs/network' },
    options.signal,
  );
}
export type PostApiV1AdminTariffsNetworkResponse = Awaited<
  ReturnType<typeof postApiV1AdminTariffsNetwork>
>;

export type PostApiV1AdminTariffsNetworkV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1AdminTariffsNetwork']>>,
  'parseAs'
>;
export function postApiV1AdminTariffsNetworkV2(
  client: HommikClient,
  options: PostApiV1AdminTariffsNetworkV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/admin/tariffs/network', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1AdminTariffsNetworkV2',
      method: 'post',
      path: '/api/v1/admin/tariffs/network',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1AdminTariffsNetworkV2Response = Awaited<
  ReturnType<typeof postApiV1AdminTariffsNetworkV2>
>;

export type PostApiV1AdminTariffsNetworkMoneyRequest = Omit<
  FetchOptions<
    WireOperation<operations['postApiV1AdminTariffsNetwork'], 'application/vnd.hommik.v2+json'>
  >,
  'parseAs'
>;
export function postApiV1AdminTariffsNetworkMoney(
  client: HommikClient,
  options: PostApiV1AdminTariffsNetworkMoneyRequest,
) {
  return client.execute(
    (signal) =>
      client.rawMoney.POST('/api/v1/admin/tariffs/network', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1AdminTariffsNetworkMoney',
      method: 'post',
      path: '/api/v1/admin/tariffs/network',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1AdminTariffsNetworkMoneyResponse = Awaited<
  ReturnType<typeof postApiV1AdminTariffsNetworkMoney>
>;

export type PostApiV1AnalyticsEventsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1AnalyticsEvents']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1AnalyticsEvents(
  client: HommikClient,
  options: PostApiV1AnalyticsEventsRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/analytics/events', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'postApiV1AnalyticsEvents', method: 'post', path: '/api/v1/analytics/events' },
    options.signal,
  );
}
export type PostApiV1AnalyticsEventsResponse = Awaited<ReturnType<typeof postApiV1AnalyticsEvents>>;

export type PostApiV1AnalyticsEventsV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1AnalyticsEvents']>>,
  'parseAs'
>;
export function postApiV1AnalyticsEventsV2(
  client: HommikClient,
  options: PostApiV1AnalyticsEventsV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/analytics/events', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1AnalyticsEventsV2',
      method: 'post',
      path: '/api/v1/analytics/events',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1AnalyticsEventsV2Response = Awaited<
  ReturnType<typeof postApiV1AnalyticsEventsV2>
>;

export type PostApiV1AuthForgotRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1AuthForgot']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1AuthForgot(client: HommikClient, options: PostApiV1AuthForgotRequest) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/auth/forgot', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'postApiV1AuthForgot', method: 'post', path: '/api/v1/auth/forgot' },
    options.signal,
  );
}
export type PostApiV1AuthForgotResponse = Awaited<ReturnType<typeof postApiV1AuthForgot>>;

export type PostApiV1AuthForgotV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1AuthForgot']>>,
  'parseAs'
>;
export function postApiV1AuthForgotV2(client: HommikClient, options: PostApiV1AuthForgotV2Request) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/auth/forgot', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'postApiV1AuthForgotV2', method: 'post', path: '/api/v1/auth/forgot', canonical: true },
    options.signal,
  );
}
export type PostApiV1AuthForgotV2Response = Awaited<ReturnType<typeof postApiV1AuthForgotV2>>;

export type PostApiV1AuthLoginRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1AuthLogin']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1AuthLogin(client: HommikClient, options: PostApiV1AuthLoginRequest) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/auth/login', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'postApiV1AuthLogin', method: 'post', path: '/api/v1/auth/login' },
    options.signal,
  );
}
export type PostApiV1AuthLoginResponse = Awaited<ReturnType<typeof postApiV1AuthLogin>>;

export type PostApiV1AuthLoginV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1AuthLogin']>>,
  'parseAs'
>;
export function postApiV1AuthLoginV2(client: HommikClient, options: PostApiV1AuthLoginV2Request) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/auth/login', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'postApiV1AuthLoginV2', method: 'post', path: '/api/v1/auth/login', canonical: true },
    options.signal,
  );
}
export type PostApiV1AuthLoginV2Response = Awaited<ReturnType<typeof postApiV1AuthLoginV2>>;

export type PostApiV1AuthLogoutRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1AuthLogout']>>, 'parseAs'>,
  never
>;
export function postApiV1AuthLogout(
  client: HommikClient,
  options: PostApiV1AuthLogoutRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/auth/logout', {
        ...options,
        signal: requestSignal(signal, options.signal),
      }),
    { id: 'postApiV1AuthLogout', method: 'post', path: '/api/v1/auth/logout' },
    options.signal,
  );
}
export type PostApiV1AuthLogoutResponse = Awaited<ReturnType<typeof postApiV1AuthLogout>>;

export type PostApiV1AuthRegisterRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1AuthRegister']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1AuthRegister(client: HommikClient, options: PostApiV1AuthRegisterRequest) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/auth/register', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'postApiV1AuthRegister', method: 'post', path: '/api/v1/auth/register' },
    options.signal,
  );
}
export type PostApiV1AuthRegisterResponse = Awaited<ReturnType<typeof postApiV1AuthRegister>>;

export type PostApiV1AuthRegisterV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1AuthRegister']>>,
  'parseAs'
>;
export function postApiV1AuthRegisterV2(
  client: HommikClient,
  options: PostApiV1AuthRegisterV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/auth/register', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1AuthRegisterV2',
      method: 'post',
      path: '/api/v1/auth/register',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1AuthRegisterV2Response = Awaited<ReturnType<typeof postApiV1AuthRegisterV2>>;

export type PostApiV1AuthResendVerificationRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1AuthResendVerification']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1AuthResendVerification(
  client: HommikClient,
  options: PostApiV1AuthResendVerificationRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/auth/resend-verification', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1AuthResendVerification',
      method: 'post',
      path: '/api/v1/auth/resend-verification',
    },
    options.signal,
  );
}
export type PostApiV1AuthResendVerificationResponse = Awaited<
  ReturnType<typeof postApiV1AuthResendVerification>
>;

export type PostApiV1AuthResendVerificationV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1AuthResendVerification']>>,
  'parseAs'
>;
export function postApiV1AuthResendVerificationV2(
  client: HommikClient,
  options: PostApiV1AuthResendVerificationV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/auth/resend-verification', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1AuthResendVerificationV2',
      method: 'post',
      path: '/api/v1/auth/resend-verification',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1AuthResendVerificationV2Response = Awaited<
  ReturnType<typeof postApiV1AuthResendVerificationV2>
>;

export type PostApiV1AuthResetRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1AuthReset']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1AuthReset(client: HommikClient, options: PostApiV1AuthResetRequest) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/auth/reset', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'postApiV1AuthReset', method: 'post', path: '/api/v1/auth/reset' },
    options.signal,
  );
}
export type PostApiV1AuthResetResponse = Awaited<ReturnType<typeof postApiV1AuthReset>>;

export type PostApiV1AuthResetV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1AuthReset']>>,
  'parseAs'
>;
export function postApiV1AuthResetV2(client: HommikClient, options: PostApiV1AuthResetV2Request) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/auth/reset', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'postApiV1AuthResetV2', method: 'post', path: '/api/v1/auth/reset', canonical: true },
    options.signal,
  );
}
export type PostApiV1AuthResetV2Response = Awaited<ReturnType<typeof postApiV1AuthResetV2>>;

export type PostApiV1AuthVerifyEmailRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1AuthVerifyEmail']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1AuthVerifyEmail(
  client: HommikClient,
  options: PostApiV1AuthVerifyEmailRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/auth/verify-email', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'postApiV1AuthVerifyEmail', method: 'post', path: '/api/v1/auth/verify-email' },
    options.signal,
  );
}
export type PostApiV1AuthVerifyEmailResponse = Awaited<ReturnType<typeof postApiV1AuthVerifyEmail>>;

export type PostApiV1AuthVerifyEmailV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1AuthVerifyEmail']>>,
  'parseAs'
>;
export function postApiV1AuthVerifyEmailV2(
  client: HommikClient,
  options: PostApiV1AuthVerifyEmailV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/auth/verify-email', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1AuthVerifyEmailV2',
      method: 'post',
      path: '/api/v1/auth/verify-email',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1AuthVerifyEmailV2Response = Awaited<
  ReturnType<typeof postApiV1AuthVerifyEmailV2>
>;

export type PostApiV1ClientErrorsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1ClientErrors']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1ClientErrors(client: HommikClient, options: PostApiV1ClientErrorsRequest) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/client-errors', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'postApiV1ClientErrors', method: 'post', path: '/api/v1/client-errors' },
    options.signal,
  );
}
export type PostApiV1ClientErrorsResponse = Awaited<ReturnType<typeof postApiV1ClientErrors>>;

export type PostApiV1ClientErrorsV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1ClientErrors']>>,
  'parseAs'
>;
export function postApiV1ClientErrorsV2(
  client: HommikClient,
  options: PostApiV1ClientErrorsV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/client-errors', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1ClientErrorsV2',
      method: 'post',
      path: '/api/v1/client-errors',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1ClientErrorsV2Response = Awaited<ReturnType<typeof postApiV1ClientErrorsV2>>;

export type PostApiV1DevicesByIdActionsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1DevicesByIdActions']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1DevicesByIdActions(
  client: HommikClient,
  options: PostApiV1DevicesByIdActionsRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/devices/{id}/actions', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'postApiV1DevicesByIdActions', method: 'post', path: '/api/v1/devices/{id}/actions' },
    options.signal,
  );
}
export type PostApiV1DevicesByIdActionsResponse = Awaited<
  ReturnType<typeof postApiV1DevicesByIdActions>
>;

export type PostApiV1DevicesByIdActionsV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1DevicesByIdActions']>>,
  'parseAs'
>;
export function postApiV1DevicesByIdActionsV2(
  client: HommikClient,
  options: PostApiV1DevicesByIdActionsV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/devices/{id}/actions', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1DevicesByIdActionsV2',
      method: 'post',
      path: '/api/v1/devices/{id}/actions',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1DevicesByIdActionsV2Response = Awaited<
  ReturnType<typeof postApiV1DevicesByIdActionsV2>
>;

export type PostApiV1DevicesByIdActionsByActionIdAckRequest = LegacyRequest<
  Omit<
    FetchOptions<WireOperation<operations['postApiV1DevicesByIdActionsByActionIdAck']>>,
    'parseAs'
  >,
  'lang' | 'tz'
>;
export function postApiV1DevicesByIdActionsByActionIdAck(
  client: HommikClient,
  options: PostApiV1DevicesByIdActionsByActionIdAckRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/devices/{id}/actions/{actionId}/ack', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1DevicesByIdActionsByActionIdAck',
      method: 'post',
      path: '/api/v1/devices/{id}/actions/{actionId}/ack',
    },
    options.signal,
  );
}
export type PostApiV1DevicesByIdActionsByActionIdAckResponse = Awaited<
  ReturnType<typeof postApiV1DevicesByIdActionsByActionIdAck>
>;

export type PostApiV1DevicesByIdActionsByActionIdAckV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1DevicesByIdActionsByActionIdAck']>>,
  'parseAs'
>;
export function postApiV1DevicesByIdActionsByActionIdAckV2(
  client: HommikClient,
  options: PostApiV1DevicesByIdActionsByActionIdAckV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/devices/{id}/actions/{actionId}/ack', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1DevicesByIdActionsByActionIdAckV2',
      method: 'post',
      path: '/api/v1/devices/{id}/actions/{actionId}/ack',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1DevicesByIdActionsByActionIdAckV2Response = Awaited<
  ReturnType<typeof postApiV1DevicesByIdActionsByActionIdAckV2>
>;

export type PostApiV1DevicesByIdAnalyticsEventsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1DevicesByIdAnalyticsEvents']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1DevicesByIdAnalyticsEvents(
  client: HommikClient,
  options: PostApiV1DevicesByIdAnalyticsEventsRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/devices/{id}/analytics/events', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1DevicesByIdAnalyticsEvents',
      method: 'post',
      path: '/api/v1/devices/{id}/analytics/events',
    },
    options.signal,
  );
}
export type PostApiV1DevicesByIdAnalyticsEventsResponse = Awaited<
  ReturnType<typeof postApiV1DevicesByIdAnalyticsEvents>
>;

export type PostApiV1DevicesByIdAnalyticsEventsV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1DevicesByIdAnalyticsEvents']>>,
  'parseAs'
>;
export function postApiV1DevicesByIdAnalyticsEventsV2(
  client: HommikClient,
  options: PostApiV1DevicesByIdAnalyticsEventsV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/devices/{id}/analytics/events', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1DevicesByIdAnalyticsEventsV2',
      method: 'post',
      path: '/api/v1/devices/{id}/analytics/events',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1DevicesByIdAnalyticsEventsV2Response = Awaited<
  ReturnType<typeof postApiV1DevicesByIdAnalyticsEventsV2>
>;

export type PostApiV1DevicesByIdAutomationsByRuleIdOverrideRequest = LegacyRequest<
  Omit<
    FetchOptions<WireOperation<operations['postApiV1DevicesByIdAutomationsByRuleIdOverride']>>,
    'parseAs'
  >,
  'lang' | 'tz'
>;
export function postApiV1DevicesByIdAutomationsByRuleIdOverride(
  client: HommikClient,
  options: PostApiV1DevicesByIdAutomationsByRuleIdOverrideRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/devices/{id}/automations/{ruleId}/override', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1DevicesByIdAutomationsByRuleIdOverride',
      method: 'post',
      path: '/api/v1/devices/{id}/automations/{ruleId}/override',
    },
    options.signal,
  );
}
export type PostApiV1DevicesByIdAutomationsByRuleIdOverrideResponse = Awaited<
  ReturnType<typeof postApiV1DevicesByIdAutomationsByRuleIdOverride>
>;

export type PostApiV1DevicesByIdAutomationsByRuleIdOverrideV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1DevicesByIdAutomationsByRuleIdOverride']>>,
  'parseAs'
>;
export function postApiV1DevicesByIdAutomationsByRuleIdOverrideV2(
  client: HommikClient,
  options: PostApiV1DevicesByIdAutomationsByRuleIdOverrideV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/devices/{id}/automations/{ruleId}/override', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1DevicesByIdAutomationsByRuleIdOverrideV2',
      method: 'post',
      path: '/api/v1/devices/{id}/automations/{ruleId}/override',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1DevicesByIdAutomationsByRuleIdOverrideV2Response = Awaited<
  ReturnType<typeof postApiV1DevicesByIdAutomationsByRuleIdOverrideV2>
>;

export type PostApiV1DevicesByIdCoverageRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1DevicesByIdCoverage']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1DevicesByIdCoverage(
  client: HommikClient,
  options: PostApiV1DevicesByIdCoverageRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/devices/{id}/coverage', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'postApiV1DevicesByIdCoverage', method: 'post', path: '/api/v1/devices/{id}/coverage' },
    options.signal,
  );
}
export type PostApiV1DevicesByIdCoverageResponse = Awaited<
  ReturnType<typeof postApiV1DevicesByIdCoverage>
>;

export type PostApiV1DevicesByIdCoverageV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1DevicesByIdCoverage']>>,
  'parseAs'
>;
export function postApiV1DevicesByIdCoverageV2(
  client: HommikClient,
  options: PostApiV1DevicesByIdCoverageV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/devices/{id}/coverage', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1DevicesByIdCoverageV2',
      method: 'post',
      path: '/api/v1/devices/{id}/coverage',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1DevicesByIdCoverageV2Response = Awaited<
  ReturnType<typeof postApiV1DevicesByIdCoverageV2>
>;

export type PostApiV1DevicesByIdEventsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1DevicesByIdEvents']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1DevicesByIdEvents(
  client: HommikClient,
  options: PostApiV1DevicesByIdEventsRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/devices/{id}/events', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'postApiV1DevicesByIdEvents', method: 'post', path: '/api/v1/devices/{id}/events' },
    options.signal,
  );
}
export type PostApiV1DevicesByIdEventsResponse = Awaited<
  ReturnType<typeof postApiV1DevicesByIdEvents>
>;

export type PostApiV1DevicesByIdEventsV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1DevicesByIdEvents']>>,
  'parseAs'
>;
export function postApiV1DevicesByIdEventsV2(
  client: HommikClient,
  options: PostApiV1DevicesByIdEventsV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/devices/{id}/events', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1DevicesByIdEventsV2',
      method: 'post',
      path: '/api/v1/devices/{id}/events',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1DevicesByIdEventsV2Response = Awaited<
  ReturnType<typeof postApiV1DevicesByIdEventsV2>
>;

export type PostApiV1DevicesByIdExperimentsByExperimentIdEventsRequest = LegacyRequest<
  Omit<
    FetchOptions<WireOperation<operations['postApiV1DevicesByIdExperimentsByExperimentIdEvents']>>,
    'parseAs'
  >,
  'lang' | 'tz'
>;
export function postApiV1DevicesByIdExperimentsByExperimentIdEvents(
  client: HommikClient,
  options: PostApiV1DevicesByIdExperimentsByExperimentIdEventsRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/devices/{id}/experiments/{experimentId}/events', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1DevicesByIdExperimentsByExperimentIdEvents',
      method: 'post',
      path: '/api/v1/devices/{id}/experiments/{experimentId}/events',
    },
    options.signal,
  );
}
export type PostApiV1DevicesByIdExperimentsByExperimentIdEventsResponse = Awaited<
  ReturnType<typeof postApiV1DevicesByIdExperimentsByExperimentIdEvents>
>;

export type PostApiV1DevicesByIdExperimentsByExperimentIdEventsV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1DevicesByIdExperimentsByExperimentIdEvents']>>,
  'parseAs'
>;
export function postApiV1DevicesByIdExperimentsByExperimentIdEventsV2(
  client: HommikClient,
  options: PostApiV1DevicesByIdExperimentsByExperimentIdEventsV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/devices/{id}/experiments/{experimentId}/events', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1DevicesByIdExperimentsByExperimentIdEventsV2',
      method: 'post',
      path: '/api/v1/devices/{id}/experiments/{experimentId}/events',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1DevicesByIdExperimentsByExperimentIdEventsV2Response = Awaited<
  ReturnType<typeof postApiV1DevicesByIdExperimentsByExperimentIdEventsV2>
>;

export type PostApiV1DevicesByIdFeedbackRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1DevicesByIdFeedback']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1DevicesByIdFeedback(
  client: HommikClient,
  options: PostApiV1DevicesByIdFeedbackRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/devices/{id}/feedback', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'postApiV1DevicesByIdFeedback', method: 'post', path: '/api/v1/devices/{id}/feedback' },
    options.signal,
  );
}
export type PostApiV1DevicesByIdFeedbackResponse = Awaited<
  ReturnType<typeof postApiV1DevicesByIdFeedback>
>;

export type PostApiV1DevicesByIdFeedbackV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1DevicesByIdFeedback']>>,
  'parseAs'
>;
export function postApiV1DevicesByIdFeedbackV2(
  client: HommikClient,
  options: PostApiV1DevicesByIdFeedbackV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/devices/{id}/feedback', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1DevicesByIdFeedbackV2',
      method: 'post',
      path: '/api/v1/devices/{id}/feedback',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1DevicesByIdFeedbackV2Response = Awaited<
  ReturnType<typeof postApiV1DevicesByIdFeedbackV2>
>;

export type PostApiV1DevicesByIdFeedbackMoneyRequest = Omit<
  FetchOptions<
    WireOperation<operations['postApiV1DevicesByIdFeedback'], 'application/vnd.hommik.v2+json'>
  >,
  'parseAs'
>;
export function postApiV1DevicesByIdFeedbackMoney(
  client: HommikClient,
  options: PostApiV1DevicesByIdFeedbackMoneyRequest,
) {
  return client.execute(
    (signal) =>
      client.rawMoney.POST('/api/v1/devices/{id}/feedback', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1DevicesByIdFeedbackMoney',
      method: 'post',
      path: '/api/v1/devices/{id}/feedback',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1DevicesByIdFeedbackMoneyResponse = Awaited<
  ReturnType<typeof postApiV1DevicesByIdFeedbackMoney>
>;

export type PostApiV1DevicesByIdHeartbeatRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1DevicesByIdHeartbeat']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1DevicesByIdHeartbeat(
  client: HommikClient,
  options: PostApiV1DevicesByIdHeartbeatRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/devices/{id}/heartbeat', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'postApiV1DevicesByIdHeartbeat', method: 'post', path: '/api/v1/devices/{id}/heartbeat' },
    options.signal,
  );
}
export type PostApiV1DevicesByIdHeartbeatResponse = Awaited<
  ReturnType<typeof postApiV1DevicesByIdHeartbeat>
>;

export type PostApiV1DevicesByIdHeartbeatV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1DevicesByIdHeartbeat']>>,
  'parseAs'
>;
export function postApiV1DevicesByIdHeartbeatV2(
  client: HommikClient,
  options: PostApiV1DevicesByIdHeartbeatV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/devices/{id}/heartbeat', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1DevicesByIdHeartbeatV2',
      method: 'post',
      path: '/api/v1/devices/{id}/heartbeat',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1DevicesByIdHeartbeatV2Response = Awaited<
  ReturnType<typeof postApiV1DevicesByIdHeartbeatV2>
>;

export type PostApiV1DevicesByIdHomeActionsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1DevicesByIdHomeActions']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1DevicesByIdHomeActions(
  client: HommikClient,
  options: PostApiV1DevicesByIdHomeActionsRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/devices/{id}/home/actions', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1DevicesByIdHomeActions',
      method: 'post',
      path: '/api/v1/devices/{id}/home/actions',
    },
    options.signal,
  );
}
export type PostApiV1DevicesByIdHomeActionsResponse = Awaited<
  ReturnType<typeof postApiV1DevicesByIdHomeActions>
>;

export type PostApiV1DevicesByIdHomeActionsV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1DevicesByIdHomeActions']>>,
  'parseAs'
>;
export function postApiV1DevicesByIdHomeActionsV2(
  client: HommikClient,
  options: PostApiV1DevicesByIdHomeActionsV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/devices/{id}/home/actions', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1DevicesByIdHomeActionsV2',
      method: 'post',
      path: '/api/v1/devices/{id}/home/actions',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1DevicesByIdHomeActionsV2Response = Awaited<
  ReturnType<typeof postApiV1DevicesByIdHomeActionsV2>
>;

export type PostApiV1DevicesByIdHomeCommandsByCommandIdResultRequest = LegacyRequest<
  Omit<
    FetchOptions<WireOperation<operations['postApiV1DevicesByIdHomeCommandsByCommandIdResult']>>,
    'parseAs'
  >,
  never
>;
export function postApiV1DevicesByIdHomeCommandsByCommandIdResult(
  client: HommikClient,
  options: PostApiV1DevicesByIdHomeCommandsByCommandIdResultRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/devices/{id}/home-commands/{commandId}/result', {
        ...options,
        signal: requestSignal(signal, options.signal),
      }),
    {
      id: 'postApiV1DevicesByIdHomeCommandsByCommandIdResult',
      method: 'post',
      path: '/api/v1/devices/{id}/home-commands/{commandId}/result',
    },
    options.signal,
  );
}
export type PostApiV1DevicesByIdHomeCommandsByCommandIdResultResponse = Awaited<
  ReturnType<typeof postApiV1DevicesByIdHomeCommandsByCommandIdResult>
>;

export type PostApiV1DevicesByIdHomeCommandsClaimRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1DevicesByIdHomeCommandsClaim']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1DevicesByIdHomeCommandsClaim(
  client: HommikClient,
  options: PostApiV1DevicesByIdHomeCommandsClaimRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/devices/{id}/home-commands/claim', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1DevicesByIdHomeCommandsClaim',
      method: 'post',
      path: '/api/v1/devices/{id}/home-commands/claim',
    },
    options.signal,
  );
}
export type PostApiV1DevicesByIdHomeCommandsClaimResponse = Awaited<
  ReturnType<typeof postApiV1DevicesByIdHomeCommandsClaim>
>;

export type PostApiV1DevicesByIdHomeCommandsClaimV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1DevicesByIdHomeCommandsClaim']>>,
  'parseAs'
>;
export function postApiV1DevicesByIdHomeCommandsClaimV2(
  client: HommikClient,
  options: PostApiV1DevicesByIdHomeCommandsClaimV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/devices/{id}/home-commands/claim', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1DevicesByIdHomeCommandsClaimV2',
      method: 'post',
      path: '/api/v1/devices/{id}/home-commands/claim',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1DevicesByIdHomeCommandsClaimV2Response = Awaited<
  ReturnType<typeof postApiV1DevicesByIdHomeCommandsClaimV2>
>;

export type PostApiV1DevicesByIdHouseholdActionsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1DevicesByIdHouseholdActions']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1DevicesByIdHouseholdActions(
  client: HommikClient,
  options: PostApiV1DevicesByIdHouseholdActionsRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/devices/{id}/household/actions', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1DevicesByIdHouseholdActions',
      method: 'post',
      path: '/api/v1/devices/{id}/household/actions',
    },
    options.signal,
  );
}
export type PostApiV1DevicesByIdHouseholdActionsResponse = Awaited<
  ReturnType<typeof postApiV1DevicesByIdHouseholdActions>
>;

export type PostApiV1DevicesByIdHouseholdActionsV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1DevicesByIdHouseholdActions']>>,
  'parseAs'
>;
export function postApiV1DevicesByIdHouseholdActionsV2(
  client: HommikClient,
  options: PostApiV1DevicesByIdHouseholdActionsV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/devices/{id}/household/actions', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1DevicesByIdHouseholdActionsV2',
      method: 'post',
      path: '/api/v1/devices/{id}/household/actions',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1DevicesByIdHouseholdActionsV2Response = Awaited<
  ReturnType<typeof postApiV1DevicesByIdHouseholdActionsV2>
>;

export type PostApiV1DevicesByIdImagesByImageIdUrlRequest = LegacyRequest<
  Omit<
    FetchOptions<WireOperation<operations['postApiV1DevicesByIdImagesByImageIdUrl']>>,
    'parseAs'
  >,
  'lang' | 'tz'
>;
export function postApiV1DevicesByIdImagesByImageIdUrl(
  client: HommikClient,
  options: PostApiV1DevicesByIdImagesByImageIdUrlRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/devices/{id}/images/{imageId}/url', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1DevicesByIdImagesByImageIdUrl',
      method: 'post',
      path: '/api/v1/devices/{id}/images/{imageId}/url',
    },
    options.signal,
  );
}
export type PostApiV1DevicesByIdImagesByImageIdUrlResponse = Awaited<
  ReturnType<typeof postApiV1DevicesByIdImagesByImageIdUrl>
>;

export type PostApiV1DevicesByIdImagesByImageIdUrlV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1DevicesByIdImagesByImageIdUrl']>>,
  'parseAs'
>;
export function postApiV1DevicesByIdImagesByImageIdUrlV2(
  client: HommikClient,
  options: PostApiV1DevicesByIdImagesByImageIdUrlV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/devices/{id}/images/{imageId}/url', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1DevicesByIdImagesByImageIdUrlV2',
      method: 'post',
      path: '/api/v1/devices/{id}/images/{imageId}/url',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1DevicesByIdImagesByImageIdUrlV2Response = Awaited<
  ReturnType<typeof postApiV1DevicesByIdImagesByImageIdUrlV2>
>;

export type PostApiV1DevicesByIdLogRequestsByRequestIdResultRequest = LegacyRequest<
  Omit<
    FetchOptions<WireOperation<operations['postApiV1DevicesByIdLogRequestsByRequestIdResult']>>,
    'parseAs'
  >,
  'lang' | 'tz'
>;
export function postApiV1DevicesByIdLogRequestsByRequestIdResult(
  client: HommikClient,
  options: PostApiV1DevicesByIdLogRequestsByRequestIdResultRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/devices/{id}/log-requests/{requestId}/result', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1DevicesByIdLogRequestsByRequestIdResult',
      method: 'post',
      path: '/api/v1/devices/{id}/log-requests/{requestId}/result',
    },
    options.signal,
  );
}
export type PostApiV1DevicesByIdLogRequestsByRequestIdResultResponse = Awaited<
  ReturnType<typeof postApiV1DevicesByIdLogRequestsByRequestIdResult>
>;

export type PostApiV1DevicesByIdLogRequestsByRequestIdResultV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1DevicesByIdLogRequestsByRequestIdResult']>>,
  'parseAs'
>;
export function postApiV1DevicesByIdLogRequestsByRequestIdResultV2(
  client: HommikClient,
  options: PostApiV1DevicesByIdLogRequestsByRequestIdResultV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/devices/{id}/log-requests/{requestId}/result', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1DevicesByIdLogRequestsByRequestIdResultV2',
      method: 'post',
      path: '/api/v1/devices/{id}/log-requests/{requestId}/result',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1DevicesByIdLogRequestsByRequestIdResultV2Response = Awaited<
  ReturnType<typeof postApiV1DevicesByIdLogRequestsByRequestIdResultV2>
>;

export type PostApiV1DevicesByIdNarrationRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1DevicesByIdNarration']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1DevicesByIdNarration(
  client: HommikClient,
  options: PostApiV1DevicesByIdNarrationRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/devices/{id}/narration', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'postApiV1DevicesByIdNarration', method: 'post', path: '/api/v1/devices/{id}/narration' },
    options.signal,
  );
}
export type PostApiV1DevicesByIdNarrationResponse = Awaited<
  ReturnType<typeof postApiV1DevicesByIdNarration>
>;

export type PostApiV1DevicesByIdNarrationV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1DevicesByIdNarration']>>,
  'parseAs'
>;
export function postApiV1DevicesByIdNarrationV2(
  client: HommikClient,
  options: PostApiV1DevicesByIdNarrationV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/devices/{id}/narration', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1DevicesByIdNarrationV2',
      method: 'post',
      path: '/api/v1/devices/{id}/narration',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1DevicesByIdNarrationV2Response = Awaited<
  ReturnType<typeof postApiV1DevicesByIdNarrationV2>
>;

export type PostApiV1DevicesByIdNowShowingRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1DevicesByIdNowShowing']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1DevicesByIdNowShowing(
  client: HommikClient,
  options: PostApiV1DevicesByIdNowShowingRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/devices/{id}/now-showing', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1DevicesByIdNowShowing',
      method: 'post',
      path: '/api/v1/devices/{id}/now-showing',
    },
    options.signal,
  );
}
export type PostApiV1DevicesByIdNowShowingResponse = Awaited<
  ReturnType<typeof postApiV1DevicesByIdNowShowing>
>;

export type PostApiV1DevicesByIdNowShowingV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1DevicesByIdNowShowing']>>,
  'parseAs'
>;
export function postApiV1DevicesByIdNowShowingV2(
  client: HommikClient,
  options: PostApiV1DevicesByIdNowShowingV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/devices/{id}/now-showing', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1DevicesByIdNowShowingV2',
      method: 'post',
      path: '/api/v1/devices/{id}/now-showing',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1DevicesByIdNowShowingV2Response = Awaited<
  ReturnType<typeof postApiV1DevicesByIdNowShowingV2>
>;

export type PostApiV1DevicesByIdReleasesByReleaseIdSeenRequest = LegacyRequest<
  Omit<
    FetchOptions<WireOperation<operations['postApiV1DevicesByIdReleasesByReleaseIdSeen']>>,
    'parseAs'
  >,
  never
>;
export function postApiV1DevicesByIdReleasesByReleaseIdSeen(
  client: HommikClient,
  options: PostApiV1DevicesByIdReleasesByReleaseIdSeenRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/devices/{id}/releases/{releaseId}/seen', {
        ...options,
        signal: requestSignal(signal, options.signal),
      }),
    {
      id: 'postApiV1DevicesByIdReleasesByReleaseIdSeen',
      method: 'post',
      path: '/api/v1/devices/{id}/releases/{releaseId}/seen',
    },
    options.signal,
  );
}
export type PostApiV1DevicesByIdReleasesByReleaseIdSeenResponse = Awaited<
  ReturnType<typeof postApiV1DevicesByIdReleasesByReleaseIdSeen>
>;

export type PostApiV1DevicesByIdRotationByTrialIdAckRequest = LegacyRequest<
  Omit<
    FetchOptions<WireOperation<operations['postApiV1DevicesByIdRotationByTrialIdAck']>>,
    'parseAs'
  >,
  'lang' | 'tz'
>;
export function postApiV1DevicesByIdRotationByTrialIdAck(
  client: HommikClient,
  options: PostApiV1DevicesByIdRotationByTrialIdAckRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/devices/{id}/rotation/{trialId}/ack', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1DevicesByIdRotationByTrialIdAck',
      method: 'post',
      path: '/api/v1/devices/{id}/rotation/{trialId}/ack',
    },
    options.signal,
  );
}
export type PostApiV1DevicesByIdRotationByTrialIdAckResponse = Awaited<
  ReturnType<typeof postApiV1DevicesByIdRotationByTrialIdAck>
>;

export type PostApiV1DevicesByIdRotationByTrialIdAckV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1DevicesByIdRotationByTrialIdAck']>>,
  'parseAs'
>;
export function postApiV1DevicesByIdRotationByTrialIdAckV2(
  client: HommikClient,
  options: PostApiV1DevicesByIdRotationByTrialIdAckV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/devices/{id}/rotation/{trialId}/ack', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1DevicesByIdRotationByTrialIdAckV2',
      method: 'post',
      path: '/api/v1/devices/{id}/rotation/{trialId}/ack',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1DevicesByIdRotationByTrialIdAckV2Response = Awaited<
  ReturnType<typeof postApiV1DevicesByIdRotationByTrialIdAckV2>
>;

export type PostApiV1DevicesByIdSetupCredentialRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1DevicesByIdSetupCredential']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1DevicesByIdSetupCredential(
  client: HommikClient,
  options: PostApiV1DevicesByIdSetupCredentialRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/devices/{id}/setup-credential', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1DevicesByIdSetupCredential',
      method: 'post',
      path: '/api/v1/devices/{id}/setup-credential',
    },
    options.signal,
  );
}
export type PostApiV1DevicesByIdSetupCredentialResponse = Awaited<
  ReturnType<typeof postApiV1DevicesByIdSetupCredential>
>;

export type PostApiV1DevicesByIdSetupCredentialV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1DevicesByIdSetupCredential']>>,
  'parseAs'
>;
export function postApiV1DevicesByIdSetupCredentialV2(
  client: HommikClient,
  options: PostApiV1DevicesByIdSetupCredentialV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/devices/{id}/setup-credential', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1DevicesByIdSetupCredentialV2',
      method: 'post',
      path: '/api/v1/devices/{id}/setup-credential',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1DevicesByIdSetupCredentialV2Response = Awaited<
  ReturnType<typeof postApiV1DevicesByIdSetupCredentialV2>
>;

export type PostApiV1DevicesByIdSetupSessionRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1DevicesByIdSetupSession']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1DevicesByIdSetupSession(
  client: HommikClient,
  options: PostApiV1DevicesByIdSetupSessionRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/devices/{id}/setup-session', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1DevicesByIdSetupSession',
      method: 'post',
      path: '/api/v1/devices/{id}/setup-session',
    },
    options.signal,
  );
}
export type PostApiV1DevicesByIdSetupSessionResponse = Awaited<
  ReturnType<typeof postApiV1DevicesByIdSetupSession>
>;

export type PostApiV1DevicesByIdSetupSessionV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1DevicesByIdSetupSession']>>,
  'parseAs'
>;
export function postApiV1DevicesByIdSetupSessionV2(
  client: HommikClient,
  options: PostApiV1DevicesByIdSetupSessionV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/devices/{id}/setup-session', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1DevicesByIdSetupSessionV2',
      method: 'post',
      path: '/api/v1/devices/{id}/setup-session',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1DevicesByIdSetupSessionV2Response = Awaited<
  ReturnType<typeof postApiV1DevicesByIdSetupSessionV2>
>;

export type PostApiV1DevicesByIdStorySummaryRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1DevicesByIdStorySummary']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1DevicesByIdStorySummary(
  client: HommikClient,
  options: PostApiV1DevicesByIdStorySummaryRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/devices/{id}/story-summary', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1DevicesByIdStorySummary',
      method: 'post',
      path: '/api/v1/devices/{id}/story-summary',
    },
    options.signal,
  );
}
export type PostApiV1DevicesByIdStorySummaryResponse = Awaited<
  ReturnType<typeof postApiV1DevicesByIdStorySummary>
>;

export type PostApiV1DevicesByIdStorySummaryV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1DevicesByIdStorySummary']>>,
  'parseAs'
>;
export function postApiV1DevicesByIdStorySummaryV2(
  client: HommikClient,
  options: PostApiV1DevicesByIdStorySummaryV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/devices/{id}/story-summary', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1DevicesByIdStorySummaryV2',
      method: 'post',
      path: '/api/v1/devices/{id}/story-summary',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1DevicesByIdStorySummaryV2Response = Awaited<
  ReturnType<typeof postApiV1DevicesByIdStorySummaryV2>
>;

export type PostApiV1DevicesByIdTranslationsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1DevicesByIdTranslations']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1DevicesByIdTranslations(
  client: HommikClient,
  options: PostApiV1DevicesByIdTranslationsRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/devices/{id}/translations', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1DevicesByIdTranslations',
      method: 'post',
      path: '/api/v1/devices/{id}/translations',
    },
    options.signal,
  );
}
export type PostApiV1DevicesByIdTranslationsResponse = Awaited<
  ReturnType<typeof postApiV1DevicesByIdTranslations>
>;

export type PostApiV1DevicesByIdTranslationsV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1DevicesByIdTranslations']>>,
  'parseAs'
>;
export function postApiV1DevicesByIdTranslationsV2(
  client: HommikClient,
  options: PostApiV1DevicesByIdTranslationsV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/devices/{id}/translations', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1DevicesByIdTranslationsV2',
      method: 'post',
      path: '/api/v1/devices/{id}/translations',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1DevicesByIdTranslationsV2Response = Awaited<
  ReturnType<typeof postApiV1DevicesByIdTranslationsV2>
>;

export type PostApiV1DevicesPairRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1DevicesPair']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1DevicesPair(client: HommikClient, options: PostApiV1DevicesPairRequest) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/devices/pair', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'postApiV1DevicesPair', method: 'post', path: '/api/v1/devices/pair' },
    options.signal,
  );
}
export type PostApiV1DevicesPairResponse = Awaited<ReturnType<typeof postApiV1DevicesPair>>;

export type PostApiV1DevicesPairV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1DevicesPair']>>,
  'parseAs'
>;
export function postApiV1DevicesPairV2(
  client: HommikClient,
  options: PostApiV1DevicesPairV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/devices/pair', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'postApiV1DevicesPairV2', method: 'post', path: '/api/v1/devices/pair', canonical: true },
    options.signal,
  );
}
export type PostApiV1DevicesPairV2Response = Awaited<ReturnType<typeof postApiV1DevicesPairV2>>;

export type PostApiV1DevicesPairingCodeRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1DevicesPairingCode']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1DevicesPairingCode(
  client: HommikClient,
  options: PostApiV1DevicesPairingCodeRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/devices/pairing-code', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'postApiV1DevicesPairingCode', method: 'post', path: '/api/v1/devices/pairing-code' },
    options.signal,
  );
}
export type PostApiV1DevicesPairingCodeResponse = Awaited<
  ReturnType<typeof postApiV1DevicesPairingCode>
>;

export type PostApiV1DevicesPairingCodeV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1DevicesPairingCode']>>,
  'parseAs'
>;
export function postApiV1DevicesPairingCodeV2(
  client: HommikClient,
  options: PostApiV1DevicesPairingCodeV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/devices/pairing-code', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1DevicesPairingCodeV2',
      method: 'post',
      path: '/api/v1/devices/pairing-code',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1DevicesPairingCodeV2Response = Awaited<
  ReturnType<typeof postApiV1DevicesPairingCodeV2>
>;

export type PostApiV1DevicesRegisterRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1DevicesRegister']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1DevicesRegister(
  client: HommikClient,
  options: PostApiV1DevicesRegisterRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/devices/register', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'postApiV1DevicesRegister', method: 'post', path: '/api/v1/devices/register' },
    options.signal,
  );
}
export type PostApiV1DevicesRegisterResponse = Awaited<ReturnType<typeof postApiV1DevicesRegister>>;

export type PostApiV1DevicesRegisterV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1DevicesRegister']>>,
  'parseAs'
>;
export function postApiV1DevicesRegisterV2(
  client: HommikClient,
  options: PostApiV1DevicesRegisterV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/devices/register', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1DevicesRegisterV2',
      method: 'post',
      path: '/api/v1/devices/register',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1DevicesRegisterV2Response = Awaited<
  ReturnType<typeof postApiV1DevicesRegisterV2>
>;

export type PostApiV1EmailBouncesRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1EmailBounces']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1EmailBounces(client: HommikClient, options: PostApiV1EmailBouncesRequest) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/email/bounces', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'postApiV1EmailBounces', method: 'post', path: '/api/v1/email/bounces' },
    options.signal,
  );
}
export type PostApiV1EmailBouncesResponse = Awaited<ReturnType<typeof postApiV1EmailBounces>>;

export type PostApiV1EmailBouncesV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1EmailBounces']>>,
  'parseAs'
>;
export function postApiV1EmailBouncesV2(
  client: HommikClient,
  options: PostApiV1EmailBouncesV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/email/bounces', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1EmailBouncesV2',
      method: 'post',
      path: '/api/v1/email/bounces',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1EmailBouncesV2Response = Awaited<ReturnType<typeof postApiV1EmailBouncesV2>>;

export type PostApiV1EmailUnsubscribeRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1EmailUnsubscribe']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1EmailUnsubscribe(
  client: HommikClient,
  options: PostApiV1EmailUnsubscribeRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/email/unsubscribe', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'postApiV1EmailUnsubscribe', method: 'post', path: '/api/v1/email/unsubscribe' },
    options.signal,
  );
}
export type PostApiV1EmailUnsubscribeResponse = Awaited<
  ReturnType<typeof postApiV1EmailUnsubscribe>
>;

export type PostApiV1EmailUnsubscribeV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1EmailUnsubscribe']>>,
  'parseAs'
>;
export function postApiV1EmailUnsubscribeV2(
  client: HommikClient,
  options: PostApiV1EmailUnsubscribeV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/email/unsubscribe', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1EmailUnsubscribeV2',
      method: 'post',
      path: '/api/v1/email/unsubscribe',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1EmailUnsubscribeV2Response = Awaited<
  ReturnType<typeof postApiV1EmailUnsubscribeV2>
>;

export type PostApiV1HouseholdsByIdInvitesRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1HouseholdsByIdInvites']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1HouseholdsByIdInvites(
  client: HommikClient,
  options: PostApiV1HouseholdsByIdInvitesRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/households/{id}/invites', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1HouseholdsByIdInvites',
      method: 'post',
      path: '/api/v1/households/{id}/invites',
    },
    options.signal,
  );
}
export type PostApiV1HouseholdsByIdInvitesResponse = Awaited<
  ReturnType<typeof postApiV1HouseholdsByIdInvites>
>;

export type PostApiV1HouseholdsByIdInvitesV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1HouseholdsByIdInvites']>>,
  'parseAs'
>;
export function postApiV1HouseholdsByIdInvitesV2(
  client: HommikClient,
  options: PostApiV1HouseholdsByIdInvitesV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/households/{id}/invites', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1HouseholdsByIdInvitesV2',
      method: 'post',
      path: '/api/v1/households/{id}/invites',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1HouseholdsByIdInvitesV2Response = Awaited<
  ReturnType<typeof postApiV1HouseholdsByIdInvitesV2>
>;

export type PostApiV1HouseholdsByIdListsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1HouseholdsByIdLists']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1HouseholdsByIdLists(
  client: HommikClient,
  options: PostApiV1HouseholdsByIdListsRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/households/{id}/lists', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'postApiV1HouseholdsByIdLists', method: 'post', path: '/api/v1/households/{id}/lists' },
    options.signal,
  );
}
export type PostApiV1HouseholdsByIdListsResponse = Awaited<
  ReturnType<typeof postApiV1HouseholdsByIdLists>
>;

export type PostApiV1HouseholdsByIdListsV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1HouseholdsByIdLists']>>,
  'parseAs'
>;
export function postApiV1HouseholdsByIdListsV2(
  client: HommikClient,
  options: PostApiV1HouseholdsByIdListsV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/households/{id}/lists', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1HouseholdsByIdListsV2',
      method: 'post',
      path: '/api/v1/households/{id}/lists',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1HouseholdsByIdListsV2Response = Awaited<
  ReturnType<typeof postApiV1HouseholdsByIdListsV2>
>;

export type PostApiV1HouseholdsByIdListsByListIdItemsRequest = LegacyRequest<
  Omit<
    FetchOptions<WireOperation<operations['postApiV1HouseholdsByIdListsByListIdItems']>>,
    'parseAs'
  >,
  'lang' | 'tz'
>;
export function postApiV1HouseholdsByIdListsByListIdItems(
  client: HommikClient,
  options: PostApiV1HouseholdsByIdListsByListIdItemsRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/households/{id}/lists/{listId}/items', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1HouseholdsByIdListsByListIdItems',
      method: 'post',
      path: '/api/v1/households/{id}/lists/{listId}/items',
    },
    options.signal,
  );
}
export type PostApiV1HouseholdsByIdListsByListIdItemsResponse = Awaited<
  ReturnType<typeof postApiV1HouseholdsByIdListsByListIdItems>
>;

export type PostApiV1HouseholdsByIdListsByListIdItemsV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1HouseholdsByIdListsByListIdItems']>>,
  'parseAs'
>;
export function postApiV1HouseholdsByIdListsByListIdItemsV2(
  client: HommikClient,
  options: PostApiV1HouseholdsByIdListsByListIdItemsV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/households/{id}/lists/{listId}/items', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1HouseholdsByIdListsByListIdItemsV2',
      method: 'post',
      path: '/api/v1/households/{id}/lists/{listId}/items',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1HouseholdsByIdListsByListIdItemsV2Response = Awaited<
  ReturnType<typeof postApiV1HouseholdsByIdListsByListIdItemsV2>
>;

export type PostApiV1HouseholdsByIdNotesRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1HouseholdsByIdNotes']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1HouseholdsByIdNotes(
  client: HommikClient,
  options: PostApiV1HouseholdsByIdNotesRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/households/{id}/notes', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'postApiV1HouseholdsByIdNotes', method: 'post', path: '/api/v1/households/{id}/notes' },
    options.signal,
  );
}
export type PostApiV1HouseholdsByIdNotesResponse = Awaited<
  ReturnType<typeof postApiV1HouseholdsByIdNotes>
>;

export type PostApiV1HouseholdsByIdNotesV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1HouseholdsByIdNotes']>>,
  'parseAs'
>;
export function postApiV1HouseholdsByIdNotesV2(
  client: HommikClient,
  options: PostApiV1HouseholdsByIdNotesV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/households/{id}/notes', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1HouseholdsByIdNotesV2',
      method: 'post',
      path: '/api/v1/households/{id}/notes',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1HouseholdsByIdNotesV2Response = Awaited<
  ReturnType<typeof postApiV1HouseholdsByIdNotesV2>
>;

export type PostApiV1HouseholdsByIdNoticesByNoticeIdReadRequest = LegacyRequest<
  Omit<
    FetchOptions<WireOperation<operations['postApiV1HouseholdsByIdNoticesByNoticeIdRead']>>,
    'parseAs'
  >,
  never
>;
export function postApiV1HouseholdsByIdNoticesByNoticeIdRead(
  client: HommikClient,
  options: PostApiV1HouseholdsByIdNoticesByNoticeIdReadRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/households/{id}/notices/{noticeId}/read', {
        ...options,
        signal: requestSignal(signal, options.signal),
      }),
    {
      id: 'postApiV1HouseholdsByIdNoticesByNoticeIdRead',
      method: 'post',
      path: '/api/v1/households/{id}/notices/{noticeId}/read',
    },
    options.signal,
  );
}
export type PostApiV1HouseholdsByIdNoticesByNoticeIdReadResponse = Awaited<
  ReturnType<typeof postApiV1HouseholdsByIdNoticesByNoticeIdRead>
>;

export type PostApiV1HouseholdsByIdRemindersRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1HouseholdsByIdReminders']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1HouseholdsByIdReminders(
  client: HommikClient,
  options: PostApiV1HouseholdsByIdRemindersRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/households/{id}/reminders', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1HouseholdsByIdReminders',
      method: 'post',
      path: '/api/v1/households/{id}/reminders',
    },
    options.signal,
  );
}
export type PostApiV1HouseholdsByIdRemindersResponse = Awaited<
  ReturnType<typeof postApiV1HouseholdsByIdReminders>
>;

export type PostApiV1HouseholdsByIdRemindersV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1HouseholdsByIdReminders']>>,
  'parseAs'
>;
export function postApiV1HouseholdsByIdRemindersV2(
  client: HommikClient,
  options: PostApiV1HouseholdsByIdRemindersV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/households/{id}/reminders', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1HouseholdsByIdRemindersV2',
      method: 'post',
      path: '/api/v1/households/{id}/reminders',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1HouseholdsByIdRemindersV2Response = Awaited<
  ReturnType<typeof postApiV1HouseholdsByIdRemindersV2>
>;

export type PostApiV1HouseholdsByIdTransferRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1HouseholdsByIdTransfer']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1HouseholdsByIdTransfer(
  client: HommikClient,
  options: PostApiV1HouseholdsByIdTransferRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/households/{id}/transfer', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1HouseholdsByIdTransfer',
      method: 'post',
      path: '/api/v1/households/{id}/transfer',
    },
    options.signal,
  );
}
export type PostApiV1HouseholdsByIdTransferResponse = Awaited<
  ReturnType<typeof postApiV1HouseholdsByIdTransfer>
>;

export type PostApiV1HouseholdsByIdTransferV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1HouseholdsByIdTransfer']>>,
  'parseAs'
>;
export function postApiV1HouseholdsByIdTransferV2(
  client: HommikClient,
  options: PostApiV1HouseholdsByIdTransferV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/households/{id}/transfer', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1HouseholdsByIdTransferV2',
      method: 'post',
      path: '/api/v1/households/{id}/transfer',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1HouseholdsByIdTransferV2Response = Awaited<
  ReturnType<typeof postApiV1HouseholdsByIdTransferV2>
>;

export type PostApiV1MeAlertRulesRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1MeAlertRules']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1MeAlertRules(client: HommikClient, options: PostApiV1MeAlertRulesRequest) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/me/alert-rules', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'postApiV1MeAlertRules', method: 'post', path: '/api/v1/me/alert-rules' },
    options.signal,
  );
}
export type PostApiV1MeAlertRulesResponse = Awaited<ReturnType<typeof postApiV1MeAlertRules>>;

export type PostApiV1MeAlertRulesV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1MeAlertRules']>>,
  'parseAs'
>;
export function postApiV1MeAlertRulesV2(
  client: HommikClient,
  options: PostApiV1MeAlertRulesV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/me/alert-rules', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1MeAlertRulesV2',
      method: 'post',
      path: '/api/v1/me/alert-rules',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1MeAlertRulesV2Response = Awaited<ReturnType<typeof postApiV1MeAlertRulesV2>>;

export type PostApiV1MeAlertsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1MeAlerts']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1MeAlerts(client: HommikClient, options: PostApiV1MeAlertsRequest) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/me/alerts', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'postApiV1MeAlerts', method: 'post', path: '/api/v1/me/alerts' },
    options.signal,
  );
}
export type PostApiV1MeAlertsResponse = Awaited<ReturnType<typeof postApiV1MeAlerts>>;

export type PostApiV1MeAlertsV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1MeAlerts']>>,
  'parseAs'
>;
export function postApiV1MeAlertsV2(client: HommikClient, options: PostApiV1MeAlertsV2Request) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/me/alerts', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'postApiV1MeAlertsV2', method: 'post', path: '/api/v1/me/alerts', canonical: true },
    options.signal,
  );
}
export type PostApiV1MeAlertsV2Response = Awaited<ReturnType<typeof postApiV1MeAlertsV2>>;

export type PostApiV1MeAlertsMoneyRequest = Omit<
  FetchOptions<WireOperation<operations['postApiV1MeAlerts'], 'application/vnd.hommik.v2+json'>>,
  'parseAs'
>;
export function postApiV1MeAlertsMoney(
  client: HommikClient,
  options: PostApiV1MeAlertsMoneyRequest,
) {
  return client.execute(
    (signal) =>
      client.rawMoney.POST('/api/v1/me/alerts', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'postApiV1MeAlertsMoney', method: 'post', path: '/api/v1/me/alerts', canonical: true },
    options.signal,
  );
}
export type PostApiV1MeAlertsMoneyResponse = Awaited<ReturnType<typeof postApiV1MeAlertsMoney>>;

export type PostApiV1MeAutomationsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1MeAutomations']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1MeAutomations(
  client: HommikClient,
  options: PostApiV1MeAutomationsRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/me/automations', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'postApiV1MeAutomations', method: 'post', path: '/api/v1/me/automations' },
    options.signal,
  );
}
export type PostApiV1MeAutomationsResponse = Awaited<ReturnType<typeof postApiV1MeAutomations>>;

export type PostApiV1MeAutomationsV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1MeAutomations']>>,
  'parseAs'
>;
export function postApiV1MeAutomationsV2(
  client: HommikClient,
  options: PostApiV1MeAutomationsV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/me/automations', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1MeAutomationsV2',
      method: 'post',
      path: '/api/v1/me/automations',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1MeAutomationsV2Response = Awaited<ReturnType<typeof postApiV1MeAutomationsV2>>;

export type PostApiV1MeAutomationsMoneyRequest = Omit<
  FetchOptions<
    WireOperation<operations['postApiV1MeAutomations'], 'application/vnd.hommik.v2+json'>
  >,
  'parseAs'
>;
export function postApiV1MeAutomationsMoney(
  client: HommikClient,
  options: PostApiV1MeAutomationsMoneyRequest,
) {
  return client.execute(
    (signal) =>
      client.rawMoney.POST('/api/v1/me/automations', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1MeAutomationsMoney',
      method: 'post',
      path: '/api/v1/me/automations',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1MeAutomationsMoneyResponse = Awaited<
  ReturnType<typeof postApiV1MeAutomationsMoney>
>;

export type PostApiV1MeAutomationsByIdOverrideRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1MeAutomationsByIdOverride']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1MeAutomationsByIdOverride(
  client: HommikClient,
  options: PostApiV1MeAutomationsByIdOverrideRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/me/automations/{id}/override', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1MeAutomationsByIdOverride',
      method: 'post',
      path: '/api/v1/me/automations/{id}/override',
    },
    options.signal,
  );
}
export type PostApiV1MeAutomationsByIdOverrideResponse = Awaited<
  ReturnType<typeof postApiV1MeAutomationsByIdOverride>
>;

export type PostApiV1MeAutomationsByIdOverrideV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1MeAutomationsByIdOverride']>>,
  'parseAs'
>;
export function postApiV1MeAutomationsByIdOverrideV2(
  client: HommikClient,
  options: PostApiV1MeAutomationsByIdOverrideV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/me/automations/{id}/override', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1MeAutomationsByIdOverrideV2',
      method: 'post',
      path: '/api/v1/me/automations/{id}/override',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1MeAutomationsByIdOverrideV2Response = Awaited<
  ReturnType<typeof postApiV1MeAutomationsByIdOverrideV2>
>;

export type PostApiV1MeCalendarsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1MeCalendars']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1MeCalendars(client: HommikClient, options: PostApiV1MeCalendarsRequest) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/me/calendars', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'postApiV1MeCalendars', method: 'post', path: '/api/v1/me/calendars' },
    options.signal,
  );
}
export type PostApiV1MeCalendarsResponse = Awaited<ReturnType<typeof postApiV1MeCalendars>>;

export type PostApiV1MeCalendarsV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1MeCalendars']>>,
  'parseAs'
>;
export function postApiV1MeCalendarsV2(
  client: HommikClient,
  options: PostApiV1MeCalendarsV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/me/calendars', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'postApiV1MeCalendarsV2', method: 'post', path: '/api/v1/me/calendars', canonical: true },
    options.signal,
  );
}
export type PostApiV1MeCalendarsV2Response = Awaited<ReturnType<typeof postApiV1MeCalendarsV2>>;

export type PostApiV1MeCalendarsByIdTestRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1MeCalendarsByIdTest']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1MeCalendarsByIdTest(
  client: HommikClient,
  options: PostApiV1MeCalendarsByIdTestRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/me/calendars/{id}/test', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'postApiV1MeCalendarsByIdTest', method: 'post', path: '/api/v1/me/calendars/{id}/test' },
    options.signal,
  );
}
export type PostApiV1MeCalendarsByIdTestResponse = Awaited<
  ReturnType<typeof postApiV1MeCalendarsByIdTest>
>;

export type PostApiV1MeCalendarsByIdTestV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1MeCalendarsByIdTest']>>,
  'parseAs'
>;
export function postApiV1MeCalendarsByIdTestV2(
  client: HommikClient,
  options: PostApiV1MeCalendarsByIdTestV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/me/calendars/{id}/test', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1MeCalendarsByIdTestV2',
      method: 'post',
      path: '/api/v1/me/calendars/{id}/test',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1MeCalendarsByIdTestV2Response = Awaited<
  ReturnType<typeof postApiV1MeCalendarsByIdTestV2>
>;

export type PostApiV1MeCalendarsConnectionsByIdEventsRequest = LegacyRequest<
  Omit<
    FetchOptions<WireOperation<operations['postApiV1MeCalendarsConnectionsByIdEvents']>>,
    'parseAs'
  >,
  'lang' | 'tz'
>;
export function postApiV1MeCalendarsConnectionsByIdEvents(
  client: HommikClient,
  options: PostApiV1MeCalendarsConnectionsByIdEventsRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/me/calendars/connections/{id}/events', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1MeCalendarsConnectionsByIdEvents',
      method: 'post',
      path: '/api/v1/me/calendars/connections/{id}/events',
    },
    options.signal,
  );
}
export type PostApiV1MeCalendarsConnectionsByIdEventsResponse = Awaited<
  ReturnType<typeof postApiV1MeCalendarsConnectionsByIdEvents>
>;

export type PostApiV1MeCalendarsConnectionsByIdEventsV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1MeCalendarsConnectionsByIdEvents']>>,
  'parseAs'
>;
export function postApiV1MeCalendarsConnectionsByIdEventsV2(
  client: HommikClient,
  options: PostApiV1MeCalendarsConnectionsByIdEventsV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/me/calendars/connections/{id}/events', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1MeCalendarsConnectionsByIdEventsV2',
      method: 'post',
      path: '/api/v1/me/calendars/connections/{id}/events',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1MeCalendarsConnectionsByIdEventsV2Response = Awaited<
  ReturnType<typeof postApiV1MeCalendarsConnectionsByIdEventsV2>
>;

export type PostApiV1MeCalendarsIcsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1MeCalendarsIcs']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1MeCalendarsIcs(
  client: HommikClient,
  options: PostApiV1MeCalendarsIcsRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/me/calendars/ics', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'postApiV1MeCalendarsIcs', method: 'post', path: '/api/v1/me/calendars/ics' },
    options.signal,
  );
}
export type PostApiV1MeCalendarsIcsResponse = Awaited<ReturnType<typeof postApiV1MeCalendarsIcs>>;

export type PostApiV1MeCalendarsIcsV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1MeCalendarsIcs']>>,
  'parseAs'
>;
export function postApiV1MeCalendarsIcsV2(
  client: HommikClient,
  options: PostApiV1MeCalendarsIcsV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/me/calendars/ics', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1MeCalendarsIcsV2',
      method: 'post',
      path: '/api/v1/me/calendars/ics',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1MeCalendarsIcsV2Response = Awaited<
  ReturnType<typeof postApiV1MeCalendarsIcsV2>
>;

export type PostApiV1MeCalendarsOauthByProviderCompleteRequest = LegacyRequest<
  Omit<
    FetchOptions<WireOperation<operations['postApiV1MeCalendarsOauthByProviderComplete']>>,
    'parseAs'
  >,
  'lang' | 'tz'
>;
export function postApiV1MeCalendarsOauthByProviderComplete(
  client: HommikClient,
  options: PostApiV1MeCalendarsOauthByProviderCompleteRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/me/calendars/oauth/{provider}/complete', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1MeCalendarsOauthByProviderComplete',
      method: 'post',
      path: '/api/v1/me/calendars/oauth/{provider}/complete',
    },
    options.signal,
  );
}
export type PostApiV1MeCalendarsOauthByProviderCompleteResponse = Awaited<
  ReturnType<typeof postApiV1MeCalendarsOauthByProviderComplete>
>;

export type PostApiV1MeCalendarsOauthByProviderCompleteV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1MeCalendarsOauthByProviderComplete']>>,
  'parseAs'
>;
export function postApiV1MeCalendarsOauthByProviderCompleteV2(
  client: HommikClient,
  options: PostApiV1MeCalendarsOauthByProviderCompleteV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/me/calendars/oauth/{provider}/complete', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1MeCalendarsOauthByProviderCompleteV2',
      method: 'post',
      path: '/api/v1/me/calendars/oauth/{provider}/complete',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1MeCalendarsOauthByProviderCompleteV2Response = Awaited<
  ReturnType<typeof postApiV1MeCalendarsOauthByProviderCompleteV2>
>;

export type PostApiV1MeCalendarsOauthByProviderStartRequest = LegacyRequest<
  Omit<
    FetchOptions<WireOperation<operations['postApiV1MeCalendarsOauthByProviderStart']>>,
    'parseAs'
  >,
  'lang' | 'tz'
>;
export function postApiV1MeCalendarsOauthByProviderStart(
  client: HommikClient,
  options: PostApiV1MeCalendarsOauthByProviderStartRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/me/calendars/oauth/{provider}/start', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1MeCalendarsOauthByProviderStart',
      method: 'post',
      path: '/api/v1/me/calendars/oauth/{provider}/start',
    },
    options.signal,
  );
}
export type PostApiV1MeCalendarsOauthByProviderStartResponse = Awaited<
  ReturnType<typeof postApiV1MeCalendarsOauthByProviderStart>
>;

export type PostApiV1MeCalendarsOauthByProviderStartV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1MeCalendarsOauthByProviderStart']>>,
  'parseAs'
>;
export function postApiV1MeCalendarsOauthByProviderStartV2(
  client: HommikClient,
  options: PostApiV1MeCalendarsOauthByProviderStartV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/me/calendars/oauth/{provider}/start', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1MeCalendarsOauthByProviderStartV2',
      method: 'post',
      path: '/api/v1/me/calendars/oauth/{provider}/start',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1MeCalendarsOauthByProviderStartV2Response = Awaited<
  ReturnType<typeof postApiV1MeCalendarsOauthByProviderStartV2>
>;

export type PostApiV1MeDevicesByIdCommandsByCommandRequest = LegacyRequest<
  Omit<
    FetchOptions<WireOperation<operations['postApiV1MeDevicesByIdCommandsByCommand']>>,
    'parseAs'
  >,
  'lang' | 'tz'
>;
export function postApiV1MeDevicesByIdCommandsByCommand(
  client: HommikClient,
  options: PostApiV1MeDevicesByIdCommandsByCommandRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/me/devices/{id}/commands/{command}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1MeDevicesByIdCommandsByCommand',
      method: 'post',
      path: '/api/v1/me/devices/{id}/commands/{command}',
    },
    options.signal,
  );
}
export type PostApiV1MeDevicesByIdCommandsByCommandResponse = Awaited<
  ReturnType<typeof postApiV1MeDevicesByIdCommandsByCommand>
>;

export type PostApiV1MeDevicesByIdCommandsByCommandV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1MeDevicesByIdCommandsByCommand']>>,
  'parseAs'
>;
export function postApiV1MeDevicesByIdCommandsByCommandV2(
  client: HommikClient,
  options: PostApiV1MeDevicesByIdCommandsByCommandV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/me/devices/{id}/commands/{command}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1MeDevicesByIdCommandsByCommandV2',
      method: 'post',
      path: '/api/v1/me/devices/{id}/commands/{command}',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1MeDevicesByIdCommandsByCommandV2Response = Awaited<
  ReturnType<typeof postApiV1MeDevicesByIdCommandsByCommandV2>
>;

export type PostApiV1MeDevicesByIdHistoryByChangeIdRestoreRequest = LegacyRequest<
  Omit<
    FetchOptions<WireOperation<operations['postApiV1MeDevicesByIdHistoryByChangeIdRestore']>>,
    'parseAs'
  >,
  'lang' | 'tz'
>;
export function postApiV1MeDevicesByIdHistoryByChangeIdRestore(
  client: HommikClient,
  options: PostApiV1MeDevicesByIdHistoryByChangeIdRestoreRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/me/devices/{id}/history/{changeId}/restore', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1MeDevicesByIdHistoryByChangeIdRestore',
      method: 'post',
      path: '/api/v1/me/devices/{id}/history/{changeId}/restore',
    },
    options.signal,
  );
}
export type PostApiV1MeDevicesByIdHistoryByChangeIdRestoreResponse = Awaited<
  ReturnType<typeof postApiV1MeDevicesByIdHistoryByChangeIdRestore>
>;

export type PostApiV1MeDevicesByIdHistoryByChangeIdRestoreV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1MeDevicesByIdHistoryByChangeIdRestore']>>,
  'parseAs'
>;
export function postApiV1MeDevicesByIdHistoryByChangeIdRestoreV2(
  client: HommikClient,
  options: PostApiV1MeDevicesByIdHistoryByChangeIdRestoreV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/me/devices/{id}/history/{changeId}/restore', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1MeDevicesByIdHistoryByChangeIdRestoreV2',
      method: 'post',
      path: '/api/v1/me/devices/{id}/history/{changeId}/restore',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1MeDevicesByIdHistoryByChangeIdRestoreV2Response = Awaited<
  ReturnType<typeof postApiV1MeDevicesByIdHistoryByChangeIdRestoreV2>
>;

export type PostApiV1MeDevicesByIdLogConsentsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1MeDevicesByIdLogConsents']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1MeDevicesByIdLogConsents(
  client: HommikClient,
  options: PostApiV1MeDevicesByIdLogConsentsRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/me/devices/{id}/log-consents', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1MeDevicesByIdLogConsents',
      method: 'post',
      path: '/api/v1/me/devices/{id}/log-consents',
    },
    options.signal,
  );
}
export type PostApiV1MeDevicesByIdLogConsentsResponse = Awaited<
  ReturnType<typeof postApiV1MeDevicesByIdLogConsents>
>;

export type PostApiV1MeDevicesByIdLogConsentsV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1MeDevicesByIdLogConsents']>>,
  'parseAs'
>;
export function postApiV1MeDevicesByIdLogConsentsV2(
  client: HommikClient,
  options: PostApiV1MeDevicesByIdLogConsentsV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/me/devices/{id}/log-consents', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1MeDevicesByIdLogConsentsV2',
      method: 'post',
      path: '/api/v1/me/devices/{id}/log-consents',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1MeDevicesByIdLogConsentsV2Response = Awaited<
  ReturnType<typeof postApiV1MeDevicesByIdLogConsentsV2>
>;

export type PostApiV1MeDevicesByIdRotationByTrialIdConfirmRequest = LegacyRequest<
  Omit<
    FetchOptions<WireOperation<operations['postApiV1MeDevicesByIdRotationByTrialIdConfirm']>>,
    'parseAs'
  >,
  'lang' | 'tz'
>;
export function postApiV1MeDevicesByIdRotationByTrialIdConfirm(
  client: HommikClient,
  options: PostApiV1MeDevicesByIdRotationByTrialIdConfirmRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/me/devices/{id}/rotation/{trialId}/confirm', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1MeDevicesByIdRotationByTrialIdConfirm',
      method: 'post',
      path: '/api/v1/me/devices/{id}/rotation/{trialId}/confirm',
    },
    options.signal,
  );
}
export type PostApiV1MeDevicesByIdRotationByTrialIdConfirmResponse = Awaited<
  ReturnType<typeof postApiV1MeDevicesByIdRotationByTrialIdConfirm>
>;

export type PostApiV1MeDevicesByIdRotationByTrialIdConfirmV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1MeDevicesByIdRotationByTrialIdConfirm']>>,
  'parseAs'
>;
export function postApiV1MeDevicesByIdRotationByTrialIdConfirmV2(
  client: HommikClient,
  options: PostApiV1MeDevicesByIdRotationByTrialIdConfirmV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/me/devices/{id}/rotation/{trialId}/confirm', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1MeDevicesByIdRotationByTrialIdConfirmV2',
      method: 'post',
      path: '/api/v1/me/devices/{id}/rotation/{trialId}/confirm',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1MeDevicesByIdRotationByTrialIdConfirmV2Response = Awaited<
  ReturnType<typeof postApiV1MeDevicesByIdRotationByTrialIdConfirmV2>
>;

export type PostApiV1MeExperimentsByIdEventsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1MeExperimentsByIdEvents']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1MeExperimentsByIdEvents(
  client: HommikClient,
  options: PostApiV1MeExperimentsByIdEventsRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/me/experiments/{id}/events', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1MeExperimentsByIdEvents',
      method: 'post',
      path: '/api/v1/me/experiments/{id}/events',
    },
    options.signal,
  );
}
export type PostApiV1MeExperimentsByIdEventsResponse = Awaited<
  ReturnType<typeof postApiV1MeExperimentsByIdEvents>
>;

export type PostApiV1MeExperimentsByIdEventsV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1MeExperimentsByIdEvents']>>,
  'parseAs'
>;
export function postApiV1MeExperimentsByIdEventsV2(
  client: HommikClient,
  options: PostApiV1MeExperimentsByIdEventsV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/me/experiments/{id}/events', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1MeExperimentsByIdEventsV2',
      method: 'post',
      path: '/api/v1/me/experiments/{id}/events',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1MeExperimentsByIdEventsV2Response = Awaited<
  ReturnType<typeof postApiV1MeExperimentsByIdEventsV2>
>;

export type PostApiV1MeFeedbackRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1MeFeedback']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1MeFeedback(client: HommikClient, options: PostApiV1MeFeedbackRequest) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/me/feedback', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'postApiV1MeFeedback', method: 'post', path: '/api/v1/me/feedback' },
    options.signal,
  );
}
export type PostApiV1MeFeedbackResponse = Awaited<ReturnType<typeof postApiV1MeFeedback>>;

export type PostApiV1MeFeedbackV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1MeFeedback']>>,
  'parseAs'
>;
export function postApiV1MeFeedbackV2(client: HommikClient, options: PostApiV1MeFeedbackV2Request) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/me/feedback', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'postApiV1MeFeedbackV2', method: 'post', path: '/api/v1/me/feedback', canonical: true },
    options.signal,
  );
}
export type PostApiV1MeFeedbackV2Response = Awaited<ReturnType<typeof postApiV1MeFeedbackV2>>;

export type PostApiV1MeFeedbackMoneyRequest = Omit<
  FetchOptions<WireOperation<operations['postApiV1MeFeedback'], 'application/vnd.hommik.v2+json'>>,
  'parseAs'
>;
export function postApiV1MeFeedbackMoney(
  client: HommikClient,
  options: PostApiV1MeFeedbackMoneyRequest,
) {
  return client.execute(
    (signal) =>
      client.rawMoney.POST('/api/v1/me/feedback', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1MeFeedbackMoney',
      method: 'post',
      path: '/api/v1/me/feedback',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1MeFeedbackMoneyResponse = Awaited<ReturnType<typeof postApiV1MeFeedbackMoney>>;

export type PostApiV1MeHistoryRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1MeHistory']>>, 'parseAs'>,
  never
>;
export function postApiV1MeHistory(client: HommikClient, options: PostApiV1MeHistoryRequest) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/me/history', {
        ...options,
        signal: requestSignal(signal, options.signal),
      }),
    { id: 'postApiV1MeHistory', method: 'post', path: '/api/v1/me/history' },
    options.signal,
  );
}
export type PostApiV1MeHistoryResponse = Awaited<ReturnType<typeof postApiV1MeHistory>>;

export type PostApiV1MeHouseholdInvitesAcceptRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1MeHouseholdInvitesAccept']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1MeHouseholdInvitesAccept(
  client: HommikClient,
  options: PostApiV1MeHouseholdInvitesAcceptRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/me/household-invites/accept', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1MeHouseholdInvitesAccept',
      method: 'post',
      path: '/api/v1/me/household-invites/accept',
    },
    options.signal,
  );
}
export type PostApiV1MeHouseholdInvitesAcceptResponse = Awaited<
  ReturnType<typeof postApiV1MeHouseholdInvitesAccept>
>;

export type PostApiV1MeHouseholdInvitesAcceptV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1MeHouseholdInvitesAccept']>>,
  'parseAs'
>;
export function postApiV1MeHouseholdInvitesAcceptV2(
  client: HommikClient,
  options: PostApiV1MeHouseholdInvitesAcceptV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/me/household-invites/accept', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1MeHouseholdInvitesAcceptV2',
      method: 'post',
      path: '/api/v1/me/household-invites/accept',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1MeHouseholdInvitesAcceptV2Response = Awaited<
  ReturnType<typeof postApiV1MeHouseholdInvitesAcceptV2>
>;

export type PostApiV1MeHouseholdsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1MeHouseholds']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1MeHouseholds(client: HommikClient, options: PostApiV1MeHouseholdsRequest) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/me/households', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'postApiV1MeHouseholds', method: 'post', path: '/api/v1/me/households' },
    options.signal,
  );
}
export type PostApiV1MeHouseholdsResponse = Awaited<ReturnType<typeof postApiV1MeHouseholds>>;

export type PostApiV1MeHouseholdsV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1MeHouseholds']>>,
  'parseAs'
>;
export function postApiV1MeHouseholdsV2(
  client: HommikClient,
  options: PostApiV1MeHouseholdsV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/me/households', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1MeHouseholdsV2',
      method: 'post',
      path: '/api/v1/me/households',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1MeHouseholdsV2Response = Awaited<ReturnType<typeof postApiV1MeHouseholdsV2>>;

export type PostApiV1MeImagesRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1MeImages']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1MeImages(client: HommikClient, options: PostApiV1MeImagesRequest) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/me/images', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'postApiV1MeImages', method: 'post', path: '/api/v1/me/images' },
    options.signal,
  );
}
export type PostApiV1MeImagesResponse = Awaited<ReturnType<typeof postApiV1MeImages>>;

export type PostApiV1MeImagesV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1MeImages']>>,
  'parseAs'
>;
export function postApiV1MeImagesV2(client: HommikClient, options: PostApiV1MeImagesV2Request) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/me/images', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'postApiV1MeImagesV2', method: 'post', path: '/api/v1/me/images', canonical: true },
    options.signal,
  );
}
export type PostApiV1MeImagesV2Response = Awaited<ReturnType<typeof postApiV1MeImagesV2>>;

export type PostApiV1MeImagesByIdUrlRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1MeImagesByIdUrl']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1MeImagesByIdUrl(
  client: HommikClient,
  options: PostApiV1MeImagesByIdUrlRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/me/images/{id}/url', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'postApiV1MeImagesByIdUrl', method: 'post', path: '/api/v1/me/images/{id}/url' },
    options.signal,
  );
}
export type PostApiV1MeImagesByIdUrlResponse = Awaited<ReturnType<typeof postApiV1MeImagesByIdUrl>>;

export type PostApiV1MeImagesByIdUrlV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1MeImagesByIdUrl']>>,
  'parseAs'
>;
export function postApiV1MeImagesByIdUrlV2(
  client: HommikClient,
  options: PostApiV1MeImagesByIdUrlV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/me/images/{id}/url', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1MeImagesByIdUrlV2',
      method: 'post',
      path: '/api/v1/me/images/{id}/url',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1MeImagesByIdUrlV2Response = Awaited<
  ReturnType<typeof postApiV1MeImagesByIdUrlV2>
>;

export type PostApiV1MeIntegrationsHomeassistantServicesRequest = LegacyRequest<
  Omit<
    FetchOptions<WireOperation<operations['postApiV1MeIntegrationsHomeassistantServices']>>,
    'parseAs'
  >,
  'lang' | 'tz'
>;
export function postApiV1MeIntegrationsHomeassistantServices(
  client: HommikClient,
  options: PostApiV1MeIntegrationsHomeassistantServicesRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/me/integrations/homeassistant/services', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1MeIntegrationsHomeassistantServices',
      method: 'post',
      path: '/api/v1/me/integrations/homeassistant/services',
    },
    options.signal,
  );
}
export type PostApiV1MeIntegrationsHomeassistantServicesResponse = Awaited<
  ReturnType<typeof postApiV1MeIntegrationsHomeassistantServices>
>;

export type PostApiV1MeIntegrationsHomeassistantServicesV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1MeIntegrationsHomeassistantServices']>>,
  'parseAs'
>;
export function postApiV1MeIntegrationsHomeassistantServicesV2(
  client: HommikClient,
  options: PostApiV1MeIntegrationsHomeassistantServicesV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/me/integrations/homeassistant/services', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1MeIntegrationsHomeassistantServicesV2',
      method: 'post',
      path: '/api/v1/me/integrations/homeassistant/services',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1MeIntegrationsHomeassistantServicesV2Response = Awaited<
  ReturnType<typeof postApiV1MeIntegrationsHomeassistantServicesV2>
>;

export type PostApiV1MeIntegrationsShellyRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1MeIntegrationsShelly']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1MeIntegrationsShelly(
  client: HommikClient,
  options: PostApiV1MeIntegrationsShellyRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/me/integrations/shelly', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'postApiV1MeIntegrationsShelly', method: 'post', path: '/api/v1/me/integrations/shelly' },
    options.signal,
  );
}
export type PostApiV1MeIntegrationsShellyResponse = Awaited<
  ReturnType<typeof postApiV1MeIntegrationsShelly>
>;

export type PostApiV1MeIntegrationsShellyV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1MeIntegrationsShelly']>>,
  'parseAs'
>;
export function postApiV1MeIntegrationsShellyV2(
  client: HommikClient,
  options: PostApiV1MeIntegrationsShellyV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/me/integrations/shelly', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1MeIntegrationsShellyV2',
      method: 'post',
      path: '/api/v1/me/integrations/shelly',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1MeIntegrationsShellyV2Response = Awaited<
  ReturnType<typeof postApiV1MeIntegrationsShellyV2>
>;

export type PostApiV1MeIntegrationsShellyByIdSwitchRequest = LegacyRequest<
  Omit<
    FetchOptions<WireOperation<operations['postApiV1MeIntegrationsShellyByIdSwitch']>>,
    'parseAs'
  >,
  'lang' | 'tz'
>;
export function postApiV1MeIntegrationsShellyByIdSwitch(
  client: HommikClient,
  options: PostApiV1MeIntegrationsShellyByIdSwitchRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/me/integrations/shelly/{id}/switch', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1MeIntegrationsShellyByIdSwitch',
      method: 'post',
      path: '/api/v1/me/integrations/shelly/{id}/switch',
    },
    options.signal,
  );
}
export type PostApiV1MeIntegrationsShellyByIdSwitchResponse = Awaited<
  ReturnType<typeof postApiV1MeIntegrationsShellyByIdSwitch>
>;

export type PostApiV1MeIntegrationsShellyByIdSwitchV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1MeIntegrationsShellyByIdSwitch']>>,
  'parseAs'
>;
export function postApiV1MeIntegrationsShellyByIdSwitchV2(
  client: HommikClient,
  options: PostApiV1MeIntegrationsShellyByIdSwitchV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/me/integrations/shelly/{id}/switch', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1MeIntegrationsShellyByIdSwitchV2',
      method: 'post',
      path: '/api/v1/me/integrations/shelly/{id}/switch',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1MeIntegrationsShellyByIdSwitchV2Response = Awaited<
  ReturnType<typeof postApiV1MeIntegrationsShellyByIdSwitchV2>
>;

export type PostApiV1MeIntegrationsShellyDiscoverRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1MeIntegrationsShellyDiscover']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1MeIntegrationsShellyDiscover(
  client: HommikClient,
  options: PostApiV1MeIntegrationsShellyDiscoverRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/me/integrations/shelly/discover', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1MeIntegrationsShellyDiscover',
      method: 'post',
      path: '/api/v1/me/integrations/shelly/discover',
    },
    options.signal,
  );
}
export type PostApiV1MeIntegrationsShellyDiscoverResponse = Awaited<
  ReturnType<typeof postApiV1MeIntegrationsShellyDiscover>
>;

export type PostApiV1MeIntegrationsShellyDiscoverV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1MeIntegrationsShellyDiscover']>>,
  'parseAs'
>;
export function postApiV1MeIntegrationsShellyDiscoverV2(
  client: HommikClient,
  options: PostApiV1MeIntegrationsShellyDiscoverV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/me/integrations/shelly/discover', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1MeIntegrationsShellyDiscoverV2',
      method: 'post',
      path: '/api/v1/me/integrations/shelly/discover',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1MeIntegrationsShellyDiscoverV2Response = Awaited<
  ReturnType<typeof postApiV1MeIntegrationsShellyDiscoverV2>
>;

export type PostApiV1MeNewsFiltersRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1MeNewsFilters']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1MeNewsFilters(
  client: HommikClient,
  options: PostApiV1MeNewsFiltersRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/me/news-filters', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'postApiV1MeNewsFilters', method: 'post', path: '/api/v1/me/news-filters' },
    options.signal,
  );
}
export type PostApiV1MeNewsFiltersResponse = Awaited<ReturnType<typeof postApiV1MeNewsFilters>>;

export type PostApiV1MeNewsFiltersV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1MeNewsFilters']>>,
  'parseAs'
>;
export function postApiV1MeNewsFiltersV2(
  client: HommikClient,
  options: PostApiV1MeNewsFiltersV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/me/news-filters', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1MeNewsFiltersV2',
      method: 'post',
      path: '/api/v1/me/news-filters',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1MeNewsFiltersV2Response = Awaited<ReturnType<typeof postApiV1MeNewsFiltersV2>>;

export type PostApiV1MeNotificationsByIdReadRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1MeNotificationsByIdRead']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1MeNotificationsByIdRead(
  client: HommikClient,
  options: PostApiV1MeNotificationsByIdReadRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/me/notifications/{id}/read', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1MeNotificationsByIdRead',
      method: 'post',
      path: '/api/v1/me/notifications/{id}/read',
    },
    options.signal,
  );
}
export type PostApiV1MeNotificationsByIdReadResponse = Awaited<
  ReturnType<typeof postApiV1MeNotificationsByIdRead>
>;

export type PostApiV1MeNotificationsByIdReadV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1MeNotificationsByIdRead']>>,
  'parseAs'
>;
export function postApiV1MeNotificationsByIdReadV2(
  client: HommikClient,
  options: PostApiV1MeNotificationsByIdReadV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/me/notifications/{id}/read', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1MeNotificationsByIdReadV2',
      method: 'post',
      path: '/api/v1/me/notifications/{id}/read',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1MeNotificationsByIdReadV2Response = Awaited<
  ReturnType<typeof postApiV1MeNotificationsByIdReadV2>
>;

export type PostApiV1MeParcelsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1MeParcels']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1MeParcels(client: HommikClient, options: PostApiV1MeParcelsRequest) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/me/parcels', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'postApiV1MeParcels', method: 'post', path: '/api/v1/me/parcels' },
    options.signal,
  );
}
export type PostApiV1MeParcelsResponse = Awaited<ReturnType<typeof postApiV1MeParcels>>;

export type PostApiV1MeParcelsV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1MeParcels']>>,
  'parseAs'
>;
export function postApiV1MeParcelsV2(client: HommikClient, options: PostApiV1MeParcelsV2Request) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/me/parcels', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'postApiV1MeParcelsV2', method: 'post', path: '/api/v1/me/parcels', canonical: true },
    options.signal,
  );
}
export type PostApiV1MeParcelsV2Response = Awaited<ReturnType<typeof postApiV1MeParcelsV2>>;

export type PostApiV1MePortfolioRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1MePortfolio']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1MePortfolio(client: HommikClient, options: PostApiV1MePortfolioRequest) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/me/portfolio', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'postApiV1MePortfolio', method: 'post', path: '/api/v1/me/portfolio' },
    options.signal,
  );
}
export type PostApiV1MePortfolioResponse = Awaited<ReturnType<typeof postApiV1MePortfolio>>;

export type PostApiV1MePortfolioV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1MePortfolio']>>,
  'parseAs'
>;
export function postApiV1MePortfolioV2(
  client: HommikClient,
  options: PostApiV1MePortfolioV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/me/portfolio', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'postApiV1MePortfolioV2', method: 'post', path: '/api/v1/me/portfolio', canonical: true },
    options.signal,
  );
}
export type PostApiV1MePortfolioV2Response = Awaited<ReturnType<typeof postApiV1MePortfolioV2>>;

export type PostApiV1MePortfolioMoneyRequest = Omit<
  FetchOptions<WireOperation<operations['postApiV1MePortfolio'], 'application/vnd.hommik.v2+json'>>,
  'parseAs'
>;
export function postApiV1MePortfolioMoney(
  client: HommikClient,
  options: PostApiV1MePortfolioMoneyRequest,
) {
  return client.execute(
    (signal) =>
      client.rawMoney.POST('/api/v1/me/portfolio', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1MePortfolioMoney',
      method: 'post',
      path: '/api/v1/me/portfolio',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1MePortfolioMoneyResponse = Awaited<
  ReturnType<typeof postApiV1MePortfolioMoney>
>;

export type PostApiV1MePushSubscriptionsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1MePushSubscriptions']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1MePushSubscriptions(
  client: HommikClient,
  options: PostApiV1MePushSubscriptionsRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/me/push-subscriptions', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'postApiV1MePushSubscriptions', method: 'post', path: '/api/v1/me/push-subscriptions' },
    options.signal,
  );
}
export type PostApiV1MePushSubscriptionsResponse = Awaited<
  ReturnType<typeof postApiV1MePushSubscriptions>
>;

export type PostApiV1MePushSubscriptionsV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1MePushSubscriptions']>>,
  'parseAs'
>;
export function postApiV1MePushSubscriptionsV2(
  client: HommikClient,
  options: PostApiV1MePushSubscriptionsV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/me/push-subscriptions', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1MePushSubscriptionsV2',
      method: 'post',
      path: '/api/v1/me/push-subscriptions',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1MePushSubscriptionsV2Response = Awaited<
  ReturnType<typeof postApiV1MePushSubscriptionsV2>
>;

export type PostApiV1MeSavedRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1MeSaved']>>, 'parseAs'>,
  never
>;
export function postApiV1MeSaved(client: HommikClient, options: PostApiV1MeSavedRequest) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/me/saved', {
        ...options,
        signal: requestSignal(signal, options.signal),
      }),
    { id: 'postApiV1MeSaved', method: 'post', path: '/api/v1/me/saved' },
    options.signal,
  );
}
export type PostApiV1MeSavedResponse = Awaited<ReturnType<typeof postApiV1MeSaved>>;

export type PostApiV1MeStopsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1MeStops']>>, 'parseAs'>,
  never
>;
export function postApiV1MeStops(client: HommikClient, options: PostApiV1MeStopsRequest) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/me/stops', {
        ...options,
        signal: requestSignal(signal, options.signal),
      }),
    { id: 'postApiV1MeStops', method: 'post', path: '/api/v1/me/stops' },
    options.signal,
  );
}
export type PostApiV1MeStopsResponse = Awaited<ReturnType<typeof postApiV1MeStops>>;

export type PostApiV1MeUsageRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1MeUsage']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1MeUsage(client: HommikClient, options: PostApiV1MeUsageRequest) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/me/usage', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'postApiV1MeUsage', method: 'post', path: '/api/v1/me/usage' },
    options.signal,
  );
}
export type PostApiV1MeUsageResponse = Awaited<ReturnType<typeof postApiV1MeUsage>>;

export type PostApiV1MeUsageV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1MeUsage']>>,
  'parseAs'
>;
export function postApiV1MeUsageV2(client: HommikClient, options: PostApiV1MeUsageV2Request) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/me/usage', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'postApiV1MeUsageV2', method: 'post', path: '/api/v1/me/usage', canonical: true },
    options.signal,
  );
}
export type PostApiV1MeUsageV2Response = Awaited<ReturnType<typeof postApiV1MeUsageV2>>;

export type PostApiV1NewsTranslationsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1NewsTranslations']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1NewsTranslations(
  client: HommikClient,
  options: PostApiV1NewsTranslationsRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/news/translations', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'postApiV1NewsTranslations', method: 'post', path: '/api/v1/news/translations' },
    options.signal,
  );
}
export type PostApiV1NewsTranslationsResponse = Awaited<
  ReturnType<typeof postApiV1NewsTranslations>
>;

export type PostApiV1NewsTranslationsV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1NewsTranslations']>>,
  'parseAs'
>;
export function postApiV1NewsTranslationsV2(
  client: HommikClient,
  options: PostApiV1NewsTranslationsV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/news/translations', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1NewsTranslationsV2',
      method: 'post',
      path: '/api/v1/news/translations',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1NewsTranslationsV2Response = Awaited<
  ReturnType<typeof postApiV1NewsTranslationsV2>
>;

export type PostApiV1OnboardingAddressRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1OnboardingAddress']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1OnboardingAddress(
  client: HommikClient,
  options: PostApiV1OnboardingAddressRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/onboarding/address', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'postApiV1OnboardingAddress', method: 'post', path: '/api/v1/onboarding/address' },
    options.signal,
  );
}
export type PostApiV1OnboardingAddressResponse = Awaited<
  ReturnType<typeof postApiV1OnboardingAddress>
>;

export type PostApiV1OnboardingAddressV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1OnboardingAddress']>>,
  'parseAs'
>;
export function postApiV1OnboardingAddressV2(
  client: HommikClient,
  options: PostApiV1OnboardingAddressV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/onboarding/address', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1OnboardingAddressV2',
      method: 'post',
      path: '/api/v1/onboarding/address',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1OnboardingAddressV2Response = Awaited<
  ReturnType<typeof postApiV1OnboardingAddressV2>
>;

export type PostApiV1OnboardingCompleteRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1OnboardingComplete']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1OnboardingComplete(
  client: HommikClient,
  options: PostApiV1OnboardingCompleteRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/onboarding/complete', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'postApiV1OnboardingComplete', method: 'post', path: '/api/v1/onboarding/complete' },
    options.signal,
  );
}
export type PostApiV1OnboardingCompleteResponse = Awaited<
  ReturnType<typeof postApiV1OnboardingComplete>
>;

export type PostApiV1OnboardingCompleteV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1OnboardingComplete']>>,
  'parseAs'
>;
export function postApiV1OnboardingCompleteV2(
  client: HommikClient,
  options: PostApiV1OnboardingCompleteV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/onboarding/complete', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1OnboardingCompleteV2',
      method: 'post',
      path: '/api/v1/onboarding/complete',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1OnboardingCompleteV2Response = Awaited<
  ReturnType<typeof postApiV1OnboardingCompleteV2>
>;

export type PostApiV1OnboardingDraftsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1OnboardingDrafts']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1OnboardingDrafts(
  client: HommikClient,
  options: PostApiV1OnboardingDraftsRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/onboarding/drafts', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'postApiV1OnboardingDrafts', method: 'post', path: '/api/v1/onboarding/drafts' },
    options.signal,
  );
}
export type PostApiV1OnboardingDraftsResponse = Awaited<
  ReturnType<typeof postApiV1OnboardingDrafts>
>;

export type PostApiV1OnboardingDraftsV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1OnboardingDrafts']>>,
  'parseAs'
>;
export function postApiV1OnboardingDraftsV2(
  client: HommikClient,
  options: PostApiV1OnboardingDraftsV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/onboarding/drafts', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1OnboardingDraftsV2',
      method: 'post',
      path: '/api/v1/onboarding/drafts',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1OnboardingDraftsV2Response = Awaited<
  ReturnType<typeof postApiV1OnboardingDraftsV2>
>;

export type PostApiV1OnboardingDraftsByIdCalendarsTestRequest = LegacyRequest<
  Omit<
    FetchOptions<WireOperation<operations['postApiV1OnboardingDraftsByIdCalendarsTest']>>,
    'parseAs'
  >,
  'lang' | 'tz'
>;
export function postApiV1OnboardingDraftsByIdCalendarsTest(
  client: HommikClient,
  options: PostApiV1OnboardingDraftsByIdCalendarsTestRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/onboarding/drafts/{id}/calendars/test', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1OnboardingDraftsByIdCalendarsTest',
      method: 'post',
      path: '/api/v1/onboarding/drafts/{id}/calendars/test',
    },
    options.signal,
  );
}
export type PostApiV1OnboardingDraftsByIdCalendarsTestResponse = Awaited<
  ReturnType<typeof postApiV1OnboardingDraftsByIdCalendarsTest>
>;

export type PostApiV1OnboardingDraftsByIdCalendarsTestV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1OnboardingDraftsByIdCalendarsTest']>>,
  'parseAs'
>;
export function postApiV1OnboardingDraftsByIdCalendarsTestV2(
  client: HommikClient,
  options: PostApiV1OnboardingDraftsByIdCalendarsTestV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/onboarding/drafts/{id}/calendars/test', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1OnboardingDraftsByIdCalendarsTestV2',
      method: 'post',
      path: '/api/v1/onboarding/drafts/{id}/calendars/test',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1OnboardingDraftsByIdCalendarsTestV2Response = Awaited<
  ReturnType<typeof postApiV1OnboardingDraftsByIdCalendarsTestV2>
>;

export type PostApiV1OnboardingPreviewRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1OnboardingPreview']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1OnboardingPreview(
  client: HommikClient,
  options: PostApiV1OnboardingPreviewRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/onboarding/preview', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'postApiV1OnboardingPreview', method: 'post', path: '/api/v1/onboarding/preview' },
    options.signal,
  );
}
export type PostApiV1OnboardingPreviewResponse = Awaited<
  ReturnType<typeof postApiV1OnboardingPreview>
>;

export type PostApiV1OnboardingPreviewV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1OnboardingPreview']>>,
  'parseAs'
>;
export function postApiV1OnboardingPreviewV2(
  client: HommikClient,
  options: PostApiV1OnboardingPreviewV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/onboarding/preview', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1OnboardingPreviewV2',
      method: 'post',
      path: '/api/v1/onboarding/preview',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1OnboardingPreviewV2Response = Awaited<
  ReturnType<typeof postApiV1OnboardingPreviewV2>
>;

export type PostApiV1OnboardingPreviewMoneyRequest = Omit<
  FetchOptions<
    WireOperation<operations['postApiV1OnboardingPreview'], 'application/vnd.hommik.v2+json'>
  >,
  'parseAs'
>;
export function postApiV1OnboardingPreviewMoney(
  client: HommikClient,
  options: PostApiV1OnboardingPreviewMoneyRequest,
) {
  return client.execute(
    (signal) =>
      client.rawMoney.POST('/api/v1/onboarding/preview', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1OnboardingPreviewMoney',
      method: 'post',
      path: '/api/v1/onboarding/preview',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1OnboardingPreviewMoneyResponse = Awaited<
  ReturnType<typeof postApiV1OnboardingPreviewMoney>
>;

export type PostApiV1OnboardingSkipRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1OnboardingSkip']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1OnboardingSkip(
  client: HommikClient,
  options: PostApiV1OnboardingSkipRequest = {},
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/onboarding/skip', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'postApiV1OnboardingSkip', method: 'post', path: '/api/v1/onboarding/skip' },
    options.signal,
  );
}
export type PostApiV1OnboardingSkipResponse = Awaited<ReturnType<typeof postApiV1OnboardingSkip>>;

export type PostApiV1OnboardingSkipV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1OnboardingSkip']>>,
  'parseAs'
>;
export function postApiV1OnboardingSkipV2(
  client: HommikClient,
  options: PostApiV1OnboardingSkipV2Request = {},
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/onboarding/skip', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1OnboardingSkipV2',
      method: 'post',
      path: '/api/v1/onboarding/skip',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1OnboardingSkipV2Response = Awaited<
  ReturnType<typeof postApiV1OnboardingSkipV2>
>;

export type PostApiV1RemoteByDeviceIdUndoRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1RemoteByDeviceIdUndo']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1RemoteByDeviceIdUndo(
  client: HommikClient,
  options: PostApiV1RemoteByDeviceIdUndoRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/remote/{deviceId}/undo', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'postApiV1RemoteByDeviceIdUndo', method: 'post', path: '/api/v1/remote/{deviceId}/undo' },
    options.signal,
  );
}
export type PostApiV1RemoteByDeviceIdUndoResponse = Awaited<
  ReturnType<typeof postApiV1RemoteByDeviceIdUndo>
>;

export type PostApiV1RemoteByDeviceIdUndoV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1RemoteByDeviceIdUndo']>>,
  'parseAs'
>;
export function postApiV1RemoteByDeviceIdUndoV2(
  client: HommikClient,
  options: PostApiV1RemoteByDeviceIdUndoV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/remote/{deviceId}/undo', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1RemoteByDeviceIdUndoV2',
      method: 'post',
      path: '/api/v1/remote/{deviceId}/undo',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1RemoteByDeviceIdUndoV2Response = Awaited<
  ReturnType<typeof postApiV1RemoteByDeviceIdUndoV2>
>;

export type PostApiV1SetupByCodeRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1SetupByCode']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1SetupByCode(client: HommikClient, options: PostApiV1SetupByCodeRequest) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/setup/by-code', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'postApiV1SetupByCode', method: 'post', path: '/api/v1/setup/by-code' },
    options.signal,
  );
}
export type PostApiV1SetupByCodeResponse = Awaited<ReturnType<typeof postApiV1SetupByCode>>;

export type PostApiV1SetupByCodeV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1SetupByCode']>>,
  'parseAs'
>;
export function postApiV1SetupByCodeV2(
  client: HommikClient,
  options: PostApiV1SetupByCodeV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/setup/by-code', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'postApiV1SetupByCodeV2',
      method: 'post',
      path: '/api/v1/setup/by-code',
      canonical: true,
    },
    options.signal,
  );
}
export type PostApiV1SetupByCodeV2Response = Awaited<ReturnType<typeof postApiV1SetupByCodeV2>>;

export type PostApiV1SetupClaimRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1SetupClaim']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1SetupClaim(client: HommikClient, options: PostApiV1SetupClaimRequest) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/setup/claim', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'postApiV1SetupClaim', method: 'post', path: '/api/v1/setup/claim' },
    options.signal,
  );
}
export type PostApiV1SetupClaimResponse = Awaited<ReturnType<typeof postApiV1SetupClaim>>;

export type PostApiV1SetupClaimV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1SetupClaim']>>,
  'parseAs'
>;
export function postApiV1SetupClaimV2(client: HommikClient, options: PostApiV1SetupClaimV2Request) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/setup/claim', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'postApiV1SetupClaimV2', method: 'post', path: '/api/v1/setup/claim', canonical: true },
    options.signal,
  );
}
export type PostApiV1SetupClaimV2Response = Awaited<ReturnType<typeof postApiV1SetupClaimV2>>;

export type PostApiV1SetupDraftRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['postApiV1SetupDraft']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function postApiV1SetupDraft(client: HommikClient, options: PostApiV1SetupDraftRequest) {
  return client.execute(
    (signal) =>
      client.raw.POST('/api/v1/setup/draft', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'postApiV1SetupDraft', method: 'post', path: '/api/v1/setup/draft' },
    options.signal,
  );
}
export type PostApiV1SetupDraftResponse = Awaited<ReturnType<typeof postApiV1SetupDraft>>;

export type PostApiV1SetupDraftV2Request = Omit<
  FetchOptions<WireOperation<operations['postApiV1SetupDraft']>>,
  'parseAs'
>;
export function postApiV1SetupDraftV2(client: HommikClient, options: PostApiV1SetupDraftV2Request) {
  return client.execute(
    (signal) =>
      client.rawCanonical.POST('/api/v1/setup/draft', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'postApiV1SetupDraftV2', method: 'post', path: '/api/v1/setup/draft', canonical: true },
    options.signal,
  );
}
export type PostApiV1SetupDraftV2Response = Awaited<ReturnType<typeof postApiV1SetupDraftV2>>;

export type PutApiV1AdminCuratedStoriesByStoryIdRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['putApiV1AdminCuratedStoriesByStoryId']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function putApiV1AdminCuratedStoriesByStoryId(
  client: HommikClient,
  options: PutApiV1AdminCuratedStoriesByStoryIdRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.PUT('/api/v1/admin/curated-stories/{storyId}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'putApiV1AdminCuratedStoriesByStoryId',
      method: 'put',
      path: '/api/v1/admin/curated-stories/{storyId}',
    },
    options.signal,
  );
}
export type PutApiV1AdminCuratedStoriesByStoryIdResponse = Awaited<
  ReturnType<typeof putApiV1AdminCuratedStoriesByStoryId>
>;

export type PutApiV1AdminCuratedStoriesByStoryIdV2Request = Omit<
  FetchOptions<WireOperation<operations['putApiV1AdminCuratedStoriesByStoryId']>>,
  'parseAs'
>;
export function putApiV1AdminCuratedStoriesByStoryIdV2(
  client: HommikClient,
  options: PutApiV1AdminCuratedStoriesByStoryIdV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.PUT('/api/v1/admin/curated-stories/{storyId}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'putApiV1AdminCuratedStoriesByStoryIdV2',
      method: 'put',
      path: '/api/v1/admin/curated-stories/{storyId}',
      canonical: true,
    },
    options.signal,
  );
}
export type PutApiV1AdminCuratedStoriesByStoryIdV2Response = Awaited<
  ReturnType<typeof putApiV1AdminCuratedStoriesByStoryIdV2>
>;

export type PutApiV1AdminFeatureFlagsByIdRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['putApiV1AdminFeatureFlagsById']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function putApiV1AdminFeatureFlagsById(
  client: HommikClient,
  options: PutApiV1AdminFeatureFlagsByIdRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.PUT('/api/v1/admin/feature-flags/{id}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'putApiV1AdminFeatureFlagsById',
      method: 'put',
      path: '/api/v1/admin/feature-flags/{id}',
    },
    options.signal,
  );
}
export type PutApiV1AdminFeatureFlagsByIdResponse = Awaited<
  ReturnType<typeof putApiV1AdminFeatureFlagsById>
>;

export type PutApiV1AdminFeatureFlagsByIdV2Request = Omit<
  FetchOptions<WireOperation<operations['putApiV1AdminFeatureFlagsById']>>,
  'parseAs'
>;
export function putApiV1AdminFeatureFlagsByIdV2(
  client: HommikClient,
  options: PutApiV1AdminFeatureFlagsByIdV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.PUT('/api/v1/admin/feature-flags/{id}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'putApiV1AdminFeatureFlagsByIdV2',
      method: 'put',
      path: '/api/v1/admin/feature-flags/{id}',
      canonical: true,
    },
    options.signal,
  );
}
export type PutApiV1AdminFeatureFlagsByIdV2Response = Awaited<
  ReturnType<typeof putApiV1AdminFeatureFlagsByIdV2>
>;

export type PutApiV1AdminFeedbackByIdLabelRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['putApiV1AdminFeedbackByIdLabel']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function putApiV1AdminFeedbackByIdLabel(
  client: HommikClient,
  options: PutApiV1AdminFeedbackByIdLabelRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.PUT('/api/v1/admin/feedback/{id}/label', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'putApiV1AdminFeedbackByIdLabel',
      method: 'put',
      path: '/api/v1/admin/feedback/{id}/label',
    },
    options.signal,
  );
}
export type PutApiV1AdminFeedbackByIdLabelResponse = Awaited<
  ReturnType<typeof putApiV1AdminFeedbackByIdLabel>
>;

export type PutApiV1AdminFeedbackByIdLabelV2Request = Omit<
  FetchOptions<WireOperation<operations['putApiV1AdminFeedbackByIdLabel']>>,
  'parseAs'
>;
export function putApiV1AdminFeedbackByIdLabelV2(
  client: HommikClient,
  options: PutApiV1AdminFeedbackByIdLabelV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.PUT('/api/v1/admin/feedback/{id}/label', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'putApiV1AdminFeedbackByIdLabelV2',
      method: 'put',
      path: '/api/v1/admin/feedback/{id}/label',
      canonical: true,
    },
    options.signal,
  );
}
export type PutApiV1AdminFeedbackByIdLabelV2Response = Awaited<
  ReturnType<typeof putApiV1AdminFeedbackByIdLabelV2>
>;

export type PutApiV1DevicesByIdDisplaySettingsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['putApiV1DevicesByIdDisplaySettings']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function putApiV1DevicesByIdDisplaySettings(
  client: HommikClient,
  options: PutApiV1DevicesByIdDisplaySettingsRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.PUT('/api/v1/devices/{id}/display-settings', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'putApiV1DevicesByIdDisplaySettings',
      method: 'put',
      path: '/api/v1/devices/{id}/display-settings',
    },
    options.signal,
  );
}
export type PutApiV1DevicesByIdDisplaySettingsResponse = Awaited<
  ReturnType<typeof putApiV1DevicesByIdDisplaySettings>
>;

export type PutApiV1DevicesByIdDisplaySettingsV2Request = Omit<
  FetchOptions<WireOperation<operations['putApiV1DevicesByIdDisplaySettings']>>,
  'parseAs'
>;
export function putApiV1DevicesByIdDisplaySettingsV2(
  client: HommikClient,
  options: PutApiV1DevicesByIdDisplaySettingsV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.PUT('/api/v1/devices/{id}/display-settings', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'putApiV1DevicesByIdDisplaySettingsV2',
      method: 'put',
      path: '/api/v1/devices/{id}/display-settings',
      canonical: true,
    },
    options.signal,
  );
}
export type PutApiV1DevicesByIdDisplaySettingsV2Response = Awaited<
  ReturnType<typeof putApiV1DevicesByIdDisplaySettingsV2>
>;

export type PutApiV1HouseholdsByIdDevicesByDeviceIdRequest = LegacyRequest<
  Omit<
    FetchOptions<WireOperation<operations['putApiV1HouseholdsByIdDevicesByDeviceId']>>,
    'parseAs'
  >,
  'lang' | 'tz'
>;
export function putApiV1HouseholdsByIdDevicesByDeviceId(
  client: HommikClient,
  options: PutApiV1HouseholdsByIdDevicesByDeviceIdRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.PUT('/api/v1/households/{id}/devices/{deviceId}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'putApiV1HouseholdsByIdDevicesByDeviceId',
      method: 'put',
      path: '/api/v1/households/{id}/devices/{deviceId}',
    },
    options.signal,
  );
}
export type PutApiV1HouseholdsByIdDevicesByDeviceIdResponse = Awaited<
  ReturnType<typeof putApiV1HouseholdsByIdDevicesByDeviceId>
>;

export type PutApiV1HouseholdsByIdDevicesByDeviceIdV2Request = Omit<
  FetchOptions<WireOperation<operations['putApiV1HouseholdsByIdDevicesByDeviceId']>>,
  'parseAs'
>;
export function putApiV1HouseholdsByIdDevicesByDeviceIdV2(
  client: HommikClient,
  options: PutApiV1HouseholdsByIdDevicesByDeviceIdV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.PUT('/api/v1/households/{id}/devices/{deviceId}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'putApiV1HouseholdsByIdDevicesByDeviceIdV2',
      method: 'put',
      path: '/api/v1/households/{id}/devices/{deviceId}',
      canonical: true,
    },
    options.signal,
  );
}
export type PutApiV1HouseholdsByIdDevicesByDeviceIdV2Response = Awaited<
  ReturnType<typeof putApiV1HouseholdsByIdDevicesByDeviceIdV2>
>;

export type PutApiV1MeAdminModeRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['putApiV1MeAdminMode']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function putApiV1MeAdminMode(client: HommikClient, options: PutApiV1MeAdminModeRequest) {
  return client.execute(
    (signal) =>
      client.raw.PUT('/api/v1/me/admin-mode', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'putApiV1MeAdminMode', method: 'put', path: '/api/v1/me/admin-mode' },
    options.signal,
  );
}
export type PutApiV1MeAdminModeResponse = Awaited<ReturnType<typeof putApiV1MeAdminMode>>;

export type PutApiV1MeAdminModeV2Request = Omit<
  FetchOptions<WireOperation<operations['putApiV1MeAdminMode']>>,
  'parseAs'
>;
export function putApiV1MeAdminModeV2(client: HommikClient, options: PutApiV1MeAdminModeV2Request) {
  return client.execute(
    (signal) =>
      client.rawCanonical.PUT('/api/v1/me/admin-mode', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'putApiV1MeAdminModeV2', method: 'put', path: '/api/v1/me/admin-mode', canonical: true },
    options.signal,
  );
}
export type PutApiV1MeAdminModeV2Response = Awaited<ReturnType<typeof putApiV1MeAdminModeV2>>;

export type PutApiV1MeAlertRulesRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['putApiV1MeAlertRules']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function putApiV1MeAlertRules(client: HommikClient, options: PutApiV1MeAlertRulesRequest) {
  return client.execute(
    (signal) =>
      client.raw.PUT('/api/v1/me/alert-rules', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'putApiV1MeAlertRules', method: 'put', path: '/api/v1/me/alert-rules' },
    options.signal,
  );
}
export type PutApiV1MeAlertRulesResponse = Awaited<ReturnType<typeof putApiV1MeAlertRules>>;

export type PutApiV1MeAlertRulesV2Request = Omit<
  FetchOptions<WireOperation<operations['putApiV1MeAlertRules']>>,
  'parseAs'
>;
export function putApiV1MeAlertRulesV2(
  client: HommikClient,
  options: PutApiV1MeAlertRulesV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.PUT('/api/v1/me/alert-rules', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'putApiV1MeAlertRulesV2',
      method: 'put',
      path: '/api/v1/me/alert-rules',
      canonical: true,
    },
    options.signal,
  );
}
export type PutApiV1MeAlertRulesV2Response = Awaited<ReturnType<typeof putApiV1MeAlertRulesV2>>;

export type PutApiV1MeAlertRulesByIdRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['putApiV1MeAlertRulesById']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function putApiV1MeAlertRulesById(
  client: HommikClient,
  options: PutApiV1MeAlertRulesByIdRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.PUT('/api/v1/me/alert-rules/{id}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'putApiV1MeAlertRulesById', method: 'put', path: '/api/v1/me/alert-rules/{id}' },
    options.signal,
  );
}
export type PutApiV1MeAlertRulesByIdResponse = Awaited<ReturnType<typeof putApiV1MeAlertRulesById>>;

export type PutApiV1MeAlertRulesByIdV2Request = Omit<
  FetchOptions<WireOperation<operations['putApiV1MeAlertRulesById']>>,
  'parseAs'
>;
export function putApiV1MeAlertRulesByIdV2(
  client: HommikClient,
  options: PutApiV1MeAlertRulesByIdV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.PUT('/api/v1/me/alert-rules/{id}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'putApiV1MeAlertRulesByIdV2',
      method: 'put',
      path: '/api/v1/me/alert-rules/{id}',
      canonical: true,
    },
    options.signal,
  );
}
export type PutApiV1MeAlertRulesByIdV2Response = Awaited<
  ReturnType<typeof putApiV1MeAlertRulesByIdV2>
>;

export type PutApiV1MeAnalyticsSettingsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['putApiV1MeAnalyticsSettings']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function putApiV1MeAnalyticsSettings(
  client: HommikClient,
  options: PutApiV1MeAnalyticsSettingsRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.PUT('/api/v1/me/analytics-settings', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'putApiV1MeAnalyticsSettings', method: 'put', path: '/api/v1/me/analytics-settings' },
    options.signal,
  );
}
export type PutApiV1MeAnalyticsSettingsResponse = Awaited<
  ReturnType<typeof putApiV1MeAnalyticsSettings>
>;

export type PutApiV1MeAnalyticsSettingsV2Request = Omit<
  FetchOptions<WireOperation<operations['putApiV1MeAnalyticsSettings']>>,
  'parseAs'
>;
export function putApiV1MeAnalyticsSettingsV2(
  client: HommikClient,
  options: PutApiV1MeAnalyticsSettingsV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.PUT('/api/v1/me/analytics-settings', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'putApiV1MeAnalyticsSettingsV2',
      method: 'put',
      path: '/api/v1/me/analytics-settings',
      canonical: true,
    },
    options.signal,
  );
}
export type PutApiV1MeAnalyticsSettingsV2Response = Awaited<
  ReturnType<typeof putApiV1MeAnalyticsSettingsV2>
>;

export type PutApiV1MeClockSettingsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['putApiV1MeClockSettings']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function putApiV1MeClockSettings(
  client: HommikClient,
  options: PutApiV1MeClockSettingsRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.PUT('/api/v1/me/clock-settings', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'putApiV1MeClockSettings', method: 'put', path: '/api/v1/me/clock-settings' },
    options.signal,
  );
}
export type PutApiV1MeClockSettingsResponse = Awaited<ReturnType<typeof putApiV1MeClockSettings>>;

export type PutApiV1MeClockSettingsV2Request = Omit<
  FetchOptions<WireOperation<operations['putApiV1MeClockSettings']>>,
  'parseAs'
>;
export function putApiV1MeClockSettingsV2(
  client: HommikClient,
  options: PutApiV1MeClockSettingsV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.PUT('/api/v1/me/clock-settings', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'putApiV1MeClockSettingsV2',
      method: 'put',
      path: '/api/v1/me/clock-settings',
      canonical: true,
    },
    options.signal,
  );
}
export type PutApiV1MeClockSettingsV2Response = Awaited<
  ReturnType<typeof putApiV1MeClockSettingsV2>
>;

export type PutApiV1MeEmailSettingsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['putApiV1MeEmailSettings']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function putApiV1MeEmailSettings(
  client: HommikClient,
  options: PutApiV1MeEmailSettingsRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.PUT('/api/v1/me/email-settings', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'putApiV1MeEmailSettings', method: 'put', path: '/api/v1/me/email-settings' },
    options.signal,
  );
}
export type PutApiV1MeEmailSettingsResponse = Awaited<ReturnType<typeof putApiV1MeEmailSettings>>;

export type PutApiV1MeEmailSettingsV2Request = Omit<
  FetchOptions<WireOperation<operations['putApiV1MeEmailSettings']>>,
  'parseAs'
>;
export function putApiV1MeEmailSettingsV2(
  client: HommikClient,
  options: PutApiV1MeEmailSettingsV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.PUT('/api/v1/me/email-settings', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'putApiV1MeEmailSettingsV2',
      method: 'put',
      path: '/api/v1/me/email-settings',
      canonical: true,
    },
    options.signal,
  );
}
export type PutApiV1MeEmailSettingsV2Response = Awaited<
  ReturnType<typeof putApiV1MeEmailSettingsV2>
>;

export type PutApiV1MeEnergySettingsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['putApiV1MeEnergySettings']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function putApiV1MeEnergySettings(
  client: HommikClient,
  options: PutApiV1MeEnergySettingsRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.PUT('/api/v1/me/energy-settings', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'putApiV1MeEnergySettings', method: 'put', path: '/api/v1/me/energy-settings' },
    options.signal,
  );
}
export type PutApiV1MeEnergySettingsResponse = Awaited<ReturnType<typeof putApiV1MeEnergySettings>>;

export type PutApiV1MeEnergySettingsV2Request = Omit<
  FetchOptions<WireOperation<operations['putApiV1MeEnergySettings']>>,
  'parseAs'
>;
export function putApiV1MeEnergySettingsV2(
  client: HommikClient,
  options: PutApiV1MeEnergySettingsV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.PUT('/api/v1/me/energy-settings', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'putApiV1MeEnergySettingsV2',
      method: 'put',
      path: '/api/v1/me/energy-settings',
      canonical: true,
    },
    options.signal,
  );
}
export type PutApiV1MeEnergySettingsV2Response = Awaited<
  ReturnType<typeof putApiV1MeEnergySettingsV2>
>;

export type PutApiV1MeEnergySettingsMoneyRequest = Omit<
  FetchOptions<
    WireOperation<operations['putApiV1MeEnergySettings'], 'application/vnd.hommik.v2+json'>
  >,
  'parseAs'
>;
export function putApiV1MeEnergySettingsMoney(
  client: HommikClient,
  options: PutApiV1MeEnergySettingsMoneyRequest,
) {
  return client.execute(
    (signal) =>
      client.rawMoney.PUT('/api/v1/me/energy-settings', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'putApiV1MeEnergySettingsMoney',
      method: 'put',
      path: '/api/v1/me/energy-settings',
      canonical: true,
    },
    options.signal,
  );
}
export type PutApiV1MeEnergySettingsMoneyResponse = Awaited<
  ReturnType<typeof putApiV1MeEnergySettingsMoney>
>;

export type PutApiV1MeForecastSettingsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['putApiV1MeForecastSettings']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function putApiV1MeForecastSettings(
  client: HommikClient,
  options: PutApiV1MeForecastSettingsRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.PUT('/api/v1/me/forecast-settings', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'putApiV1MeForecastSettings', method: 'put', path: '/api/v1/me/forecast-settings' },
    options.signal,
  );
}
export type PutApiV1MeForecastSettingsResponse = Awaited<
  ReturnType<typeof putApiV1MeForecastSettings>
>;

export type PutApiV1MeForecastSettingsV2Request = Omit<
  FetchOptions<WireOperation<operations['putApiV1MeForecastSettings']>>,
  'parseAs'
>;
export function putApiV1MeForecastSettingsV2(
  client: HommikClient,
  options: PutApiV1MeForecastSettingsV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.PUT('/api/v1/me/forecast-settings', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'putApiV1MeForecastSettingsV2',
      method: 'put',
      path: '/api/v1/me/forecast-settings',
      canonical: true,
    },
    options.signal,
  );
}
export type PutApiV1MeForecastSettingsV2Response = Awaited<
  ReturnType<typeof putApiV1MeForecastSettingsV2>
>;

export type PutApiV1MeForecastSettingsMoneyRequest = Omit<
  FetchOptions<
    WireOperation<operations['putApiV1MeForecastSettings'], 'application/vnd.hommik.v2+json'>
  >,
  'parseAs'
>;
export function putApiV1MeForecastSettingsMoney(
  client: HommikClient,
  options: PutApiV1MeForecastSettingsMoneyRequest,
) {
  return client.execute(
    (signal) =>
      client.rawMoney.PUT('/api/v1/me/forecast-settings', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'putApiV1MeForecastSettingsMoney',
      method: 'put',
      path: '/api/v1/me/forecast-settings',
      canonical: true,
    },
    options.signal,
  );
}
export type PutApiV1MeForecastSettingsMoneyResponse = Awaited<
  ReturnType<typeof putApiV1MeForecastSettingsMoney>
>;

export type PutApiV1MeIntegrationsHomeassistantRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['putApiV1MeIntegrationsHomeassistant']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function putApiV1MeIntegrationsHomeassistant(
  client: HommikClient,
  options: PutApiV1MeIntegrationsHomeassistantRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.PUT('/api/v1/me/integrations/homeassistant', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'putApiV1MeIntegrationsHomeassistant',
      method: 'put',
      path: '/api/v1/me/integrations/homeassistant',
    },
    options.signal,
  );
}
export type PutApiV1MeIntegrationsHomeassistantResponse = Awaited<
  ReturnType<typeof putApiV1MeIntegrationsHomeassistant>
>;

export type PutApiV1MeIntegrationsHomeassistantV2Request = Omit<
  FetchOptions<WireOperation<operations['putApiV1MeIntegrationsHomeassistant']>>,
  'parseAs'
>;
export function putApiV1MeIntegrationsHomeassistantV2(
  client: HommikClient,
  options: PutApiV1MeIntegrationsHomeassistantV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.PUT('/api/v1/me/integrations/homeassistant', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'putApiV1MeIntegrationsHomeassistantV2',
      method: 'put',
      path: '/api/v1/me/integrations/homeassistant',
      canonical: true,
    },
    options.signal,
  );
}
export type PutApiV1MeIntegrationsHomeassistantV2Response = Awaited<
  ReturnType<typeof putApiV1MeIntegrationsHomeassistantV2>
>;

export type PutApiV1MeLoanRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['putApiV1MeLoan']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function putApiV1MeLoan(client: HommikClient, options: PutApiV1MeLoanRequest) {
  return client.execute(
    (signal) =>
      client.raw.PUT('/api/v1/me/loan', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'putApiV1MeLoan', method: 'put', path: '/api/v1/me/loan' },
    options.signal,
  );
}
export type PutApiV1MeLoanResponse = Awaited<ReturnType<typeof putApiV1MeLoan>>;

export type PutApiV1MeLoanV2Request = Omit<
  FetchOptions<WireOperation<operations['putApiV1MeLoan']>>,
  'parseAs'
>;
export function putApiV1MeLoanV2(client: HommikClient, options: PutApiV1MeLoanV2Request) {
  return client.execute(
    (signal) =>
      client.rawCanonical.PUT('/api/v1/me/loan', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'putApiV1MeLoanV2', method: 'put', path: '/api/v1/me/loan', canonical: true },
    options.signal,
  );
}
export type PutApiV1MeLoanV2Response = Awaited<ReturnType<typeof putApiV1MeLoanV2>>;

export type PutApiV1MePortfolioByIdRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['putApiV1MePortfolioById']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function putApiV1MePortfolioById(
  client: HommikClient,
  options: PutApiV1MePortfolioByIdRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.PUT('/api/v1/me/portfolio/{id}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'putApiV1MePortfolioById', method: 'put', path: '/api/v1/me/portfolio/{id}' },
    options.signal,
  );
}
export type PutApiV1MePortfolioByIdResponse = Awaited<ReturnType<typeof putApiV1MePortfolioById>>;

export type PutApiV1MePortfolioByIdV2Request = Omit<
  FetchOptions<WireOperation<operations['putApiV1MePortfolioById']>>,
  'parseAs'
>;
export function putApiV1MePortfolioByIdV2(
  client: HommikClient,
  options: PutApiV1MePortfolioByIdV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.PUT('/api/v1/me/portfolio/{id}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'putApiV1MePortfolioByIdV2',
      method: 'put',
      path: '/api/v1/me/portfolio/{id}',
      canonical: true,
    },
    options.signal,
  );
}
export type PutApiV1MePortfolioByIdV2Response = Awaited<
  ReturnType<typeof putApiV1MePortfolioByIdV2>
>;

export type PutApiV1MePortfolioByIdMoneyRequest = Omit<
  FetchOptions<
    WireOperation<operations['putApiV1MePortfolioById'], 'application/vnd.hommik.v2+json'>
  >,
  'parseAs'
>;
export function putApiV1MePortfolioByIdMoney(
  client: HommikClient,
  options: PutApiV1MePortfolioByIdMoneyRequest,
) {
  return client.execute(
    (signal) =>
      client.rawMoney.PUT('/api/v1/me/portfolio/{id}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'putApiV1MePortfolioByIdMoney',
      method: 'put',
      path: '/api/v1/me/portfolio/{id}',
      canonical: true,
    },
    options.signal,
  );
}
export type PutApiV1MePortfolioByIdMoneyResponse = Awaited<
  ReturnType<typeof putApiV1MePortfolioByIdMoney>
>;

export type PutApiV1MePreferencesRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['putApiV1MePreferences']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function putApiV1MePreferences(client: HommikClient, options: PutApiV1MePreferencesRequest) {
  return client.execute(
    (signal) =>
      client.raw.PUT('/api/v1/me/preferences', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'putApiV1MePreferences', method: 'put', path: '/api/v1/me/preferences' },
    options.signal,
  );
}
export type PutApiV1MePreferencesResponse = Awaited<ReturnType<typeof putApiV1MePreferences>>;

export type PutApiV1MePreferencesV2Request = Omit<
  FetchOptions<WireOperation<operations['putApiV1MePreferences']>>,
  'parseAs'
>;
export function putApiV1MePreferencesV2(
  client: HommikClient,
  options: PutApiV1MePreferencesV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.PUT('/api/v1/me/preferences', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'putApiV1MePreferencesV2',
      method: 'put',
      path: '/api/v1/me/preferences',
      canonical: true,
    },
    options.signal,
  );
}
export type PutApiV1MePreferencesV2Response = Awaited<ReturnType<typeof putApiV1MePreferencesV2>>;

export type PutApiV1MePreferencesMoneyRequest = Omit<
  FetchOptions<
    WireOperation<operations['putApiV1MePreferences'], 'application/vnd.hommik.v2+json'>
  >,
  'parseAs'
>;
export function putApiV1MePreferencesMoney(
  client: HommikClient,
  options: PutApiV1MePreferencesMoneyRequest,
) {
  return client.execute(
    (signal) =>
      client.rawMoney.PUT('/api/v1/me/preferences', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'putApiV1MePreferencesMoney',
      method: 'put',
      path: '/api/v1/me/preferences',
      canonical: true,
    },
    options.signal,
  );
}
export type PutApiV1MePreferencesMoneyResponse = Awaited<
  ReturnType<typeof putApiV1MePreferencesMoney>
>;

export type PutApiV1MePushSettingsRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['putApiV1MePushSettings']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function putApiV1MePushSettings(
  client: HommikClient,
  options: PutApiV1MePushSettingsRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.PUT('/api/v1/me/push-settings', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'putApiV1MePushSettings', method: 'put', path: '/api/v1/me/push-settings' },
    options.signal,
  );
}
export type PutApiV1MePushSettingsResponse = Awaited<ReturnType<typeof putApiV1MePushSettings>>;

export type PutApiV1MePushSettingsV2Request = Omit<
  FetchOptions<WireOperation<operations['putApiV1MePushSettings']>>,
  'parseAs'
>;
export function putApiV1MePushSettingsV2(
  client: HommikClient,
  options: PutApiV1MePushSettingsV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.PUT('/api/v1/me/push-settings', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'putApiV1MePushSettingsV2',
      method: 'put',
      path: '/api/v1/me/push-settings',
      canonical: true,
    },
    options.signal,
  );
}
export type PutApiV1MePushSettingsV2Response = Awaited<ReturnType<typeof putApiV1MePushSettingsV2>>;

export type PutApiV1MeStopsByStopIdRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['putApiV1MeStopsByStopId']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function putApiV1MeStopsByStopId(
  client: HommikClient,
  options: PutApiV1MeStopsByStopIdRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.PUT('/api/v1/me/stops/{stopId}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'putApiV1MeStopsByStopId', method: 'put', path: '/api/v1/me/stops/{stopId}' },
    options.signal,
  );
}
export type PutApiV1MeStopsByStopIdResponse = Awaited<ReturnType<typeof putApiV1MeStopsByStopId>>;

export type PutApiV1MeStopsByStopIdV2Request = Omit<
  FetchOptions<WireOperation<operations['putApiV1MeStopsByStopId']>>,
  'parseAs'
>;
export function putApiV1MeStopsByStopIdV2(
  client: HommikClient,
  options: PutApiV1MeStopsByStopIdV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.PUT('/api/v1/me/stops/{stopId}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'putApiV1MeStopsByStopIdV2',
      method: 'put',
      path: '/api/v1/me/stops/{stopId}',
      canonical: true,
    },
    options.signal,
  );
}
export type PutApiV1MeStopsByStopIdV2Response = Awaited<
  ReturnType<typeof putApiV1MeStopsByStopIdV2>
>;

export type PutApiV1MeTransportFavouritesRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['putApiV1MeTransportFavourites']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function putApiV1MeTransportFavourites(
  client: HommikClient,
  options: PutApiV1MeTransportFavouritesRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.PUT('/api/v1/me/transport/favourites', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    { id: 'putApiV1MeTransportFavourites', method: 'put', path: '/api/v1/me/transport/favourites' },
    options.signal,
  );
}
export type PutApiV1MeTransportFavouritesResponse = Awaited<
  ReturnType<typeof putApiV1MeTransportFavourites>
>;

export type PutApiV1MeTransportFavouritesV2Request = Omit<
  FetchOptions<WireOperation<operations['putApiV1MeTransportFavourites']>>,
  'parseAs'
>;
export function putApiV1MeTransportFavouritesV2(
  client: HommikClient,
  options: PutApiV1MeTransportFavouritesV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.PUT('/api/v1/me/transport/favourites', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'putApiV1MeTransportFavouritesV2',
      method: 'put',
      path: '/api/v1/me/transport/favourites',
      canonical: true,
    },
    options.signal,
  );
}
export type PutApiV1MeTransportFavouritesV2Response = Awaited<
  ReturnType<typeof putApiV1MeTransportFavouritesV2>
>;

export type PutApiV1OnboardingAnswersByQuestionIdRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['putApiV1OnboardingAnswersByQuestionId']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function putApiV1OnboardingAnswersByQuestionId(
  client: HommikClient,
  options: PutApiV1OnboardingAnswersByQuestionIdRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.PUT('/api/v1/onboarding/answers/{questionId}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'putApiV1OnboardingAnswersByQuestionId',
      method: 'put',
      path: '/api/v1/onboarding/answers/{questionId}',
    },
    options.signal,
  );
}
export type PutApiV1OnboardingAnswersByQuestionIdResponse = Awaited<
  ReturnType<typeof putApiV1OnboardingAnswersByQuestionId>
>;

export type PutApiV1OnboardingAnswersByQuestionIdV2Request = Omit<
  FetchOptions<WireOperation<operations['putApiV1OnboardingAnswersByQuestionId']>>,
  'parseAs'
>;
export function putApiV1OnboardingAnswersByQuestionIdV2(
  client: HommikClient,
  options: PutApiV1OnboardingAnswersByQuestionIdV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.PUT('/api/v1/onboarding/answers/{questionId}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'putApiV1OnboardingAnswersByQuestionIdV2',
      method: 'put',
      path: '/api/v1/onboarding/answers/{questionId}',
      canonical: true,
    },
    options.signal,
  );
}
export type PutApiV1OnboardingAnswersByQuestionIdV2Response = Awaited<
  ReturnType<typeof putApiV1OnboardingAnswersByQuestionIdV2>
>;

export type PutApiV1OnboardingDraftsByIdStepsByStepRequest = LegacyRequest<
  Omit<
    FetchOptions<WireOperation<operations['putApiV1OnboardingDraftsByIdStepsByStep']>>,
    'parseAs'
  >,
  'lang' | 'tz'
>;
export function putApiV1OnboardingDraftsByIdStepsByStep(
  client: HommikClient,
  options: PutApiV1OnboardingDraftsByIdStepsByStepRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.PUT('/api/v1/onboarding/drafts/{id}/steps/{step}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'putApiV1OnboardingDraftsByIdStepsByStep',
      method: 'put',
      path: '/api/v1/onboarding/drafts/{id}/steps/{step}',
    },
    options.signal,
  );
}
export type PutApiV1OnboardingDraftsByIdStepsByStepResponse = Awaited<
  ReturnType<typeof putApiV1OnboardingDraftsByIdStepsByStep>
>;

export type PutApiV1OnboardingDraftsByIdStepsByStepV2Request = Omit<
  FetchOptions<WireOperation<operations['putApiV1OnboardingDraftsByIdStepsByStep']>>,
  'parseAs'
>;
export function putApiV1OnboardingDraftsByIdStepsByStepV2(
  client: HommikClient,
  options: PutApiV1OnboardingDraftsByIdStepsByStepV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.PUT('/api/v1/onboarding/drafts/{id}/steps/{step}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'putApiV1OnboardingDraftsByIdStepsByStepV2',
      method: 'put',
      path: '/api/v1/onboarding/drafts/{id}/steps/{step}',
      canonical: true,
    },
    options.signal,
  );
}
export type PutApiV1OnboardingDraftsByIdStepsByStepV2Response = Awaited<
  ReturnType<typeof putApiV1OnboardingDraftsByIdStepsByStepV2>
>;

export type PutApiV1OnboardingDraftsByIdTransportFavouritesRequest = LegacyRequest<
  Omit<
    FetchOptions<WireOperation<operations['putApiV1OnboardingDraftsByIdTransportFavourites']>>,
    'parseAs'
  >,
  'lang' | 'tz'
>;
export function putApiV1OnboardingDraftsByIdTransportFavourites(
  client: HommikClient,
  options: PutApiV1OnboardingDraftsByIdTransportFavouritesRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.PUT('/api/v1/onboarding/drafts/{id}/transport/favourites', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'putApiV1OnboardingDraftsByIdTransportFavourites',
      method: 'put',
      path: '/api/v1/onboarding/drafts/{id}/transport/favourites',
    },
    options.signal,
  );
}
export type PutApiV1OnboardingDraftsByIdTransportFavouritesResponse = Awaited<
  ReturnType<typeof putApiV1OnboardingDraftsByIdTransportFavourites>
>;

export type PutApiV1OnboardingDraftsByIdTransportFavouritesV2Request = Omit<
  FetchOptions<WireOperation<operations['putApiV1OnboardingDraftsByIdTransportFavourites']>>,
  'parseAs'
>;
export function putApiV1OnboardingDraftsByIdTransportFavouritesV2(
  client: HommikClient,
  options: PutApiV1OnboardingDraftsByIdTransportFavouritesV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.PUT('/api/v1/onboarding/drafts/{id}/transport/favourites', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'putApiV1OnboardingDraftsByIdTransportFavouritesV2',
      method: 'put',
      path: '/api/v1/onboarding/drafts/{id}/transport/favourites',
      canonical: true,
    },
    options.signal,
  );
}
export type PutApiV1OnboardingDraftsByIdTransportFavouritesV2Response = Awaited<
  ReturnType<typeof putApiV1OnboardingDraftsByIdTransportFavouritesV2>
>;

export type PutApiV1OnboardingStepsByStepIdRequest = LegacyRequest<
  Omit<FetchOptions<WireOperation<operations['putApiV1OnboardingStepsByStepId']>>, 'parseAs'>,
  'lang' | 'tz'
>;
export function putApiV1OnboardingStepsByStepId(
  client: HommikClient,
  options: PutApiV1OnboardingStepsByStepIdRequest,
) {
  return client.execute(
    (signal) =>
      client.raw.PUT('/api/v1/onboarding/steps/{stepId}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'putApiV1OnboardingStepsByStepId',
      method: 'put',
      path: '/api/v1/onboarding/steps/{stepId}',
    },
    options.signal,
  );
}
export type PutApiV1OnboardingStepsByStepIdResponse = Awaited<
  ReturnType<typeof putApiV1OnboardingStepsByStepId>
>;

export type PutApiV1OnboardingStepsByStepIdV2Request = Omit<
  FetchOptions<WireOperation<operations['putApiV1OnboardingStepsByStepId']>>,
  'parseAs'
>;
export function putApiV1OnboardingStepsByStepIdV2(
  client: HommikClient,
  options: PutApiV1OnboardingStepsByStepIdV2Request,
) {
  return client.execute(
    (signal) =>
      client.rawCanonical.PUT('/api/v1/onboarding/steps/{stepId}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'putApiV1OnboardingStepsByStepIdV2',
      method: 'put',
      path: '/api/v1/onboarding/steps/{stepId}',
      canonical: true,
    },
    options.signal,
  );
}
export type PutApiV1OnboardingStepsByStepIdV2Response = Awaited<
  ReturnType<typeof putApiV1OnboardingStepsByStepIdV2>
>;

export type PutApiV1OnboardingStepsByStepIdMoneyRequest =
  | RequestByPathBody<
      Omit<
        FetchOptions<
          WireOperation<
            operations['putApiV1OnboardingStepsByStepId'],
            'application/vnd.hommik.v2+json'
          >
        >,
        'parseAs'
      >,
      'stepId',
      'location',
      components['schemas']['CanonicalOnboardingLocationInput']
    >
  | RequestByPathBody<
      Omit<
        FetchOptions<
          WireOperation<
            operations['putApiV1OnboardingStepsByStepId'],
            'application/vnd.hommik.v2+json'
          >
        >,
        'parseAs'
      >,
      'stepId',
      'features',
      components['schemas']['CanonicalOnboardingFeaturesInput']
    >
  | RequestByPathBody<
      Omit<
        FetchOptions<
          WireOperation<
            operations['putApiV1OnboardingStepsByStepId'],
            'application/vnd.hommik.v2+json'
          >
        >,
        'parseAs'
      >,
      'stepId',
      'news',
      components['schemas']['CanonicalOnboardingNewsInput']
    >
  | RequestByPathBody<
      Omit<
        FetchOptions<
          WireOperation<
            operations['putApiV1OnboardingStepsByStepId'],
            'application/vnd.hommik.v2+json'
          >
        >,
        'parseAs'
      >,
      'stepId',
      'energy',
      components['schemas']['CanonicalOnboardingEnergyInput']
    >
  | RequestByPathBody<
      Omit<
        FetchOptions<
          WireOperation<
            operations['putApiV1OnboardingStepsByStepId'],
            'application/vnd.hommik.v2+json'
          >
        >,
        'parseAs'
      >,
      'stepId',
      'markets',
      components['schemas']['CanonicalOnboardingMarketsInput']
    >
  | RequestByPathBody<
      Omit<
        FetchOptions<
          WireOperation<
            operations['putApiV1OnboardingStepsByStepId'],
            'application/vnd.hommik.v2+json'
          >
        >,
        'parseAs'
      >,
      'stepId',
      'map',
      components['schemas']['CanonicalOnboardingMapInput']
    >
  | RequestByPathBody<
      Omit<
        FetchOptions<
          WireOperation<
            operations['putApiV1OnboardingStepsByStepId'],
            'application/vnd.hommik.v2+json'
          >
        >,
        'parseAs'
      >,
      'stepId',
      'transport',
      components['schemas']['CanonicalOnboardingTransportInput']
    >
  | RequestByPathBody<
      Omit<
        FetchOptions<
          WireOperation<
            operations['putApiV1OnboardingStepsByStepId'],
            'application/vnd.hommik.v2+json'
          >
        >,
        'parseAs'
      >,
      'stepId',
      'notifications',
      components['schemas']['CanonicalOnboardingNotificationsInput']
    >
  | RequestByPathBody<
      Omit<
        FetchOptions<
          WireOperation<
            operations['putApiV1OnboardingStepsByStepId'],
            'application/vnd.hommik.v2+json'
          >
        >,
        'parseAs'
      >,
      'stepId',
      'display',
      components['schemas']['CanonicalOnboardingDisplayInput']
    >;
export function putApiV1OnboardingStepsByStepIdMoney(
  client: HommikClient,
  options: PutApiV1OnboardingStepsByStepIdMoneyRequest,
) {
  return client.execute(
    (signal) =>
      client.rawMoney.PUT('/api/v1/onboarding/steps/{stepId}', {
        ...options,
        signal: requestSignal(signal, options.signal),
        parseAs: 'json',
      }),
    {
      id: 'putApiV1OnboardingStepsByStepIdMoney',
      method: 'put',
      path: '/api/v1/onboarding/steps/{stepId}',
      canonical: true,
    },
    options.signal,
  );
}
export type PutApiV1OnboardingStepsByStepIdMoneyResponse = Awaited<
  ReturnType<typeof putApiV1OnboardingStepsByStepIdMoney>
>;
