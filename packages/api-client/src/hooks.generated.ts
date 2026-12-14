// Generated from backend/openapi.json; run npm run client:generate.
import {
  skipToken,
  useQuery,
  useMutation,
  useQueryClient,
  type UseQueryOptions,
  type UseMutationOptions,
} from '@tanstack/react-query';
import { useHommikClient } from './react-context.js';
import { queryPolicy, queryRetry, queryRetryDelay } from './policies.js';
import { requestSignal, type HommikApiError } from './client.js';
import * as api from './operations.generated.js';

export function useDeleteApiV1AdminBroadcastsById(
  options?: Omit<
    UseMutationOptions<
      api.DeleteApiV1AdminBroadcastsByIdResponse,
      HommikApiError,
      api.DeleteApiV1AdminBroadcastsByIdRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'deleteApiV1AdminBroadcastsById'],
    mutationFn: (request) => api.deleteApiV1AdminBroadcastsById(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function useDeleteApiV1AdminCuratedStoriesByStoryId(
  options?: Omit<
    UseMutationOptions<
      api.DeleteApiV1AdminCuratedStoriesByStoryIdResponse,
      HommikApiError,
      api.DeleteApiV1AdminCuratedStoriesByStoryIdRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'deleteApiV1AdminCuratedStoriesByStoryId'],
    mutationFn: (request) => api.deleteApiV1AdminCuratedStoriesByStoryId(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function useDeleteApiV1AdminEmailSuppressionsById(
  options?: Omit<
    UseMutationOptions<
      api.DeleteApiV1AdminEmailSuppressionsByIdResponse,
      HommikApiError,
      api.DeleteApiV1AdminEmailSuppressionsByIdRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'deleteApiV1AdminEmailSuppressionsById'],
    mutationFn: (request) => api.deleteApiV1AdminEmailSuppressionsById(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function useDeleteApiV1AdminFeatureFlagsById(
  options?: Omit<
    UseMutationOptions<
      api.DeleteApiV1AdminFeatureFlagsByIdResponse,
      HommikApiError,
      api.DeleteApiV1AdminFeatureFlagsByIdRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'deleteApiV1AdminFeatureFlagsById'],
    mutationFn: (request) => api.deleteApiV1AdminFeatureFlagsById(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function useDeleteApiV1HouseholdsById(
  options?: Omit<
    UseMutationOptions<
      api.DeleteApiV1HouseholdsByIdResponse,
      HommikApiError,
      api.DeleteApiV1HouseholdsByIdRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'deleteApiV1HouseholdsById'],
    mutationFn: (request) => api.deleteApiV1HouseholdsById(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function useDeleteApiV1HouseholdsByIdDevicesByDeviceId(
  options?: Omit<
    UseMutationOptions<
      api.DeleteApiV1HouseholdsByIdDevicesByDeviceIdResponse,
      HommikApiError,
      api.DeleteApiV1HouseholdsByIdDevicesByDeviceIdRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'deleteApiV1HouseholdsByIdDevicesByDeviceId'],
    mutationFn: (request) => api.deleteApiV1HouseholdsByIdDevicesByDeviceId(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function useDeleteApiV1HouseholdsByIdInvitesByInviteId(
  options?: Omit<
    UseMutationOptions<
      api.DeleteApiV1HouseholdsByIdInvitesByInviteIdResponse,
      HommikApiError,
      api.DeleteApiV1HouseholdsByIdInvitesByInviteIdRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'deleteApiV1HouseholdsByIdInvitesByInviteId'],
    mutationFn: (request) => api.deleteApiV1HouseholdsByIdInvitesByInviteId(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function useDeleteApiV1HouseholdsByIdListsByListId(
  options?: Omit<
    UseMutationOptions<
      api.DeleteApiV1HouseholdsByIdListsByListIdResponse,
      HommikApiError,
      api.DeleteApiV1HouseholdsByIdListsByListIdRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'deleteApiV1HouseholdsByIdListsByListId'],
    mutationFn: (request) => api.deleteApiV1HouseholdsByIdListsByListId(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function useDeleteApiV1HouseholdsByIdListsByListIdItemsByItemId(
  options?: Omit<
    UseMutationOptions<
      api.DeleteApiV1HouseholdsByIdListsByListIdItemsByItemIdResponse,
      HommikApiError,
      api.DeleteApiV1HouseholdsByIdListsByListIdItemsByItemIdRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [
      client.id,
      client.getSnapshot(),
      'deleteApiV1HouseholdsByIdListsByListIdItemsByItemId',
    ],
    mutationFn: (request) =>
      api.deleteApiV1HouseholdsByIdListsByListIdItemsByItemId(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function useDeleteApiV1HouseholdsByIdMembersByUserId(
  options?: Omit<
    UseMutationOptions<
      api.DeleteApiV1HouseholdsByIdMembersByUserIdResponse,
      HommikApiError,
      api.DeleteApiV1HouseholdsByIdMembersByUserIdRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'deleteApiV1HouseholdsByIdMembersByUserId'],
    mutationFn: (request) => api.deleteApiV1HouseholdsByIdMembersByUserId(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function useDeleteApiV1HouseholdsByIdNotesByNoteId(
  options?: Omit<
    UseMutationOptions<
      api.DeleteApiV1HouseholdsByIdNotesByNoteIdResponse,
      HommikApiError,
      api.DeleteApiV1HouseholdsByIdNotesByNoteIdRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'deleteApiV1HouseholdsByIdNotesByNoteId'],
    mutationFn: (request) => api.deleteApiV1HouseholdsByIdNotesByNoteId(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function useDeleteApiV1HouseholdsByIdRemindersByReminderId(
  options?: Omit<
    UseMutationOptions<
      api.DeleteApiV1HouseholdsByIdRemindersByReminderIdResponse,
      HommikApiError,
      api.DeleteApiV1HouseholdsByIdRemindersByReminderIdRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [
      client.id,
      client.getSnapshot(),
      'deleteApiV1HouseholdsByIdRemindersByReminderId',
    ],
    mutationFn: (request) => api.deleteApiV1HouseholdsByIdRemindersByReminderId(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function useDeleteApiV1Me(
  options?: Omit<
    UseMutationOptions<api.DeleteApiV1MeResponse, HommikApiError, api.DeleteApiV1MeRequest>,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'deleteApiV1Me'],
    mutationFn: (request) => api.deleteApiV1Me(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function useDeleteApiV1MeAlertRules(
  options?: Omit<
    UseMutationOptions<
      api.DeleteApiV1MeAlertRulesResponse,
      HommikApiError,
      api.DeleteApiV1MeAlertRulesRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'deleteApiV1MeAlertRules'],
    mutationFn: (request) => api.deleteApiV1MeAlertRules(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function useDeleteApiV1MeAlertRulesById(
  options?: Omit<
    UseMutationOptions<
      api.DeleteApiV1MeAlertRulesByIdResponse,
      HommikApiError,
      api.DeleteApiV1MeAlertRulesByIdRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'deleteApiV1MeAlertRulesById'],
    mutationFn: (request) => api.deleteApiV1MeAlertRulesById(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function useDeleteApiV1MeAlertsById(
  options?: Omit<
    UseMutationOptions<
      api.DeleteApiV1MeAlertsByIdResponse,
      HommikApiError,
      api.DeleteApiV1MeAlertsByIdRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'deleteApiV1MeAlertsById'],
    mutationFn: (request) => api.deleteApiV1MeAlertsById(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function useDeleteApiV1MeAutomationsById(
  options?: Omit<
    UseMutationOptions<
      api.DeleteApiV1MeAutomationsByIdResponse,
      HommikApiError,
      api.DeleteApiV1MeAutomationsByIdRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'deleteApiV1MeAutomationsById'],
    mutationFn: (request) => api.deleteApiV1MeAutomationsById(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function useDeleteApiV1MeCalendarsById(
  options?: Omit<
    UseMutationOptions<
      api.DeleteApiV1MeCalendarsByIdResponse,
      HommikApiError,
      api.DeleteApiV1MeCalendarsByIdRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'deleteApiV1MeCalendarsById'],
    mutationFn: (request) => api.deleteApiV1MeCalendarsById(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function useDeleteApiV1MeCalendarsConnectionsById(
  options?: Omit<
    UseMutationOptions<
      api.DeleteApiV1MeCalendarsConnectionsByIdResponse,
      HommikApiError,
      api.DeleteApiV1MeCalendarsConnectionsByIdRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'deleteApiV1MeCalendarsConnectionsById'],
    mutationFn: (request) => api.deleteApiV1MeCalendarsConnectionsById(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function useDeleteApiV1MeDevicesById(
  options?: Omit<
    UseMutationOptions<
      api.DeleteApiV1MeDevicesByIdResponse,
      HommikApiError,
      api.DeleteApiV1MeDevicesByIdRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'deleteApiV1MeDevicesById'],
    mutationFn: (request) => api.deleteApiV1MeDevicesById(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function useDeleteApiV1MeDevicesByIdLogConsentsByConsentId(
  options?: Omit<
    UseMutationOptions<
      api.DeleteApiV1MeDevicesByIdLogConsentsByConsentIdResponse,
      HommikApiError,
      api.DeleteApiV1MeDevicesByIdLogConsentsByConsentIdRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [
      client.id,
      client.getSnapshot(),
      'deleteApiV1MeDevicesByIdLogConsentsByConsentId',
    ],
    mutationFn: (request) => api.deleteApiV1MeDevicesByIdLogConsentsByConsentId(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function useDeleteApiV1MeHistory(
  options?: Omit<
    UseMutationOptions<
      api.DeleteApiV1MeHistoryResponse,
      HommikApiError,
      api.DeleteApiV1MeHistoryRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'deleteApiV1MeHistory'],
    mutationFn: (request) => api.deleteApiV1MeHistory(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function useDeleteApiV1MeImagesById(
  options?: Omit<
    UseMutationOptions<
      api.DeleteApiV1MeImagesByIdResponse,
      HommikApiError,
      api.DeleteApiV1MeImagesByIdRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'deleteApiV1MeImagesById'],
    mutationFn: (request) => api.deleteApiV1MeImagesById(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function useDeleteApiV1MeIntegrationsHomeassistant(
  options?: Omit<
    UseMutationOptions<
      api.DeleteApiV1MeIntegrationsHomeassistantResponse,
      HommikApiError,
      api.DeleteApiV1MeIntegrationsHomeassistantRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'deleteApiV1MeIntegrationsHomeassistant'],
    mutationFn: (request) => api.deleteApiV1MeIntegrationsHomeassistant(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function useDeleteApiV1MeIntegrationsShellyById(
  options?: Omit<
    UseMutationOptions<
      api.DeleteApiV1MeIntegrationsShellyByIdResponse,
      HommikApiError,
      api.DeleteApiV1MeIntegrationsShellyByIdRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'deleteApiV1MeIntegrationsShellyById'],
    mutationFn: (request) => api.deleteApiV1MeIntegrationsShellyById(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function useDeleteApiV1MeNewsFiltersById(
  options?: Omit<
    UseMutationOptions<
      api.DeleteApiV1MeNewsFiltersByIdResponse,
      HommikApiError,
      api.DeleteApiV1MeNewsFiltersByIdRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'deleteApiV1MeNewsFiltersById'],
    mutationFn: (request) => api.deleteApiV1MeNewsFiltersById(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function useDeleteApiV1MeParcelsById(
  options?: Omit<
    UseMutationOptions<
      api.DeleteApiV1MeParcelsByIdResponse,
      HommikApiError,
      api.DeleteApiV1MeParcelsByIdRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'deleteApiV1MeParcelsById'],
    mutationFn: (request) => api.deleteApiV1MeParcelsById(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function useDeleteApiV1MePortfolioById(
  options?: Omit<
    UseMutationOptions<
      api.DeleteApiV1MePortfolioByIdResponse,
      HommikApiError,
      api.DeleteApiV1MePortfolioByIdRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'deleteApiV1MePortfolioById'],
    mutationFn: (request) => api.deleteApiV1MePortfolioById(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function useDeleteApiV1MePushSubscriptionsById(
  options?: Omit<
    UseMutationOptions<
      api.DeleteApiV1MePushSubscriptionsByIdResponse,
      HommikApiError,
      api.DeleteApiV1MePushSubscriptionsByIdRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'deleteApiV1MePushSubscriptionsById'],
    mutationFn: (request) => api.deleteApiV1MePushSubscriptionsById(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function useDeleteApiV1MeSavedByArticleId(
  options?: Omit<
    UseMutationOptions<
      api.DeleteApiV1MeSavedByArticleIdResponse,
      HommikApiError,
      api.DeleteApiV1MeSavedByArticleIdRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'deleteApiV1MeSavedByArticleId'],
    mutationFn: (request) => api.deleteApiV1MeSavedByArticleId(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function useDeleteApiV1MeStopsByStopId(
  options?: Omit<
    UseMutationOptions<
      api.DeleteApiV1MeStopsByStopIdResponse,
      HommikApiError,
      api.DeleteApiV1MeStopsByStopIdRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'deleteApiV1MeStopsByStopId'],
    mutationFn: (request) => api.deleteApiV1MeStopsByStopId(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function useGetApiOpenapiJson<Selected = api.GetApiOpenapiJsonResponse>(
  request: api.GetApiOpenapiJsonRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiOpenapiJsonResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/openapi.json'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiOpenapiJson', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiOpenapiJson(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/openapi.json', operationId: 'getApiOpenapiJson' },
  });
}

export function useGetApiV1AdminAnalytics<Selected = api.GetApiV1AdminAnalyticsResponse>(
  request: api.GetApiV1AdminAnalyticsRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminAnalyticsResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/analytics'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminAnalytics',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminAnalytics(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/admin/analytics', operationId: 'getApiV1AdminAnalytics' },
  });
}

export function useGetApiV1AdminAnalyticsV2<Selected = api.GetApiV1AdminAnalyticsV2Response>(
  request: api.GetApiV1AdminAnalyticsV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminAnalyticsV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/analytics'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminAnalyticsV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminAnalyticsV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/admin/analytics',
      operationId: 'getApiV1AdminAnalyticsV2',
    },
  });
}

export function useGetApiV1AdminAuditLog<Selected = api.GetApiV1AdminAuditLogResponse>(
  request: api.GetApiV1AdminAuditLogRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminAuditLogResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/audit-log'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminAuditLog',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminAuditLog(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/admin/audit-log', operationId: 'getApiV1AdminAuditLog' },
  });
}

export function useGetApiV1AdminAuditLogV2<Selected = api.GetApiV1AdminAuditLogV2Response>(
  request: api.GetApiV1AdminAuditLogV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminAuditLogV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/audit-log'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminAuditLogV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminAuditLogV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/admin/audit-log', operationId: 'getApiV1AdminAuditLogV2' },
  });
}

export function useGetApiV1AdminBroadcasts<Selected = api.GetApiV1AdminBroadcastsResponse>(
  request: api.GetApiV1AdminBroadcastsRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminBroadcastsResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/broadcasts'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminBroadcasts',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminBroadcasts(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/admin/broadcasts',
      operationId: 'getApiV1AdminBroadcasts',
    },
  });
}

export function useGetApiV1AdminBroadcastsV2<Selected = api.GetApiV1AdminBroadcastsV2Response>(
  request: api.GetApiV1AdminBroadcastsV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminBroadcastsV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/broadcasts'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminBroadcastsV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminBroadcastsV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/admin/broadcasts',
      operationId: 'getApiV1AdminBroadcastsV2',
    },
  });
}

export function useGetApiV1AdminClassifierExamples<
  Selected = api.GetApiV1AdminClassifierExamplesResponse,
>(
  request: api.GetApiV1AdminClassifierExamplesRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminClassifierExamplesResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/classifier-examples'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminClassifierExamples',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminClassifierExamples(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/admin/classifier-examples',
      operationId: 'getApiV1AdminClassifierExamples',
    },
  });
}

export function useGetApiV1AdminClassifierExamplesV2<
  Selected = api.GetApiV1AdminClassifierExamplesV2Response,
>(
  request: api.GetApiV1AdminClassifierExamplesV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminClassifierExamplesV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/classifier-examples'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminClassifierExamplesV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminClassifierExamplesV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/admin/classifier-examples',
      operationId: 'getApiV1AdminClassifierExamplesV2',
    },
  });
}

export function useGetApiV1AdminClassifiersAccuracy<
  Selected = api.GetApiV1AdminClassifiersAccuracyResponse,
>(
  request: api.GetApiV1AdminClassifiersAccuracyRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminClassifiersAccuracyResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/classifiers/accuracy'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminClassifiersAccuracy',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminClassifiersAccuracy(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/admin/classifiers/accuracy',
      operationId: 'getApiV1AdminClassifiersAccuracy',
    },
  });
}

export function useGetApiV1AdminClassifiersAccuracyV2<
  Selected = api.GetApiV1AdminClassifiersAccuracyV2Response,
>(
  request: api.GetApiV1AdminClassifiersAccuracyV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminClassifiersAccuracyV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/classifiers/accuracy'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminClassifiersAccuracyV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminClassifiersAccuracyV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/admin/classifiers/accuracy',
      operationId: 'getApiV1AdminClassifiersAccuracyV2',
    },
  });
}

export function useGetApiV1AdminClassifiersStatus<
  Selected = api.GetApiV1AdminClassifiersStatusResponse,
>(
  request: api.GetApiV1AdminClassifiersStatusRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminClassifiersStatusResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/classifiers/status'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminClassifiersStatus',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminClassifiersStatus(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/admin/classifiers/status',
      operationId: 'getApiV1AdminClassifiersStatus',
    },
  });
}

export function useGetApiV1AdminClassifiersStatusV2<
  Selected = api.GetApiV1AdminClassifiersStatusV2Response,
>(
  request: api.GetApiV1AdminClassifiersStatusV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminClassifiersStatusV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/classifiers/status'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminClassifiersStatusV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminClassifiersStatusV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/admin/classifiers/status',
      operationId: 'getApiV1AdminClassifiersStatusV2',
    },
  });
}

export function useGetApiV1AdminClientErrors<Selected = api.GetApiV1AdminClientErrorsResponse>(
  request: api.GetApiV1AdminClientErrorsRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminClientErrorsResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/client-errors'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminClientErrors',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminClientErrors(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/admin/client-errors',
      operationId: 'getApiV1AdminClientErrors',
    },
  });
}

export function useGetApiV1AdminClientErrorsV2<Selected = api.GetApiV1AdminClientErrorsV2Response>(
  request: api.GetApiV1AdminClientErrorsV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminClientErrorsV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/client-errors'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminClientErrorsV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminClientErrorsV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/admin/client-errors',
      operationId: 'getApiV1AdminClientErrorsV2',
    },
  });
}

export function useGetApiV1AdminCuratedStories<Selected = api.GetApiV1AdminCuratedStoriesResponse>(
  request: api.GetApiV1AdminCuratedStoriesRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminCuratedStoriesResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/curated-stories'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminCuratedStories',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminCuratedStories(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/admin/curated-stories',
      operationId: 'getApiV1AdminCuratedStories',
    },
  });
}

export function useGetApiV1AdminCuratedStoriesV2<
  Selected = api.GetApiV1AdminCuratedStoriesV2Response,
>(
  request: api.GetApiV1AdminCuratedStoriesV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminCuratedStoriesV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/curated-stories'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminCuratedStoriesV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminCuratedStoriesV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/admin/curated-stories',
      operationId: 'getApiV1AdminCuratedStoriesV2',
    },
  });
}

export function useGetApiV1AdminDataQuality<Selected = api.GetApiV1AdminDataQualityResponse>(
  request: api.GetApiV1AdminDataQualityRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminDataQualityResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/data-quality'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminDataQuality',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminDataQuality(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/admin/data-quality',
      operationId: 'getApiV1AdminDataQuality',
    },
  });
}

export function useGetApiV1AdminDataQualityV2<Selected = api.GetApiV1AdminDataQualityV2Response>(
  request: api.GetApiV1AdminDataQualityV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminDataQualityV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/data-quality'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminDataQualityV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminDataQualityV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/admin/data-quality',
      operationId: 'getApiV1AdminDataQualityV2',
    },
  });
}

export function useGetApiV1AdminDataQualityAlerts<
  Selected = api.GetApiV1AdminDataQualityAlertsResponse,
>(
  request: api.GetApiV1AdminDataQualityAlertsRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminDataQualityAlertsResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/data-quality/alerts'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminDataQualityAlerts',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminDataQualityAlerts(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/admin/data-quality/alerts',
      operationId: 'getApiV1AdminDataQualityAlerts',
    },
  });
}

export function useGetApiV1AdminDataQualityAlertsV2<
  Selected = api.GetApiV1AdminDataQualityAlertsV2Response,
>(
  request: api.GetApiV1AdminDataQualityAlertsV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminDataQualityAlertsV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/data-quality/alerts'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminDataQualityAlertsV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminDataQualityAlertsV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/admin/data-quality/alerts',
      operationId: 'getApiV1AdminDataQualityAlertsV2',
    },
  });
}

export function useGetApiV1AdminDataSources<Selected = api.GetApiV1AdminDataSourcesResponse>(
  request: api.GetApiV1AdminDataSourcesRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminDataSourcesResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/data-sources'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminDataSources',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminDataSources(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/admin/data-sources',
      operationId: 'getApiV1AdminDataSources',
    },
  });
}

export function useGetApiV1AdminDataSourcesV2<Selected = api.GetApiV1AdminDataSourcesV2Response>(
  request: api.GetApiV1AdminDataSourcesV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminDataSourcesV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/data-sources'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminDataSourcesV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminDataSourcesV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/admin/data-sources',
      operationId: 'getApiV1AdminDataSourcesV2',
    },
  });
}

export function useGetApiV1AdminDeadLetters<Selected = api.GetApiV1AdminDeadLettersResponse>(
  request: api.GetApiV1AdminDeadLettersRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminDeadLettersResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/dead-letters'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminDeadLetters',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminDeadLetters(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/admin/dead-letters',
      operationId: 'getApiV1AdminDeadLetters',
    },
  });
}

export function useGetApiV1AdminDeadLettersV2<Selected = api.GetApiV1AdminDeadLettersV2Response>(
  request: api.GetApiV1AdminDeadLettersV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminDeadLettersV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/dead-letters'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminDeadLettersV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminDeadLettersV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/admin/dead-letters',
      operationId: 'getApiV1AdminDeadLettersV2',
    },
  });
}

export function useGetApiV1AdminDeviceReleases<Selected = api.GetApiV1AdminDeviceReleasesResponse>(
  request: api.GetApiV1AdminDeviceReleasesRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminDeviceReleasesResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/device-releases'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminDeviceReleases',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminDeviceReleases(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/admin/device-releases',
      operationId: 'getApiV1AdminDeviceReleases',
    },
  });
}

export function useGetApiV1AdminDeviceReleasesV2<
  Selected = api.GetApiV1AdminDeviceReleasesV2Response,
>(
  request: api.GetApiV1AdminDeviceReleasesV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminDeviceReleasesV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/device-releases'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminDeviceReleasesV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminDeviceReleasesV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/admin/device-releases',
      operationId: 'getApiV1AdminDeviceReleasesV2',
    },
  });
}

export function useGetApiV1AdminDevices<Selected = api.GetApiV1AdminDevicesResponse>(
  request: api.GetApiV1AdminDevicesRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminDevicesResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/devices'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1AdminDevices', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminDevices(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/admin/devices', operationId: 'getApiV1AdminDevices' },
  });
}

export function useGetApiV1AdminDevicesV2<Selected = api.GetApiV1AdminDevicesV2Response>(
  request: api.GetApiV1AdminDevicesV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminDevicesV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/devices'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminDevicesV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminDevicesV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/admin/devices', operationId: 'getApiV1AdminDevicesV2' },
  });
}

export function useGetApiV1AdminDevicesById<Selected = api.GetApiV1AdminDevicesByIdResponse>(
  request: api.GetApiV1AdminDevicesByIdRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminDevicesByIdResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/devices/{id}'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminDevicesById',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminDevicesById(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/admin/devices/{id}',
      operationId: 'getApiV1AdminDevicesById',
    },
  });
}

export function useGetApiV1AdminDevicesByIdV2<Selected = api.GetApiV1AdminDevicesByIdV2Response>(
  request: api.GetApiV1AdminDevicesByIdV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminDevicesByIdV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/devices/{id}'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminDevicesByIdV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminDevicesByIdV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/admin/devices/{id}',
      operationId: 'getApiV1AdminDevicesByIdV2',
    },
  });
}

export function useGetApiV1AdminDevicesByIdLogRequests<
  Selected = api.GetApiV1AdminDevicesByIdLogRequestsResponse,
>(
  request: api.GetApiV1AdminDevicesByIdLogRequestsRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminDevicesByIdLogRequestsResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/devices/{id}/log-requests'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminDevicesByIdLogRequests',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminDevicesByIdLogRequests(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/admin/devices/{id}/log-requests',
      operationId: 'getApiV1AdminDevicesByIdLogRequests',
    },
  });
}

export function useGetApiV1AdminDevicesByIdLogRequestsV2<
  Selected = api.GetApiV1AdminDevicesByIdLogRequestsV2Response,
>(
  request: api.GetApiV1AdminDevicesByIdLogRequestsV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminDevicesByIdLogRequestsV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/devices/{id}/log-requests'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminDevicesByIdLogRequestsV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminDevicesByIdLogRequestsV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/admin/devices/{id}/log-requests',
      operationId: 'getApiV1AdminDevicesByIdLogRequestsV2',
    },
  });
}

export function useGetApiV1AdminDevicesByIdLogRequestsByRequestId<
  Selected = api.GetApiV1AdminDevicesByIdLogRequestsByRequestIdResponse,
>(
  request: api.GetApiV1AdminDevicesByIdLogRequestsByRequestIdRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<
      api.GetApiV1AdminDevicesByIdLogRequestsByRequestIdResponse,
      HommikApiError,
      Selected
    >,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/devices/{id}/log-requests/{requestId}'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminDevicesByIdLogRequestsByRequestId',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminDevicesByIdLogRequestsByRequestId(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/admin/devices/{id}/log-requests/{requestId}',
      operationId: 'getApiV1AdminDevicesByIdLogRequestsByRequestId',
    },
  });
}

export function useGetApiV1AdminDevicesByIdLogRequestsByRequestIdV2<
  Selected = api.GetApiV1AdminDevicesByIdLogRequestsByRequestIdV2Response,
>(
  request: api.GetApiV1AdminDevicesByIdLogRequestsByRequestIdV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<
      api.GetApiV1AdminDevicesByIdLogRequestsByRequestIdV2Response,
      HommikApiError,
      Selected
    >,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/devices/{id}/log-requests/{requestId}'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminDevicesByIdLogRequestsByRequestIdV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminDevicesByIdLogRequestsByRequestIdV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/admin/devices/{id}/log-requests/{requestId}',
      operationId: 'getApiV1AdminDevicesByIdLogRequestsByRequestIdV2',
    },
  });
}

export function useGetApiV1AdminEmailDeliveries<
  Selected = api.GetApiV1AdminEmailDeliveriesResponse,
>(
  request: api.GetApiV1AdminEmailDeliveriesRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminEmailDeliveriesResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/email/deliveries'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminEmailDeliveries',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminEmailDeliveries(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/admin/email/deliveries',
      operationId: 'getApiV1AdminEmailDeliveries',
    },
  });
}

export function useGetApiV1AdminEmailDeliveriesV2<
  Selected = api.GetApiV1AdminEmailDeliveriesV2Response,
>(
  request: api.GetApiV1AdminEmailDeliveriesV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminEmailDeliveriesV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/email/deliveries'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminEmailDeliveriesV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminEmailDeliveriesV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/admin/email/deliveries',
      operationId: 'getApiV1AdminEmailDeliveriesV2',
    },
  });
}

export function useGetApiV1AdminEmailSuppressions<
  Selected = api.GetApiV1AdminEmailSuppressionsResponse,
>(
  request: api.GetApiV1AdminEmailSuppressionsRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminEmailSuppressionsResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/email/suppressions'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminEmailSuppressions',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminEmailSuppressions(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/admin/email/suppressions',
      operationId: 'getApiV1AdminEmailSuppressions',
    },
  });
}

export function useGetApiV1AdminEmailSuppressionsV2<
  Selected = api.GetApiV1AdminEmailSuppressionsV2Response,
>(
  request: api.GetApiV1AdminEmailSuppressionsV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminEmailSuppressionsV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/email/suppressions'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminEmailSuppressionsV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminEmailSuppressionsV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/admin/email/suppressions',
      operationId: 'getApiV1AdminEmailSuppressionsV2',
    },
  });
}

export function useGetApiV1AdminExperiments<Selected = api.GetApiV1AdminExperimentsResponse>(
  request: api.GetApiV1AdminExperimentsRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminExperimentsResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/experiments'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminExperiments',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminExperiments(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/admin/experiments',
      operationId: 'getApiV1AdminExperiments',
    },
  });
}

export function useGetApiV1AdminExperimentsV2<Selected = api.GetApiV1AdminExperimentsV2Response>(
  request: api.GetApiV1AdminExperimentsV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminExperimentsV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/experiments'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminExperimentsV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminExperimentsV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/admin/experiments',
      operationId: 'getApiV1AdminExperimentsV2',
    },
  });
}

export function useGetApiV1AdminExperimentsByIdResults<
  Selected = api.GetApiV1AdminExperimentsByIdResultsResponse,
>(
  request: api.GetApiV1AdminExperimentsByIdResultsRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminExperimentsByIdResultsResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/experiments/{id}/results'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminExperimentsByIdResults',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminExperimentsByIdResults(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/admin/experiments/{id}/results',
      operationId: 'getApiV1AdminExperimentsByIdResults',
    },
  });
}

export function useGetApiV1AdminExperimentsByIdResultsV2<
  Selected = api.GetApiV1AdminExperimentsByIdResultsV2Response,
>(
  request: api.GetApiV1AdminExperimentsByIdResultsV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminExperimentsByIdResultsV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/experiments/{id}/results'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminExperimentsByIdResultsV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminExperimentsByIdResultsV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/admin/experiments/{id}/results',
      operationId: 'getApiV1AdminExperimentsByIdResultsV2',
    },
  });
}

export function useGetApiV1AdminFeatureFlags<Selected = api.GetApiV1AdminFeatureFlagsResponse>(
  request: api.GetApiV1AdminFeatureFlagsRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminFeatureFlagsResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/feature-flags'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminFeatureFlags',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminFeatureFlags(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/admin/feature-flags',
      operationId: 'getApiV1AdminFeatureFlags',
    },
  });
}

export function useGetApiV1AdminFeatureFlagsV2<Selected = api.GetApiV1AdminFeatureFlagsV2Response>(
  request: api.GetApiV1AdminFeatureFlagsV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminFeatureFlagsV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/feature-flags'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminFeatureFlagsV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminFeatureFlagsV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/admin/feature-flags',
      operationId: 'getApiV1AdminFeatureFlagsV2',
    },
  });
}

export function useGetApiV1AdminFeatureFlagsCatalog<
  Selected = api.GetApiV1AdminFeatureFlagsCatalogResponse,
>(
  request: api.GetApiV1AdminFeatureFlagsCatalogRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminFeatureFlagsCatalogResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/feature-flags/catalog'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminFeatureFlagsCatalog',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminFeatureFlagsCatalog(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/admin/feature-flags/catalog',
      operationId: 'getApiV1AdminFeatureFlagsCatalog',
    },
  });
}

export function useGetApiV1AdminFeatureFlagsCatalogV2<
  Selected = api.GetApiV1AdminFeatureFlagsCatalogV2Response,
>(
  request: api.GetApiV1AdminFeatureFlagsCatalogV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminFeatureFlagsCatalogV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/feature-flags/catalog'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminFeatureFlagsCatalogV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminFeatureFlagsCatalogV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/admin/feature-flags/catalog',
      operationId: 'getApiV1AdminFeatureFlagsCatalogV2',
    },
  });
}

export function useGetApiV1AdminFeatureFlagsEvaluate<
  Selected = api.GetApiV1AdminFeatureFlagsEvaluateResponse,
>(
  request: api.GetApiV1AdminFeatureFlagsEvaluateRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminFeatureFlagsEvaluateResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/feature-flags/evaluate'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminFeatureFlagsEvaluate',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminFeatureFlagsEvaluate(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/admin/feature-flags/evaluate',
      operationId: 'getApiV1AdminFeatureFlagsEvaluate',
    },
  });
}

export function useGetApiV1AdminFeatureFlagsEvaluateV2<
  Selected = api.GetApiV1AdminFeatureFlagsEvaluateV2Response,
>(
  request: api.GetApiV1AdminFeatureFlagsEvaluateV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminFeatureFlagsEvaluateV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/feature-flags/evaluate'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminFeatureFlagsEvaluateV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminFeatureFlagsEvaluateV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/admin/feature-flags/evaluate',
      operationId: 'getApiV1AdminFeatureFlagsEvaluateV2',
    },
  });
}

export function useGetApiV1AdminFeedback<Selected = api.GetApiV1AdminFeedbackResponse>(
  request: api.GetApiV1AdminFeedbackRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminFeedbackResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/feedback'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminFeedback',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminFeedback(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/admin/feedback', operationId: 'getApiV1AdminFeedback' },
  });
}

export function useGetApiV1AdminFeedbackV2<Selected = api.GetApiV1AdminFeedbackV2Response>(
  request: api.GetApiV1AdminFeedbackV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminFeedbackV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/feedback'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminFeedbackV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminFeedbackV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/admin/feedback', operationId: 'getApiV1AdminFeedbackV2' },
  });
}

export function useGetApiV1AdminFeeds<Selected = api.GetApiV1AdminFeedsResponse>(
  request: api.GetApiV1AdminFeedsRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminFeedsResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/feeds'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1AdminFeeds', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminFeeds(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/admin/feeds', operationId: 'getApiV1AdminFeeds' },
  });
}

export function useGetApiV1AdminFeedsV2<Selected = api.GetApiV1AdminFeedsV2Response>(
  request: api.GetApiV1AdminFeedsV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminFeedsV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/feeds'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1AdminFeedsV2', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminFeedsV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/admin/feeds', operationId: 'getApiV1AdminFeedsV2' },
  });
}

export function useGetApiV1AdminForecast<Selected = api.GetApiV1AdminForecastResponse>(
  request: api.GetApiV1AdminForecastRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminForecastResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/forecast'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminForecast',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminForecast(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/admin/forecast', operationId: 'getApiV1AdminForecast' },
  });
}

export function useGetApiV1AdminForecastV2<Selected = api.GetApiV1AdminForecastV2Response>(
  request: api.GetApiV1AdminForecastV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminForecastV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/forecast'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminForecastV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminForecastV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/admin/forecast', operationId: 'getApiV1AdminForecastV2' },
  });
}

export function useGetApiV1AdminJobCatalog<Selected = api.GetApiV1AdminJobCatalogResponse>(
  request: api.GetApiV1AdminJobCatalogRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminJobCatalogResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/job-catalog'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminJobCatalog',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminJobCatalog(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/admin/job-catalog',
      operationId: 'getApiV1AdminJobCatalog',
    },
  });
}

export function useGetApiV1AdminJobCatalogV2<Selected = api.GetApiV1AdminJobCatalogV2Response>(
  request: api.GetApiV1AdminJobCatalogV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminJobCatalogV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/job-catalog'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminJobCatalogV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminJobCatalogV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/admin/job-catalog',
      operationId: 'getApiV1AdminJobCatalogV2',
    },
  });
}

export function useGetApiV1AdminJobRequests<Selected = api.GetApiV1AdminJobRequestsResponse>(
  request: api.GetApiV1AdminJobRequestsRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminJobRequestsResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/job-requests'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminJobRequests',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminJobRequests(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/admin/job-requests',
      operationId: 'getApiV1AdminJobRequests',
    },
  });
}

export function useGetApiV1AdminJobRequestsV2<Selected = api.GetApiV1AdminJobRequestsV2Response>(
  request: api.GetApiV1AdminJobRequestsV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminJobRequestsV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/job-requests'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminJobRequestsV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminJobRequestsV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/admin/job-requests',
      operationId: 'getApiV1AdminJobRequestsV2',
    },
  });
}

export function useGetApiV1AdminJobs<Selected = api.GetApiV1AdminJobsResponse>(
  request: api.GetApiV1AdminJobsRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminJobsResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/jobs'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1AdminJobs', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminJobs(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/admin/jobs', operationId: 'getApiV1AdminJobs' },
  });
}

export function useGetApiV1AdminJobsV2<Selected = api.GetApiV1AdminJobsV2Response>(
  request: api.GetApiV1AdminJobsV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminJobsV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/jobs'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1AdminJobsV2', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminJobsV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/admin/jobs', operationId: 'getApiV1AdminJobsV2' },
  });
}

export function useGetApiV1AdminOnboardingFunnel<
  Selected = api.GetApiV1AdminOnboardingFunnelResponse,
>(
  request: api.GetApiV1AdminOnboardingFunnelRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminOnboardingFunnelResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/onboarding/funnel'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminOnboardingFunnel',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminOnboardingFunnel(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/admin/onboarding/funnel',
      operationId: 'getApiV1AdminOnboardingFunnel',
    },
  });
}

export function useGetApiV1AdminOnboardingFunnelV2<
  Selected = api.GetApiV1AdminOnboardingFunnelV2Response,
>(
  request: api.GetApiV1AdminOnboardingFunnelV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminOnboardingFunnelV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/onboarding/funnel'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminOnboardingFunnelV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminOnboardingFunnelV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/admin/onboarding/funnel',
      operationId: 'getApiV1AdminOnboardingFunnelV2',
    },
  });
}

export function useGetApiV1AdminStatsDevices<Selected = api.GetApiV1AdminStatsDevicesResponse>(
  request: api.GetApiV1AdminStatsDevicesRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminStatsDevicesResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/stats/devices'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminStatsDevices',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminStatsDevices(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/admin/stats/devices',
      operationId: 'getApiV1AdminStatsDevices',
    },
  });
}

export function useGetApiV1AdminStatsDevicesV2<Selected = api.GetApiV1AdminStatsDevicesV2Response>(
  request: api.GetApiV1AdminStatsDevicesV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminStatsDevicesV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/stats/devices'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminStatsDevicesV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminStatsDevicesV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/admin/stats/devices',
      operationId: 'getApiV1AdminStatsDevicesV2',
    },
  });
}

export function useGetApiV1AdminStatsOnboarding<
  Selected = api.GetApiV1AdminStatsOnboardingResponse,
>(
  request: api.GetApiV1AdminStatsOnboardingRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminStatsOnboardingResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/stats/onboarding'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminStatsOnboarding',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminStatsOnboarding(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/admin/stats/onboarding',
      operationId: 'getApiV1AdminStatsOnboarding',
    },
  });
}

export function useGetApiV1AdminStatsOnboardingV2<
  Selected = api.GetApiV1AdminStatsOnboardingV2Response,
>(
  request: api.GetApiV1AdminStatsOnboardingV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminStatsOnboardingV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/stats/onboarding'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminStatsOnboardingV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminStatsOnboardingV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/admin/stats/onboarding',
      operationId: 'getApiV1AdminStatsOnboardingV2',
    },
  });
}

export function useGetApiV1AdminStatsStorage<Selected = api.GetApiV1AdminStatsStorageResponse>(
  request: api.GetApiV1AdminStatsStorageRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminStatsStorageResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/stats/storage'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminStatsStorage',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminStatsStorage(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/admin/stats/storage',
      operationId: 'getApiV1AdminStatsStorage',
    },
  });
}

export function useGetApiV1AdminStatsStorageV2<Selected = api.GetApiV1AdminStatsStorageV2Response>(
  request: api.GetApiV1AdminStatsStorageV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminStatsStorageV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/stats/storage'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminStatsStorageV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminStatsStorageV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/admin/stats/storage',
      operationId: 'getApiV1AdminStatsStorageV2',
    },
  });
}

export function useGetApiV1AdminStatsSystem<Selected = api.GetApiV1AdminStatsSystemResponse>(
  request: api.GetApiV1AdminStatsSystemRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminStatsSystemResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/stats/system'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminStatsSystem',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminStatsSystem(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/admin/stats/system',
      operationId: 'getApiV1AdminStatsSystem',
    },
  });
}

export function useGetApiV1AdminStatsSystemV2<Selected = api.GetApiV1AdminStatsSystemV2Response>(
  request: api.GetApiV1AdminStatsSystemV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminStatsSystemV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/stats/system'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminStatsSystemV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminStatsSystemV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/admin/stats/system',
      operationId: 'getApiV1AdminStatsSystemV2',
    },
  });
}

export function useGetApiV1AdminStatsUsage<Selected = api.GetApiV1AdminStatsUsageResponse>(
  request: api.GetApiV1AdminStatsUsageRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminStatsUsageResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/stats/usage'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminStatsUsage',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminStatsUsage(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/admin/stats/usage',
      operationId: 'getApiV1AdminStatsUsage',
    },
  });
}

export function useGetApiV1AdminStatsUsageV2<Selected = api.GetApiV1AdminStatsUsageV2Response>(
  request: api.GetApiV1AdminStatsUsageV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminStatsUsageV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/stats/usage'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminStatsUsageV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminStatsUsageV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/admin/stats/usage',
      operationId: 'getApiV1AdminStatsUsageV2',
    },
  });
}

export function useGetApiV1AdminStatsUsers<Selected = api.GetApiV1AdminStatsUsersResponse>(
  request: api.GetApiV1AdminStatsUsersRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminStatsUsersResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/stats/users'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminStatsUsers',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminStatsUsers(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/admin/stats/users',
      operationId: 'getApiV1AdminStatsUsers',
    },
  });
}

export function useGetApiV1AdminStatsUsersV2<Selected = api.GetApiV1AdminStatsUsersV2Response>(
  request: api.GetApiV1AdminStatsUsersV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminStatsUsersV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/stats/users'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminStatsUsersV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminStatsUsersV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/admin/stats/users',
      operationId: 'getApiV1AdminStatsUsersV2',
    },
  });
}

export function useGetApiV1AdminStatus<Selected = api.GetApiV1AdminStatusResponse>(
  request: api.GetApiV1AdminStatusRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminStatusResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/status'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1AdminStatus', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminStatus(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/admin/status', operationId: 'getApiV1AdminStatus' },
  });
}

export function useGetApiV1AdminStatusV2<Selected = api.GetApiV1AdminStatusV2Response>(
  request: api.GetApiV1AdminStatusV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminStatusV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/status'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1AdminStatusV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminStatusV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/admin/status', operationId: 'getApiV1AdminStatusV2' },
  });
}

export function useGetApiV1AdminUsers<Selected = api.GetApiV1AdminUsersResponse>(
  request: api.GetApiV1AdminUsersRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminUsersResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/users'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1AdminUsers', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminUsers(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/admin/users', operationId: 'getApiV1AdminUsers' },
  });
}

export function useGetApiV1AdminUsersV2<Selected = api.GetApiV1AdminUsersV2Response>(
  request: api.GetApiV1AdminUsersV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1AdminUsersV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/admin/users'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1AdminUsersV2', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AdminUsersV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/admin/users', operationId: 'getApiV1AdminUsersV2' },
  });
}

export function useGetApiV1AuthMe<Selected = api.GetApiV1AuthMeResponse>(
  request: api.GetApiV1AuthMeRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1AuthMeResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/auth/me'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1AuthMe', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AuthMe(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/auth/me', operationId: 'getApiV1AuthMe' },
  });
}

export function useGetApiV1AuthMeV2<Selected = api.GetApiV1AuthMeV2Response>(
  request: api.GetApiV1AuthMeV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1AuthMeV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/auth/me'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1AuthMeV2', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1AuthMeV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/auth/me', operationId: 'getApiV1AuthMeV2' },
  });
}

export function useGetApiV1BalticGrid<Selected = api.GetApiV1BalticGridResponse>(
  request: api.GetApiV1BalticGridRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1BalticGridResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/baltic/grid'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1BalticGrid', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1BalticGrid(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/baltic/grid', operationId: 'getApiV1BalticGrid' },
  });
}

export function useGetApiV1BalticGridV2<Selected = api.GetApiV1BalticGridV2Response>(
  request: api.GetApiV1BalticGridV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1BalticGridV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/baltic/grid'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1BalticGridV2', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1BalticGridV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/baltic/grid', operationId: 'getApiV1BalticGridV2' },
  });
}

export function useGetApiV1BalticIncidents<Selected = api.GetApiV1BalticIncidentsResponse>(
  request: api.GetApiV1BalticIncidentsRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1BalticIncidentsResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/baltic/incidents'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1BalticIncidents',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1BalticIncidents(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/baltic/incidents',
      operationId: 'getApiV1BalticIncidents',
    },
  });
}

export function useGetApiV1BalticIncidentsV2<Selected = api.GetApiV1BalticIncidentsV2Response>(
  request: api.GetApiV1BalticIncidentsV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1BalticIncidentsV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/baltic/incidents'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1BalticIncidentsV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1BalticIncidentsV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/baltic/incidents',
      operationId: 'getApiV1BalticIncidentsV2',
    },
  });
}

export function useGetApiV1BalticInterconnectors<
  Selected = api.GetApiV1BalticInterconnectorsResponse,
>(
  request: api.GetApiV1BalticInterconnectorsRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1BalticInterconnectorsResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/baltic/interconnectors'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1BalticInterconnectors',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1BalticInterconnectors(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/baltic/interconnectors',
      operationId: 'getApiV1BalticInterconnectors',
    },
  });
}

export function useGetApiV1BalticInterconnectorsV2<
  Selected = api.GetApiV1BalticInterconnectorsV2Response,
>(
  request: api.GetApiV1BalticInterconnectorsV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1BalticInterconnectorsV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/baltic/interconnectors'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1BalticInterconnectorsV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1BalticInterconnectorsV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/baltic/interconnectors',
      operationId: 'getApiV1BalticInterconnectorsV2',
    },
  });
}

export function useGetApiV1BalticShips<Selected = api.GetApiV1BalticShipsResponse>(
  request: api.GetApiV1BalticShipsRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1BalticShipsResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/baltic/ships'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1BalticShips', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1BalticShips(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/baltic/ships', operationId: 'getApiV1BalticShips' },
  });
}

export function useGetApiV1BalticShipsV2<Selected = api.GetApiV1BalticShipsV2Response>(
  request: api.GetApiV1BalticShipsV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1BalticShipsV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/baltic/ships'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1BalticShipsV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1BalticShipsV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/baltic/ships', operationId: 'getApiV1BalticShipsV2' },
  });
}

export function useGetApiV1CalendarHolidays<Selected = api.GetApiV1CalendarHolidaysResponse>(
  request: api.GetApiV1CalendarHolidaysRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1CalendarHolidaysResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/calendar/holidays'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1CalendarHolidays',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1CalendarHolidays(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/calendar/holidays',
      operationId: 'getApiV1CalendarHolidays',
    },
  });
}

export function useGetApiV1CalendarHolidaysV2<Selected = api.GetApiV1CalendarHolidaysV2Response>(
  request: api.GetApiV1CalendarHolidaysV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1CalendarHolidaysV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/calendar/holidays'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1CalendarHolidaysV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1CalendarHolidaysV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/calendar/holidays',
      operationId: 'getApiV1CalendarHolidaysV2',
    },
  });
}

export function useGetApiV1CalendarToday<Selected = api.GetApiV1CalendarTodayResponse>(
  request: api.GetApiV1CalendarTodayRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1CalendarTodayResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/calendar/today'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1CalendarToday',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1CalendarToday(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/calendar/today', operationId: 'getApiV1CalendarToday' },
  });
}

export function useGetApiV1CalendarTodayV2<Selected = api.GetApiV1CalendarTodayV2Response>(
  request: api.GetApiV1CalendarTodayV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1CalendarTodayV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/calendar/today'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1CalendarTodayV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1CalendarTodayV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/calendar/today', operationId: 'getApiV1CalendarTodayV2' },
  });
}

export function useGetApiV1Capabilities<Selected = api.GetApiV1CapabilitiesResponse>(
  request: api.GetApiV1CapabilitiesRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1CapabilitiesResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/capabilities'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1Capabilities', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1Capabilities(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/capabilities', operationId: 'getApiV1Capabilities' },
  });
}

export function useGetApiV1CapabilitiesV2<Selected = api.GetApiV1CapabilitiesV2Response>(
  request: api.GetApiV1CapabilitiesV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1CapabilitiesV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/capabilities'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1CapabilitiesV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1CapabilitiesV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/capabilities', operationId: 'getApiV1CapabilitiesV2' },
  });
}

export function useGetApiV1CatalogEnergy<Selected = api.GetApiV1CatalogEnergyResponse>(
  request: api.GetApiV1CatalogEnergyRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1CatalogEnergyResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/catalog/energy'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1CatalogEnergy',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1CatalogEnergy(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/catalog/energy', operationId: 'getApiV1CatalogEnergy' },
  });
}

export function useGetApiV1CatalogEnergyV2<Selected = api.GetApiV1CatalogEnergyV2Response>(
  request: api.GetApiV1CatalogEnergyV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1CatalogEnergyV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/catalog/energy'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1CatalogEnergyV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1CatalogEnergyV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/catalog/energy', operationId: 'getApiV1CatalogEnergyV2' },
  });
}

export function useGetApiV1CatalogFeatures<Selected = api.GetApiV1CatalogFeaturesResponse>(
  request: api.GetApiV1CatalogFeaturesRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1CatalogFeaturesResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/catalog/features'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1CatalogFeatures',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1CatalogFeatures(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/catalog/features',
      operationId: 'getApiV1CatalogFeatures',
    },
  });
}

export function useGetApiV1CatalogFeaturesV2<Selected = api.GetApiV1CatalogFeaturesV2Response>(
  request: api.GetApiV1CatalogFeaturesV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1CatalogFeaturesV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/catalog/features'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1CatalogFeaturesV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1CatalogFeaturesV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/catalog/features',
      operationId: 'getApiV1CatalogFeaturesV2',
    },
  });
}

export function useGetApiV1CatalogI18n<Selected = api.GetApiV1CatalogI18nResponse>(
  request: api.GetApiV1CatalogI18nRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1CatalogI18nResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/catalog/i18n'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1CatalogI18n', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1CatalogI18n(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/catalog/i18n', operationId: 'getApiV1CatalogI18n' },
  });
}

export function useGetApiV1CatalogI18nV2<Selected = api.GetApiV1CatalogI18nV2Response>(
  request: api.GetApiV1CatalogI18nV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1CatalogI18nV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/catalog/i18n'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1CatalogI18nV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1CatalogI18nV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/catalog/i18n', operationId: 'getApiV1CatalogI18nV2' },
  });
}

export function useGetApiV1CatalogMap<Selected = api.GetApiV1CatalogMapResponse>(
  request: api.GetApiV1CatalogMapRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1CatalogMapResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/catalog/map'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1CatalogMap', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1CatalogMap(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/catalog/map', operationId: 'getApiV1CatalogMap' },
  });
}

export function useGetApiV1CatalogMapV2<Selected = api.GetApiV1CatalogMapV2Response>(
  request: api.GetApiV1CatalogMapV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1CatalogMapV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/catalog/map'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1CatalogMapV2', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1CatalogMapV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/catalog/map', operationId: 'getApiV1CatalogMapV2' },
  });
}

export function useGetApiV1CatalogMarketsPresets<
  Selected = api.GetApiV1CatalogMarketsPresetsResponse,
>(
  request: api.GetApiV1CatalogMarketsPresetsRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1CatalogMarketsPresetsResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/catalog/markets/presets'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1CatalogMarketsPresets',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1CatalogMarketsPresets(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/catalog/markets/presets',
      operationId: 'getApiV1CatalogMarketsPresets',
    },
  });
}

export function useGetApiV1CatalogMarketsPresetsV2<
  Selected = api.GetApiV1CatalogMarketsPresetsV2Response,
>(
  request: api.GetApiV1CatalogMarketsPresetsV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1CatalogMarketsPresetsV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/catalog/markets/presets'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1CatalogMarketsPresetsV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1CatalogMarketsPresetsV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/catalog/markets/presets',
      operationId: 'getApiV1CatalogMarketsPresetsV2',
    },
  });
}

export function useGetApiV1CatalogNews<Selected = api.GetApiV1CatalogNewsResponse>(
  request: api.GetApiV1CatalogNewsRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1CatalogNewsResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/catalog/news'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1CatalogNews', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1CatalogNews(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/catalog/news', operationId: 'getApiV1CatalogNews' },
  });
}

export function useGetApiV1CatalogNewsV2<Selected = api.GetApiV1CatalogNewsV2Response>(
  request: api.GetApiV1CatalogNewsV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1CatalogNewsV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/catalog/news'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1CatalogNewsV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1CatalogNewsV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/catalog/news', operationId: 'getApiV1CatalogNewsV2' },
  });
}

export function useGetApiV1Chokepoints<Selected = api.GetApiV1ChokepointsResponse>(
  request: api.GetApiV1ChokepointsRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1ChokepointsResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/chokepoints'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1Chokepoints', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1Chokepoints(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/chokepoints', operationId: 'getApiV1Chokepoints' },
  });
}

export function useGetApiV1ChokepointsV2<Selected = api.GetApiV1ChokepointsV2Response>(
  request: api.GetApiV1ChokepointsV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1ChokepointsV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/chokepoints'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1ChokepointsV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1ChokepointsV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/chokepoints', operationId: 'getApiV1ChokepointsV2' },
  });
}

export function useGetApiV1Cities<Selected = api.GetApiV1CitiesResponse>(
  request: api.GetApiV1CitiesRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1CitiesResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/cities'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1Cities', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1Cities(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/cities', operationId: 'getApiV1Cities' },
  });
}

export function useGetApiV1CitiesV2<Selected = api.GetApiV1CitiesV2Response>(
  request: api.GetApiV1CitiesV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1CitiesV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/cities'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1CitiesV2', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1CitiesV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/cities', operationId: 'getApiV1CitiesV2' },
  });
}

export function useGetApiV1CitiesNearest<Selected = api.GetApiV1CitiesNearestResponse>(
  request: api.GetApiV1CitiesNearestRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1CitiesNearestResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/cities/nearest'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1CitiesNearest',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1CitiesNearest(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/cities/nearest', operationId: 'getApiV1CitiesNearest' },
  });
}

export function useGetApiV1CitiesNearestV2<Selected = api.GetApiV1CitiesNearestV2Response>(
  request: api.GetApiV1CitiesNearestV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1CitiesNearestV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/cities/nearest'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1CitiesNearestV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1CitiesNearestV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/cities/nearest', operationId: 'getApiV1CitiesNearestV2' },
  });
}

export function useGetApiV1CountriesByIso2<Selected = api.GetApiV1CountriesByIso2Response>(
  request: api.GetApiV1CountriesByIso2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1CountriesByIso2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/countries/{iso2}'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1CountriesByIso2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1CountriesByIso2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/countries/{iso2}',
      operationId: 'getApiV1CountriesByIso2',
    },
  });
}

export function useGetApiV1CountriesByIso2V2<Selected = api.GetApiV1CountriesByIso2V2Response>(
  request: api.GetApiV1CountriesByIso2V2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1CountriesByIso2V2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/countries/{iso2}'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1CountriesByIso2V2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1CountriesByIso2V2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/countries/{iso2}',
      operationId: 'getApiV1CountriesByIso2V2',
    },
  });
}

export function useGetApiV1CountriesByIso2Timeline<
  Selected = api.GetApiV1CountriesByIso2TimelineResponse,
>(
  request: api.GetApiV1CountriesByIso2TimelineRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1CountriesByIso2TimelineResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/countries/{iso2}/timeline'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1CountriesByIso2Timeline',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1CountriesByIso2Timeline(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/countries/{iso2}/timeline',
      operationId: 'getApiV1CountriesByIso2Timeline',
    },
  });
}

export function useGetApiV1CountriesByIso2TimelineV2<
  Selected = api.GetApiV1CountriesByIso2TimelineV2Response,
>(
  request: api.GetApiV1CountriesByIso2TimelineV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1CountriesByIso2TimelineV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/countries/{iso2}/timeline'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1CountriesByIso2TimelineV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1CountriesByIso2TimelineV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/countries/{iso2}/timeline',
      operationId: 'getApiV1CountriesByIso2TimelineV2',
    },
  });
}

export function useGetApiV1Currency<Selected = api.GetApiV1CurrencyResponse>(
  request: api.GetApiV1CurrencyRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1CurrencyResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/currency'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1Currency', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1Currency(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/currency', operationId: 'getApiV1Currency' },
  });
}

export function useGetApiV1CurrencyV2<Selected = api.GetApiV1CurrencyV2Response>(
  request: api.GetApiV1CurrencyV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1CurrencyV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/currency'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1CurrencyV2', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1CurrencyV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/currency', operationId: 'getApiV1CurrencyV2' },
  });
}

export function useGetApiV1CurrencyConvert<Selected = api.GetApiV1CurrencyConvertResponse>(
  request: api.GetApiV1CurrencyConvertRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1CurrencyConvertResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/currency/convert'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1CurrencyConvert',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1CurrencyConvert(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/currency/convert',
      operationId: 'getApiV1CurrencyConvert',
    },
  });
}

export function useGetApiV1CurrencyConvertV2<Selected = api.GetApiV1CurrencyConvertV2Response>(
  request: api.GetApiV1CurrencyConvertV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1CurrencyConvertV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/currency/convert'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1CurrencyConvertV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1CurrencyConvertV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/currency/convert',
      operationId: 'getApiV1CurrencyConvertV2',
    },
  });
}

export function useGetApiV1CurrencyHistory<Selected = api.GetApiV1CurrencyHistoryResponse>(
  request: api.GetApiV1CurrencyHistoryRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1CurrencyHistoryResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/currency/history'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1CurrencyHistory',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1CurrencyHistory(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/currency/history',
      operationId: 'getApiV1CurrencyHistory',
    },
  });
}

export function useGetApiV1CurrencyHistoryV2<Selected = api.GetApiV1CurrencyHistoryV2Response>(
  request: api.GetApiV1CurrencyHistoryV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1CurrencyHistoryV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/currency/history'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1CurrencyHistoryV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1CurrencyHistoryV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/currency/history',
      operationId: 'getApiV1CurrencyHistoryV2',
    },
  });
}

export function useGetApiV1Dashboard<Selected = api.GetApiV1DashboardResponse>(
  request: api.GetApiV1DashboardRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1DashboardResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/dashboard'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1Dashboard', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1Dashboard(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/dashboard', operationId: 'getApiV1Dashboard' },
  });
}

export function useGetApiV1DashboardV2<Selected = api.GetApiV1DashboardV2Response>(
  request: api.GetApiV1DashboardV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1DashboardV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/dashboard'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1DashboardV2', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1DashboardV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/dashboard', operationId: 'getApiV1DashboardV2' },
  });
}

export function useGetApiV1DevicesByIdActions<Selected = api.GetApiV1DevicesByIdActionsResponse>(
  request: api.GetApiV1DevicesByIdActionsRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1DevicesByIdActionsResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/devices/{id}/actions'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1DevicesByIdActions',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1DevicesByIdActions(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/devices/{id}/actions',
      operationId: 'getApiV1DevicesByIdActions',
    },
  });
}

export function useGetApiV1DevicesByIdActionsV2<
  Selected = api.GetApiV1DevicesByIdActionsV2Response,
>(
  request: api.GetApiV1DevicesByIdActionsV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1DevicesByIdActionsV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/devices/{id}/actions'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1DevicesByIdActionsV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1DevicesByIdActionsV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/devices/{id}/actions',
      operationId: 'getApiV1DevicesByIdActionsV2',
    },
  });
}

export function useGetApiV1DevicesByIdAgenda<Selected = api.GetApiV1DevicesByIdAgendaResponse>(
  request: api.GetApiV1DevicesByIdAgendaRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1DevicesByIdAgendaResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/devices/{id}/agenda'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1DevicesByIdAgenda',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1DevicesByIdAgenda(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/devices/{id}/agenda',
      operationId: 'getApiV1DevicesByIdAgenda',
    },
  });
}

export function useGetApiV1DevicesByIdAgendaV2<Selected = api.GetApiV1DevicesByIdAgendaV2Response>(
  request: api.GetApiV1DevicesByIdAgendaV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1DevicesByIdAgendaV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/devices/{id}/agenda'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1DevicesByIdAgendaV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1DevicesByIdAgendaV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/devices/{id}/agenda',
      operationId: 'getApiV1DevicesByIdAgendaV2',
    },
  });
}

export function useGetApiV1DevicesByIdAnalyticsSettings<
  Selected = api.GetApiV1DevicesByIdAnalyticsSettingsResponse,
>(
  request: api.GetApiV1DevicesByIdAnalyticsSettingsRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1DevicesByIdAnalyticsSettingsResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/devices/{id}/analytics-settings'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1DevicesByIdAnalyticsSettings',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1DevicesByIdAnalyticsSettings(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/devices/{id}/analytics-settings',
      operationId: 'getApiV1DevicesByIdAnalyticsSettings',
    },
  });
}

export function useGetApiV1DevicesByIdAnalyticsSettingsV2<
  Selected = api.GetApiV1DevicesByIdAnalyticsSettingsV2Response,
>(
  request: api.GetApiV1DevicesByIdAnalyticsSettingsV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1DevicesByIdAnalyticsSettingsV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/devices/{id}/analytics-settings'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1DevicesByIdAnalyticsSettingsV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1DevicesByIdAnalyticsSettingsV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/devices/{id}/analytics-settings',
      operationId: 'getApiV1DevicesByIdAnalyticsSettingsV2',
    },
  });
}

export function useGetApiV1DevicesByIdBroadcasts<
  Selected = api.GetApiV1DevicesByIdBroadcastsResponse,
>(
  request: api.GetApiV1DevicesByIdBroadcastsRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1DevicesByIdBroadcastsResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/devices/{id}/broadcasts'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1DevicesByIdBroadcasts',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1DevicesByIdBroadcasts(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/devices/{id}/broadcasts',
      operationId: 'getApiV1DevicesByIdBroadcasts',
    },
  });
}

export function useGetApiV1DevicesByIdBroadcastsV2<
  Selected = api.GetApiV1DevicesByIdBroadcastsV2Response,
>(
  request: api.GetApiV1DevicesByIdBroadcastsV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1DevicesByIdBroadcastsV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/devices/{id}/broadcasts'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1DevicesByIdBroadcastsV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1DevicesByIdBroadcastsV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/devices/{id}/broadcasts',
      operationId: 'getApiV1DevicesByIdBroadcastsV2',
    },
  });
}

export function useGetApiV1DevicesByIdDisplaySettings<
  Selected = api.GetApiV1DevicesByIdDisplaySettingsResponse,
>(
  request: api.GetApiV1DevicesByIdDisplaySettingsRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1DevicesByIdDisplaySettingsResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/devices/{id}/display-settings'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1DevicesByIdDisplaySettings',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1DevicesByIdDisplaySettings(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/devices/{id}/display-settings',
      operationId: 'getApiV1DevicesByIdDisplaySettings',
    },
  });
}

export function useGetApiV1DevicesByIdDisplaySettingsV2<
  Selected = api.GetApiV1DevicesByIdDisplaySettingsV2Response,
>(
  request: api.GetApiV1DevicesByIdDisplaySettingsV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1DevicesByIdDisplaySettingsV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/devices/{id}/display-settings'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1DevicesByIdDisplaySettingsV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1DevicesByIdDisplaySettingsV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/devices/{id}/display-settings',
      operationId: 'getApiV1DevicesByIdDisplaySettingsV2',
    },
  });
}

export function useGetApiV1DevicesByIdExperiments<
  Selected = api.GetApiV1DevicesByIdExperimentsResponse,
>(
  request: api.GetApiV1DevicesByIdExperimentsRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1DevicesByIdExperimentsResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/devices/{id}/experiments'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1DevicesByIdExperiments',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1DevicesByIdExperiments(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/devices/{id}/experiments',
      operationId: 'getApiV1DevicesByIdExperiments',
    },
  });
}

export function useGetApiV1DevicesByIdExperimentsV2<
  Selected = api.GetApiV1DevicesByIdExperimentsV2Response,
>(
  request: api.GetApiV1DevicesByIdExperimentsV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1DevicesByIdExperimentsV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/devices/{id}/experiments'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1DevicesByIdExperimentsV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1DevicesByIdExperimentsV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/devices/{id}/experiments',
      operationId: 'getApiV1DevicesByIdExperimentsV2',
    },
  });
}

export function useGetApiV1DevicesByIdFeatureFlags<
  Selected = api.GetApiV1DevicesByIdFeatureFlagsResponse,
>(
  request: api.GetApiV1DevicesByIdFeatureFlagsRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1DevicesByIdFeatureFlagsResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/devices/{id}/feature-flags'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1DevicesByIdFeatureFlags',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1DevicesByIdFeatureFlags(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/devices/{id}/feature-flags',
      operationId: 'getApiV1DevicesByIdFeatureFlags',
    },
  });
}

export function useGetApiV1DevicesByIdFeatureFlagsV2<
  Selected = api.GetApiV1DevicesByIdFeatureFlagsV2Response,
>(
  request: api.GetApiV1DevicesByIdFeatureFlagsV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1DevicesByIdFeatureFlagsV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/devices/{id}/feature-flags'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1DevicesByIdFeatureFlagsV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1DevicesByIdFeatureFlagsV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/devices/{id}/feature-flags',
      operationId: 'getApiV1DevicesByIdFeatureFlagsV2',
    },
  });
}

export function useGetApiV1DevicesByIdFeed<Selected = api.GetApiV1DevicesByIdFeedResponse>(
  request: api.GetApiV1DevicesByIdFeedRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1DevicesByIdFeedResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/devices/{id}/feed'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1DevicesByIdFeed',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1DevicesByIdFeed(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/devices/{id}/feed',
      operationId: 'getApiV1DevicesByIdFeed',
    },
  });
}

export function useGetApiV1DevicesByIdFeedV2<Selected = api.GetApiV1DevicesByIdFeedV2Response>(
  request: api.GetApiV1DevicesByIdFeedV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1DevicesByIdFeedV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/devices/{id}/feed'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1DevicesByIdFeedV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1DevicesByIdFeedV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/devices/{id}/feed',
      operationId: 'getApiV1DevicesByIdFeedV2',
    },
  });
}

export function useGetApiV1DevicesByIdHome<Selected = api.GetApiV1DevicesByIdHomeResponse>(
  request: api.GetApiV1DevicesByIdHomeRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1DevicesByIdHomeResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/devices/{id}/home'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1DevicesByIdHome',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1DevicesByIdHome(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/devices/{id}/home',
      operationId: 'getApiV1DevicesByIdHome',
    },
  });
}

export function useGetApiV1DevicesByIdHomeV2<Selected = api.GetApiV1DevicesByIdHomeV2Response>(
  request: api.GetApiV1DevicesByIdHomeV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1DevicesByIdHomeV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/devices/{id}/home'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1DevicesByIdHomeV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1DevicesByIdHomeV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/devices/{id}/home',
      operationId: 'getApiV1DevicesByIdHomeV2',
    },
  });
}

export function useGetApiV1DevicesByIdHousehold<
  Selected = api.GetApiV1DevicesByIdHouseholdResponse,
>(
  request: api.GetApiV1DevicesByIdHouseholdRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1DevicesByIdHouseholdResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/devices/{id}/household'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1DevicesByIdHousehold',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1DevicesByIdHousehold(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/devices/{id}/household',
      operationId: 'getApiV1DevicesByIdHousehold',
    },
  });
}

export function useGetApiV1DevicesByIdHouseholdV2<
  Selected = api.GetApiV1DevicesByIdHouseholdV2Response,
>(
  request: api.GetApiV1DevicesByIdHouseholdV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1DevicesByIdHouseholdV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/devices/{id}/household'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1DevicesByIdHouseholdV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1DevicesByIdHouseholdV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/devices/{id}/household',
      operationId: 'getApiV1DevicesByIdHouseholdV2',
    },
  });
}

export function useGetApiV1DevicesByIdImages<Selected = api.GetApiV1DevicesByIdImagesResponse>(
  request: api.GetApiV1DevicesByIdImagesRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1DevicesByIdImagesResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/devices/{id}/images'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1DevicesByIdImages',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1DevicesByIdImages(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/devices/{id}/images',
      operationId: 'getApiV1DevicesByIdImages',
    },
  });
}

export function useGetApiV1DevicesByIdImagesV2<Selected = api.GetApiV1DevicesByIdImagesV2Response>(
  request: api.GetApiV1DevicesByIdImagesV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1DevicesByIdImagesV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/devices/{id}/images'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1DevicesByIdImagesV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1DevicesByIdImagesV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/devices/{id}/images',
      operationId: 'getApiV1DevicesByIdImagesV2',
    },
  });
}

export function useGetApiV1DevicesByIdLogRequests<
  Selected = api.GetApiV1DevicesByIdLogRequestsResponse,
>(
  request: api.GetApiV1DevicesByIdLogRequestsRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1DevicesByIdLogRequestsResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/devices/{id}/log-requests'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1DevicesByIdLogRequests',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1DevicesByIdLogRequests(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/devices/{id}/log-requests',
      operationId: 'getApiV1DevicesByIdLogRequests',
    },
  });
}

export function useGetApiV1DevicesByIdLogRequestsV2<
  Selected = api.GetApiV1DevicesByIdLogRequestsV2Response,
>(
  request: api.GetApiV1DevicesByIdLogRequestsV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1DevicesByIdLogRequestsV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/devices/{id}/log-requests'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1DevicesByIdLogRequestsV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1DevicesByIdLogRequestsV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/devices/{id}/log-requests',
      operationId: 'getApiV1DevicesByIdLogRequestsV2',
    },
  });
}

export function useGetApiV1DevicesByIdReleases<Selected = api.GetApiV1DevicesByIdReleasesResponse>(
  request: api.GetApiV1DevicesByIdReleasesRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1DevicesByIdReleasesResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/devices/{id}/releases'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1DevicesByIdReleases',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1DevicesByIdReleases(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/devices/{id}/releases',
      operationId: 'getApiV1DevicesByIdReleases',
    },
  });
}

export function useGetApiV1DevicesByIdReleasesV2<
  Selected = api.GetApiV1DevicesByIdReleasesV2Response,
>(
  request: api.GetApiV1DevicesByIdReleasesV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1DevicesByIdReleasesV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/devices/{id}/releases'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1DevicesByIdReleasesV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1DevicesByIdReleasesV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/devices/{id}/releases',
      operationId: 'getApiV1DevicesByIdReleasesV2',
    },
  });
}

export function useGetApiV1DevicesByIdRemoteQr<Selected = api.GetApiV1DevicesByIdRemoteQrResponse>(
  request: api.GetApiV1DevicesByIdRemoteQrRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1DevicesByIdRemoteQrResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/devices/{id}/remote-qr'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1DevicesByIdRemoteQr',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1DevicesByIdRemoteQr(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/devices/{id}/remote-qr',
      operationId: 'getApiV1DevicesByIdRemoteQr',
    },
  });
}

export function useGetApiV1DevicesByIdRemoteQrV2<
  Selected = api.GetApiV1DevicesByIdRemoteQrV2Response,
>(
  request: api.GetApiV1DevicesByIdRemoteQrV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1DevicesByIdRemoteQrV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/devices/{id}/remote-qr'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1DevicesByIdRemoteQrV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1DevicesByIdRemoteQrV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/devices/{id}/remote-qr',
      operationId: 'getApiV1DevicesByIdRemoteQrV2',
    },
  });
}

export function useGetApiV1DevicesByIdStatus<Selected = api.GetApiV1DevicesByIdStatusResponse>(
  request: api.GetApiV1DevicesByIdStatusRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1DevicesByIdStatusResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/devices/{id}/status'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1DevicesByIdStatus',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1DevicesByIdStatus(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/devices/{id}/status',
      operationId: 'getApiV1DevicesByIdStatus',
    },
  });
}

export function useGetApiV1DevicesByIdStatusV2<Selected = api.GetApiV1DevicesByIdStatusV2Response>(
  request: api.GetApiV1DevicesByIdStatusV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1DevicesByIdStatusV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/devices/{id}/status'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1DevicesByIdStatusV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1DevicesByIdStatusV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/devices/{id}/status',
      operationId: 'getApiV1DevicesByIdStatusV2',
    },
  });
}

export function useGetApiV1DevicesByIdUpdate<Selected = api.GetApiV1DevicesByIdUpdateResponse>(
  request: api.GetApiV1DevicesByIdUpdateRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1DevicesByIdUpdateResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/devices/{id}/update'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1DevicesByIdUpdate',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1DevicesByIdUpdate(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/devices/{id}/update',
      operationId: 'getApiV1DevicesByIdUpdate',
    },
  });
}

export function useGetApiV1DevicesByIdUpdateV2<Selected = api.GetApiV1DevicesByIdUpdateV2Response>(
  request: api.GetApiV1DevicesByIdUpdateV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1DevicesByIdUpdateV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/devices/{id}/update'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1DevicesByIdUpdateV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1DevicesByIdUpdateV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/devices/{id}/update',
      operationId: 'getApiV1DevicesByIdUpdateV2',
    },
  });
}

export function useGetApiV1DisplayImageByKeyByVariant<
  Selected = api.GetApiV1DisplayImageByKeyByVariantResponse,
>(
  request: api.GetApiV1DisplayImageByKeyByVariantRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1DisplayImageByKeyByVariantResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/display/image/{key}/{variant}'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1DisplayImageByKeyByVariant',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1DisplayImageByKeyByVariant(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/display/image/{key}/{variant}',
      operationId: 'getApiV1DisplayImageByKeyByVariant',
    },
  });
}

export function useGetApiV1DisplayMapById<Selected = api.GetApiV1DisplayMapByIdResponse>(
  request: api.GetApiV1DisplayMapByIdRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1DisplayMapByIdResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/display/map/{id}'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1DisplayMapById',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1DisplayMapById(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/display/map/{id}', operationId: 'getApiV1DisplayMapById' },
  });
}

export function useGetApiV1Electricity<Selected = api.GetApiV1ElectricityResponse>(
  request: api.GetApiV1ElectricityRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1ElectricityResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/electricity'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1Electricity', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1Electricity(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/electricity', operationId: 'getApiV1Electricity' },
  });
}

export function useGetApiV1ElectricityV2<Selected = api.GetApiV1ElectricityV2Response>(
  request: api.GetApiV1ElectricityV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1ElectricityV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/electricity'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1ElectricityV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1ElectricityV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/electricity', operationId: 'getApiV1ElectricityV2' },
  });
}

export function useGetApiV1ElectricityAppliances<
  Selected = api.GetApiV1ElectricityAppliancesResponse,
>(
  request: api.GetApiV1ElectricityAppliancesRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1ElectricityAppliancesResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/electricity/appliances'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1ElectricityAppliances',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1ElectricityAppliances(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/electricity/appliances',
      operationId: 'getApiV1ElectricityAppliances',
    },
  });
}

export function useGetApiV1ElectricityAppliancesV2<
  Selected = api.GetApiV1ElectricityAppliancesV2Response,
>(
  request: api.GetApiV1ElectricityAppliancesV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1ElectricityAppliancesV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/electricity/appliances'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1ElectricityAppliancesV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1ElectricityAppliancesV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/electricity/appliances',
      operationId: 'getApiV1ElectricityAppliancesV2',
    },
  });
}

export function useGetApiV1ElectricityCost<Selected = api.GetApiV1ElectricityCostResponse>(
  request: api.GetApiV1ElectricityCostRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1ElectricityCostResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/electricity/cost'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1ElectricityCost',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1ElectricityCost(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/electricity/cost',
      operationId: 'getApiV1ElectricityCost',
    },
  });
}

export function useGetApiV1ElectricityCostV2<Selected = api.GetApiV1ElectricityCostV2Response>(
  request: api.GetApiV1ElectricityCostV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1ElectricityCostV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/electricity/cost'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1ElectricityCostV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1ElectricityCostV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/electricity/cost',
      operationId: 'getApiV1ElectricityCostV2',
    },
  });
}

export function useGetApiV1ElectricityForecast<Selected = api.GetApiV1ElectricityForecastResponse>(
  request: api.GetApiV1ElectricityForecastRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1ElectricityForecastResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/electricity/forecast'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1ElectricityForecast',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1ElectricityForecast(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/electricity/forecast',
      operationId: 'getApiV1ElectricityForecast',
    },
  });
}

export function useGetApiV1ElectricityForecastV2<
  Selected = api.GetApiV1ElectricityForecastV2Response,
>(
  request: api.GetApiV1ElectricityForecastV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1ElectricityForecastV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/electricity/forecast'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1ElectricityForecastV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1ElectricityForecastV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/electricity/forecast',
      operationId: 'getApiV1ElectricityForecastV2',
    },
  });
}

export function useGetApiV1ElectricityForecastAccuracy<
  Selected = api.GetApiV1ElectricityForecastAccuracyResponse,
>(
  request: api.GetApiV1ElectricityForecastAccuracyRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1ElectricityForecastAccuracyResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/electricity/forecast/accuracy'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1ElectricityForecastAccuracy',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1ElectricityForecastAccuracy(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/electricity/forecast/accuracy',
      operationId: 'getApiV1ElectricityForecastAccuracy',
    },
  });
}

export function useGetApiV1ElectricityForecastAccuracyV2<
  Selected = api.GetApiV1ElectricityForecastAccuracyV2Response,
>(
  request: api.GetApiV1ElectricityForecastAccuracyV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1ElectricityForecastAccuracyV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/electricity/forecast/accuracy'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1ElectricityForecastAccuracyV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1ElectricityForecastAccuracyV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/electricity/forecast/accuracy',
      operationId: 'getApiV1ElectricityForecastAccuracyV2',
    },
  });
}

export function useGetApiV1ElectricityForecastBestDays<
  Selected = api.GetApiV1ElectricityForecastBestDaysResponse,
>(
  request: api.GetApiV1ElectricityForecastBestDaysRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1ElectricityForecastBestDaysResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/electricity/forecast/best-days'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1ElectricityForecastBestDays',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1ElectricityForecastBestDays(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/electricity/forecast/best-days',
      operationId: 'getApiV1ElectricityForecastBestDays',
    },
  });
}

export function useGetApiV1ElectricityForecastBestDaysV2<
  Selected = api.GetApiV1ElectricityForecastBestDaysV2Response,
>(
  request: api.GetApiV1ElectricityForecastBestDaysV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1ElectricityForecastBestDaysV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/electricity/forecast/best-days'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1ElectricityForecastBestDaysV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1ElectricityForecastBestDaysV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/electricity/forecast/best-days',
      operationId: 'getApiV1ElectricityForecastBestDaysV2',
    },
  });
}

export function useGetApiV1ElectricityForecastSummary<
  Selected = api.GetApiV1ElectricityForecastSummaryResponse,
>(
  request: api.GetApiV1ElectricityForecastSummaryRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1ElectricityForecastSummaryResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/electricity/forecast/summary'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1ElectricityForecastSummary',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1ElectricityForecastSummary(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/electricity/forecast/summary',
      operationId: 'getApiV1ElectricityForecastSummary',
    },
  });
}

export function useGetApiV1ElectricityForecastSummaryV2<
  Selected = api.GetApiV1ElectricityForecastSummaryV2Response,
>(
  request: api.GetApiV1ElectricityForecastSummaryV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1ElectricityForecastSummaryV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/electricity/forecast/summary'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1ElectricityForecastSummaryV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1ElectricityForecastSummaryV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/electricity/forecast/summary',
      operationId: 'getApiV1ElectricityForecastSummaryV2',
    },
  });
}

export function useGetApiV1ElectricityMonth<Selected = api.GetApiV1ElectricityMonthResponse>(
  request: api.GetApiV1ElectricityMonthRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1ElectricityMonthResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/electricity/month'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1ElectricityMonth',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1ElectricityMonth(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/electricity/month',
      operationId: 'getApiV1ElectricityMonth',
    },
  });
}

export function useGetApiV1ElectricityMonthV2<Selected = api.GetApiV1ElectricityMonthV2Response>(
  request: api.GetApiV1ElectricityMonthV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1ElectricityMonthV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/electricity/month'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1ElectricityMonthV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1ElectricityMonthV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/electricity/month',
      operationId: 'getApiV1ElectricityMonthV2',
    },
  });
}

export function useGetApiV1ElectricityMonthlyEstimate<
  Selected = api.GetApiV1ElectricityMonthlyEstimateResponse,
>(
  request: api.GetApiV1ElectricityMonthlyEstimateRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1ElectricityMonthlyEstimateResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/electricity/monthly-estimate'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1ElectricityMonthlyEstimate',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1ElectricityMonthlyEstimate(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/electricity/monthly-estimate',
      operationId: 'getApiV1ElectricityMonthlyEstimate',
    },
  });
}

export function useGetApiV1ElectricityMonthlyEstimateV2<
  Selected = api.GetApiV1ElectricityMonthlyEstimateV2Response,
>(
  request: api.GetApiV1ElectricityMonthlyEstimateV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1ElectricityMonthlyEstimateV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/electricity/monthly-estimate'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1ElectricityMonthlyEstimateV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1ElectricityMonthlyEstimateV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/electricity/monthly-estimate',
      operationId: 'getApiV1ElectricityMonthlyEstimateV2',
    },
  });
}

export function useGetApiV1ElectricityNowSummary<
  Selected = api.GetApiV1ElectricityNowSummaryResponse,
>(
  request: api.GetApiV1ElectricityNowSummaryRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1ElectricityNowSummaryResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/electricity/now-summary'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1ElectricityNowSummary',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1ElectricityNowSummary(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/electricity/now-summary',
      operationId: 'getApiV1ElectricityNowSummary',
    },
  });
}

export function useGetApiV1ElectricityNowSummaryV2<
  Selected = api.GetApiV1ElectricityNowSummaryV2Response,
>(
  request: api.GetApiV1ElectricityNowSummaryV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1ElectricityNowSummaryV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/electricity/now-summary'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1ElectricityNowSummaryV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1ElectricityNowSummaryV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/electricity/now-summary',
      operationId: 'getApiV1ElectricityNowSummaryV2',
    },
  });
}

export function useGetApiV1ElectricityPlan<Selected = api.GetApiV1ElectricityPlanResponse>(
  request: api.GetApiV1ElectricityPlanRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1ElectricityPlanResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/electricity/plan'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1ElectricityPlan',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1ElectricityPlan(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/electricity/plan',
      operationId: 'getApiV1ElectricityPlan',
    },
  });
}

export function useGetApiV1ElectricityPlanV2<Selected = api.GetApiV1ElectricityPlanV2Response>(
  request: api.GetApiV1ElectricityPlanV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1ElectricityPlanV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/electricity/plan'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1ElectricityPlanV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1ElectricityPlanV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/electricity/plan',
      operationId: 'getApiV1ElectricityPlanV2',
    },
  });
}

export function useGetApiV1ElectricityStats<Selected = api.GetApiV1ElectricityStatsResponse>(
  request: api.GetApiV1ElectricityStatsRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1ElectricityStatsResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/electricity/stats'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1ElectricityStats',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1ElectricityStats(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/electricity/stats',
      operationId: 'getApiV1ElectricityStats',
    },
  });
}

export function useGetApiV1ElectricityStatsV2<Selected = api.GetApiV1ElectricityStatsV2Response>(
  request: api.GetApiV1ElectricityStatsV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1ElectricityStatsV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/electricity/stats'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1ElectricityStatsV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1ElectricityStatsV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/electricity/stats',
      operationId: 'getApiV1ElectricityStatsV2',
    },
  });
}

export function useGetApiV1ElectricityTariffs<Selected = api.GetApiV1ElectricityTariffsResponse>(
  request: api.GetApiV1ElectricityTariffsRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1ElectricityTariffsResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/electricity/tariffs'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1ElectricityTariffs',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1ElectricityTariffs(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/electricity/tariffs',
      operationId: 'getApiV1ElectricityTariffs',
    },
  });
}

export function useGetApiV1ElectricityTariffsV2<
  Selected = api.GetApiV1ElectricityTariffsV2Response,
>(
  request: api.GetApiV1ElectricityTariffsV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1ElectricityTariffsV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/electricity/tariffs'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1ElectricityTariffsV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1ElectricityTariffsV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/electricity/tariffs',
      operationId: 'getApiV1ElectricityTariffsV2',
    },
  });
}

export function useGetApiV1ElectricityWindow<Selected = api.GetApiV1ElectricityWindowResponse>(
  request: api.GetApiV1ElectricityWindowRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1ElectricityWindowResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/electricity/window'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1ElectricityWindow',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1ElectricityWindow(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/electricity/window',
      operationId: 'getApiV1ElectricityWindow',
    },
  });
}

export function useGetApiV1ElectricityWindowV2<Selected = api.GetApiV1ElectricityWindowV2Response>(
  request: api.GetApiV1ElectricityWindowV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1ElectricityWindowV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/electricity/window'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1ElectricityWindowV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1ElectricityWindowV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/electricity/window',
      operationId: 'getApiV1ElectricityWindowV2',
    },
  });
}

export function useGetApiV1EmailUnsubscribe<Selected = api.GetApiV1EmailUnsubscribeResponse>(
  request: api.GetApiV1EmailUnsubscribeRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1EmailUnsubscribeResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/email/unsubscribe'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1EmailUnsubscribe',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1EmailUnsubscribe(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/email/unsubscribe',
      operationId: 'getApiV1EmailUnsubscribe',
    },
  });
}

export function useGetApiV1EmailUnsubscribeV2<Selected = api.GetApiV1EmailUnsubscribeV2Response>(
  request: api.GetApiV1EmailUnsubscribeV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1EmailUnsubscribeV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/email/unsubscribe'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1EmailUnsubscribeV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1EmailUnsubscribeV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/email/unsubscribe',
      operationId: 'getApiV1EmailUnsubscribeV2',
    },
  });
}

export function useGetApiV1Events<Selected = api.GetApiV1EventsResponse>(
  request: api.GetApiV1EventsRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1EventsResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/events'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1Events', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1Events(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/events', operationId: 'getApiV1Events' },
  });
}

export function useGetApiV1EventsV2<Selected = api.GetApiV1EventsV2Response>(
  request: api.GetApiV1EventsV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1EventsV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/events'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1EventsV2', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1EventsV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/events', operationId: 'getApiV1EventsV2' },
  });
}

export function useGetApiV1EventsByIdBriefing<Selected = api.GetApiV1EventsByIdBriefingResponse>(
  request: api.GetApiV1EventsByIdBriefingRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1EventsByIdBriefingResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/events/{id}/briefing'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1EventsByIdBriefing',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1EventsByIdBriefing(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/events/{id}/briefing',
      operationId: 'getApiV1EventsByIdBriefing',
    },
  });
}

export function useGetApiV1EventsByIdBriefingV2<
  Selected = api.GetApiV1EventsByIdBriefingV2Response,
>(
  request: api.GetApiV1EventsByIdBriefingV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1EventsByIdBriefingV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/events/{id}/briefing'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1EventsByIdBriefingV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1EventsByIdBriefingV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/events/{id}/briefing',
      operationId: 'getApiV1EventsByIdBriefingV2',
    },
  });
}

export function useGetApiV1EventsByIdBriefingAudio<
  Selected = api.GetApiV1EventsByIdBriefingAudioResponse,
>(
  request: api.GetApiV1EventsByIdBriefingAudioRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1EventsByIdBriefingAudioResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/events/{id}/briefing/audio'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1EventsByIdBriefingAudio',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1EventsByIdBriefingAudio(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/events/{id}/briefing/audio',
      operationId: 'getApiV1EventsByIdBriefingAudio',
    },
  });
}

export function useGetApiV1EventsByIdBriefingAudioV2<
  Selected = api.GetApiV1EventsByIdBriefingAudioV2Response,
>(
  request: api.GetApiV1EventsByIdBriefingAudioV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1EventsByIdBriefingAudioV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/events/{id}/briefing/audio'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1EventsByIdBriefingAudioV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1EventsByIdBriefingAudioV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/events/{id}/briefing/audio',
      operationId: 'getApiV1EventsByIdBriefingAudioV2',
    },
  });
}

export function useGetApiV1GeoReverse<Selected = api.GetApiV1GeoReverseResponse>(
  request: api.GetApiV1GeoReverseRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1GeoReverseResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/geo/reverse'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1GeoReverse', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1GeoReverse(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/geo/reverse', operationId: 'getApiV1GeoReverse' },
  });
}

export function useGetApiV1GeoReverseV2<Selected = api.GetApiV1GeoReverseV2Response>(
  request: api.GetApiV1GeoReverseV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1GeoReverseV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/geo/reverse'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1GeoReverseV2', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1GeoReverseV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/geo/reverse', operationId: 'getApiV1GeoReverseV2' },
  });
}

export function useGetApiV1GeoSearch<Selected = api.GetApiV1GeoSearchResponse>(
  request: api.GetApiV1GeoSearchRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1GeoSearchResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/geo/search'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1GeoSearch', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1GeoSearch(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/geo/search', operationId: 'getApiV1GeoSearch' },
  });
}

export function useGetApiV1GeoSearchV2<Selected = api.GetApiV1GeoSearchV2Response>(
  request: api.GetApiV1GeoSearchV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1GeoSearchV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/geo/search'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1GeoSearchV2', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1GeoSearchV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/geo/search', operationId: 'getApiV1GeoSearchV2' },
  });
}

export function useGetApiV1Health<Selected = api.GetApiV1HealthResponse>(
  request: api.GetApiV1HealthRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1HealthResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/health'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1Health', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1Health(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/health', operationId: 'getApiV1Health' },
  });
}

export function useGetApiV1HouseholdsById<Selected = api.GetApiV1HouseholdsByIdResponse>(
  request: api.GetApiV1HouseholdsByIdRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1HouseholdsByIdResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/households/{id}'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1HouseholdsById',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1HouseholdsById(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/households/{id}', operationId: 'getApiV1HouseholdsById' },
  });
}

export function useGetApiV1HouseholdsByIdV2<Selected = api.GetApiV1HouseholdsByIdV2Response>(
  request: api.GetApiV1HouseholdsByIdV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1HouseholdsByIdV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/households/{id}'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1HouseholdsByIdV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1HouseholdsByIdV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/households/{id}',
      operationId: 'getApiV1HouseholdsByIdV2',
    },
  });
}

export function useGetApiV1HouseholdsByIdInvites<
  Selected = api.GetApiV1HouseholdsByIdInvitesResponse,
>(
  request: api.GetApiV1HouseholdsByIdInvitesRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1HouseholdsByIdInvitesResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/households/{id}/invites'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1HouseholdsByIdInvites',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1HouseholdsByIdInvites(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/households/{id}/invites',
      operationId: 'getApiV1HouseholdsByIdInvites',
    },
  });
}

export function useGetApiV1HouseholdsByIdInvitesV2<
  Selected = api.GetApiV1HouseholdsByIdInvitesV2Response,
>(
  request: api.GetApiV1HouseholdsByIdInvitesV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1HouseholdsByIdInvitesV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/households/{id}/invites'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1HouseholdsByIdInvitesV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1HouseholdsByIdInvitesV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/households/{id}/invites',
      operationId: 'getApiV1HouseholdsByIdInvitesV2',
    },
  });
}

export function useGetApiV1HouseholdsByIdSpace<Selected = api.GetApiV1HouseholdsByIdSpaceResponse>(
  request: api.GetApiV1HouseholdsByIdSpaceRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1HouseholdsByIdSpaceResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/households/{id}/space'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1HouseholdsByIdSpace',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1HouseholdsByIdSpace(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/households/{id}/space',
      operationId: 'getApiV1HouseholdsByIdSpace',
    },
  });
}

export function useGetApiV1HouseholdsByIdSpaceV2<
  Selected = api.GetApiV1HouseholdsByIdSpaceV2Response,
>(
  request: api.GetApiV1HouseholdsByIdSpaceV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1HouseholdsByIdSpaceV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/households/{id}/space'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1HouseholdsByIdSpaceV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1HouseholdsByIdSpaceV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/households/{id}/space',
      operationId: 'getApiV1HouseholdsByIdSpaceV2',
    },
  });
}

export function useGetApiV1I18nByLang<Selected = api.GetApiV1I18nByLangResponse>(
  request: api.GetApiV1I18nByLangRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1I18nByLangResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/i18n/{lang}'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1I18nByLang', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1I18nByLang(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/i18n/{lang}', operationId: 'getApiV1I18nByLang' },
  });
}

export function useGetApiV1I18nByLangV2<Selected = api.GetApiV1I18nByLangV2Response>(
  request: api.GetApiV1I18nByLangV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1I18nByLangV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/i18n/{lang}'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1I18nByLangV2', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1I18nByLangV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/i18n/{lang}', operationId: 'getApiV1I18nByLangV2' },
  });
}

export function useGetApiV1Img<Selected = api.GetApiV1ImgResponse>(
  request: api.GetApiV1ImgRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1ImgResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/img'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1Img', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1Img(client, { ...request, signal: requestSignal(signal, request.signal) }),
    meta: { hommik: true, path: '/api/v1/img', operationId: 'getApiV1Img' },
  });
}

export function useGetApiV1ImgInfo<Selected = api.GetApiV1ImgInfoResponse>(
  request: api.GetApiV1ImgInfoRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1ImgInfoResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/img/info'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1ImgInfo', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1ImgInfo(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/img/info', operationId: 'getApiV1ImgInfo' },
  });
}

export function useGetApiV1ImgInfoV2<Selected = api.GetApiV1ImgInfoV2Response>(
  request: api.GetApiV1ImgInfoV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1ImgInfoV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/img/info'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1ImgInfoV2', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1ImgInfoV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/img/info', operationId: 'getApiV1ImgInfoV2' },
  });
}

export function useGetApiV1Layers<Selected = api.GetApiV1LayersResponse>(
  request: api.GetApiV1LayersRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1LayersResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/layers'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1Layers', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1Layers(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/layers', operationId: 'getApiV1Layers' },
  });
}

export function useGetApiV1LayersV2<Selected = api.GetApiV1LayersV2Response>(
  request: api.GetApiV1LayersV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1LayersV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/layers'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1LayersV2', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1LayersV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/layers', operationId: 'getApiV1LayersV2' },
  });
}

export function useGetApiV1LayersById<Selected = api.GetApiV1LayersByIdResponse>(
  request: api.GetApiV1LayersByIdRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1LayersByIdResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/layers/{id}'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1LayersById', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1LayersById(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/layers/{id}', operationId: 'getApiV1LayersById' },
  });
}

export function useGetApiV1LayersByIdV2<Selected = api.GetApiV1LayersByIdV2Response>(
  request: api.GetApiV1LayersByIdV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1LayersByIdV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/layers/{id}'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1LayersByIdV2', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1LayersByIdV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/layers/{id}', operationId: 'getApiV1LayersByIdV2' },
  });
}

export function useGetApiV1MapBasemap<Selected = api.GetApiV1MapBasemapResponse>(
  request: api.GetApiV1MapBasemapRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MapBasemapResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/map/basemap'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1MapBasemap', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MapBasemap(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/map/basemap', operationId: 'getApiV1MapBasemap' },
  });
}

export function useGetApiV1MapBasemapV2<Selected = api.GetApiV1MapBasemapV2Response>(
  request: api.GetApiV1MapBasemapV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MapBasemapV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/map/basemap'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1MapBasemapV2', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MapBasemapV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/map/basemap', operationId: 'getApiV1MapBasemapV2' },
  });
}

export function useGetApiV1MapEstonia<Selected = api.GetApiV1MapEstoniaResponse>(
  request: api.GetApiV1MapEstoniaRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MapEstoniaResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/map/estonia'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1MapEstonia', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MapEstonia(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/map/estonia', operationId: 'getApiV1MapEstonia' },
  });
}

export function useGetApiV1MapEstoniaV2<Selected = api.GetApiV1MapEstoniaV2Response>(
  request: api.GetApiV1MapEstoniaV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MapEstoniaV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/map/estonia'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1MapEstoniaV2', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MapEstoniaV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/map/estonia', operationId: 'getApiV1MapEstoniaV2' },
  });
}

export function useGetApiV1MapEstoniaPmtiles<Selected = api.GetApiV1MapEstoniaPmtilesResponse>(
  request: api.GetApiV1MapEstoniaPmtilesRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MapEstoniaPmtilesResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/map/estonia.pmtiles'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MapEstoniaPmtiles',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MapEstoniaPmtiles(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/map/estonia.pmtiles',
      operationId: 'getApiV1MapEstoniaPmtiles',
    },
  });
}

export function useGetApiV1MapStyleJson<Selected = api.GetApiV1MapStyleJsonResponse>(
  request: api.GetApiV1MapStyleJsonRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MapStyleJsonResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/map/style.json'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1MapStyleJson', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MapStyleJson(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/map/style.json', operationId: 'getApiV1MapStyleJson' },
  });
}

export function useGetApiV1MapStyleJsonV2<Selected = api.GetApiV1MapStyleJsonV2Response>(
  request: api.GetApiV1MapStyleJsonV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MapStyleJsonV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/map/style.json'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MapStyleJsonV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MapStyleJsonV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/map/style.json', operationId: 'getApiV1MapStyleJsonV2' },
  });
}

export function useGetApiV1MapTilesByZByXByYMvt<
  Selected = api.GetApiV1MapTilesByZByXByYMvtResponse,
>(
  request: api.GetApiV1MapTilesByZByXByYMvtRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1MapTilesByZByXByYMvtResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/map/tiles/{z}/{x}/{y}.mvt'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MapTilesByZByXByYMvt',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MapTilesByZByXByYMvt(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/map/tiles/{z}/{x}/{y}.mvt',
      operationId: 'getApiV1MapTilesByZByXByYMvt',
    },
  });
}

export function useGetApiV1MapWorldPmtiles<Selected = api.GetApiV1MapWorldPmtilesResponse>(
  request: api.GetApiV1MapWorldPmtilesRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MapWorldPmtilesResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/map/world.pmtiles'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MapWorldPmtiles',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MapWorldPmtiles(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/map/world.pmtiles',
      operationId: 'getApiV1MapWorldPmtiles',
    },
  });
}

export function useGetApiV1Markets<Selected = api.GetApiV1MarketsResponse>(
  request: api.GetApiV1MarketsRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MarketsResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/markets'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1Markets', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1Markets(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/markets', operationId: 'getApiV1Markets' },
  });
}

export function useGetApiV1MarketsV2<Selected = api.GetApiV1MarketsV2Response>(
  request: api.GetApiV1MarketsV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MarketsV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/markets'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1MarketsV2', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MarketsV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/markets', operationId: 'getApiV1MarketsV2' },
  });
}

export function useGetApiV1MarketsBySymbol<Selected = api.GetApiV1MarketsBySymbolResponse>(
  request: api.GetApiV1MarketsBySymbolRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1MarketsBySymbolResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/markets/{symbol}'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MarketsBySymbol',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MarketsBySymbol(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/markets/{symbol}',
      operationId: 'getApiV1MarketsBySymbol',
    },
  });
}

export function useGetApiV1MarketsBySymbolV2<Selected = api.GetApiV1MarketsBySymbolV2Response>(
  request: api.GetApiV1MarketsBySymbolV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1MarketsBySymbolV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/markets/{symbol}'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MarketsBySymbolV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MarketsBySymbolV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/markets/{symbol}',
      operationId: 'getApiV1MarketsBySymbolV2',
    },
  });
}

export function useGetApiV1MarketsBySymbolCandles<
  Selected = api.GetApiV1MarketsBySymbolCandlesResponse,
>(
  request: api.GetApiV1MarketsBySymbolCandlesRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1MarketsBySymbolCandlesResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/markets/{symbol}/candles'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MarketsBySymbolCandles',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MarketsBySymbolCandles(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/markets/{symbol}/candles',
      operationId: 'getApiV1MarketsBySymbolCandles',
    },
  });
}

export function useGetApiV1MarketsBySymbolCandlesV2<
  Selected = api.GetApiV1MarketsBySymbolCandlesV2Response,
>(
  request: api.GetApiV1MarketsBySymbolCandlesV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1MarketsBySymbolCandlesV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/markets/{symbol}/candles'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MarketsBySymbolCandlesV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MarketsBySymbolCandlesV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/markets/{symbol}/candles',
      operationId: 'getApiV1MarketsBySymbolCandlesV2',
    },
  });
}

export function useGetApiV1MarketsBySymbolNews<Selected = api.GetApiV1MarketsBySymbolNewsResponse>(
  request: api.GetApiV1MarketsBySymbolNewsRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1MarketsBySymbolNewsResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/markets/{symbol}/news'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MarketsBySymbolNews',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MarketsBySymbolNews(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/markets/{symbol}/news',
      operationId: 'getApiV1MarketsBySymbolNews',
    },
  });
}

export function useGetApiV1MarketsBySymbolNewsV2<
  Selected = api.GetApiV1MarketsBySymbolNewsV2Response,
>(
  request: api.GetApiV1MarketsBySymbolNewsV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1MarketsBySymbolNewsV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/markets/{symbol}/news'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MarketsBySymbolNewsV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MarketsBySymbolNewsV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/markets/{symbol}/news',
      operationId: 'getApiV1MarketsBySymbolNewsV2',
    },
  });
}

export function useGetApiV1MarketsBySymbolProfile<
  Selected = api.GetApiV1MarketsBySymbolProfileResponse,
>(
  request: api.GetApiV1MarketsBySymbolProfileRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1MarketsBySymbolProfileResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/markets/{symbol}/profile'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MarketsBySymbolProfile',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MarketsBySymbolProfile(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/markets/{symbol}/profile',
      operationId: 'getApiV1MarketsBySymbolProfile',
    },
  });
}

export function useGetApiV1MarketsBySymbolProfileV2<
  Selected = api.GetApiV1MarketsBySymbolProfileV2Response,
>(
  request: api.GetApiV1MarketsBySymbolProfileV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1MarketsBySymbolProfileV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/markets/{symbol}/profile'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MarketsBySymbolProfileV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MarketsBySymbolProfileV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/markets/{symbol}/profile',
      operationId: 'getApiV1MarketsBySymbolProfileV2',
    },
  });
}

export function useGetApiV1MarketsHeatmap<Selected = api.GetApiV1MarketsHeatmapResponse>(
  request: api.GetApiV1MarketsHeatmapRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MarketsHeatmapResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/markets/heatmap'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MarketsHeatmap',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MarketsHeatmap(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/markets/heatmap', operationId: 'getApiV1MarketsHeatmap' },
  });
}

export function useGetApiV1MarketsHeatmapV2<Selected = api.GetApiV1MarketsHeatmapV2Response>(
  request: api.GetApiV1MarketsHeatmapV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MarketsHeatmapV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/markets/heatmap'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MarketsHeatmapV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MarketsHeatmapV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/markets/heatmap',
      operationId: 'getApiV1MarketsHeatmapV2',
    },
  });
}

export function useGetApiV1MarketsMovers<Selected = api.GetApiV1MarketsMoversResponse>(
  request: api.GetApiV1MarketsMoversRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MarketsMoversResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/markets/movers'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MarketsMovers',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MarketsMovers(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/markets/movers', operationId: 'getApiV1MarketsMovers' },
  });
}

export function useGetApiV1MarketsMoversV2<Selected = api.GetApiV1MarketsMoversV2Response>(
  request: api.GetApiV1MarketsMoversV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MarketsMoversV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/markets/movers'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MarketsMoversV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MarketsMoversV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/markets/movers', operationId: 'getApiV1MarketsMoversV2' },
  });
}

export function useGetApiV1MarketsSearch<Selected = api.GetApiV1MarketsSearchResponse>(
  request: api.GetApiV1MarketsSearchRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MarketsSearchResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/markets/search'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MarketsSearch',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MarketsSearch(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/markets/search', operationId: 'getApiV1MarketsSearch' },
  });
}

export function useGetApiV1MarketsSearchV2<Selected = api.GetApiV1MarketsSearchV2Response>(
  request: api.GetApiV1MarketsSearchV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MarketsSearchV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/markets/search'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MarketsSearchV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MarketsSearchV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/markets/search', operationId: 'getApiV1MarketsSearchV2' },
  });
}

export function useGetApiV1MarketsWhatif<Selected = api.GetApiV1MarketsWhatifResponse>(
  request: api.GetApiV1MarketsWhatifRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1MarketsWhatifResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/markets/whatif'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MarketsWhatif',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MarketsWhatif(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/markets/whatif', operationId: 'getApiV1MarketsWhatif' },
  });
}

export function useGetApiV1MarketsWhatifV2<Selected = api.GetApiV1MarketsWhatifV2Response>(
  request: api.GetApiV1MarketsWhatifV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1MarketsWhatifV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/markets/whatif'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MarketsWhatifV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MarketsWhatifV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/markets/whatif', operationId: 'getApiV1MarketsWhatifV2' },
  });
}

export function useGetApiV1MeActivity<Selected = api.GetApiV1MeActivityResponse>(
  request: api.GetApiV1MeActivityRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeActivityResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/activity'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1MeActivity', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeActivity(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/me/activity', operationId: 'getApiV1MeActivity' },
  });
}

export function useGetApiV1MeActivityV2<Selected = api.GetApiV1MeActivityV2Response>(
  request: api.GetApiV1MeActivityV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeActivityV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/activity'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1MeActivityV2', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeActivityV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/me/activity', operationId: 'getApiV1MeActivityV2' },
  });
}

export function useGetApiV1MeAdminAccess<Selected = api.GetApiV1MeAdminAccessResponse>(
  request: api.GetApiV1MeAdminAccessRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeAdminAccessResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/admin-access'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeAdminAccess',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeAdminAccess(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/me/admin-access', operationId: 'getApiV1MeAdminAccess' },
  });
}

export function useGetApiV1MeAdminAccessV2<Selected = api.GetApiV1MeAdminAccessV2Response>(
  request: api.GetApiV1MeAdminAccessV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeAdminAccessV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/admin-access'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeAdminAccessV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeAdminAccessV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/me/admin-access', operationId: 'getApiV1MeAdminAccessV2' },
  });
}

export function useGetApiV1MeAdminMode<Selected = api.GetApiV1MeAdminModeResponse>(
  request: api.GetApiV1MeAdminModeRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeAdminModeResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/admin-mode'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1MeAdminMode', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeAdminMode(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/me/admin-mode', operationId: 'getApiV1MeAdminMode' },
  });
}

export function useGetApiV1MeAdminModeV2<Selected = api.GetApiV1MeAdminModeV2Response>(
  request: api.GetApiV1MeAdminModeV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeAdminModeV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/admin-mode'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeAdminModeV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeAdminModeV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/me/admin-mode', operationId: 'getApiV1MeAdminModeV2' },
  });
}

export function useGetApiV1MeAgenda<Selected = api.GetApiV1MeAgendaResponse>(
  request: api.GetApiV1MeAgendaRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeAgendaResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/agenda'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1MeAgenda', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeAgenda(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/me/agenda', operationId: 'getApiV1MeAgenda' },
  });
}

export function useGetApiV1MeAgendaV2<Selected = api.GetApiV1MeAgendaV2Response>(
  request: api.GetApiV1MeAgendaV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeAgendaV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/agenda'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1MeAgendaV2', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeAgendaV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/me/agenda', operationId: 'getApiV1MeAgendaV2' },
  });
}

export function useGetApiV1MeAgendaNext<Selected = api.GetApiV1MeAgendaNextResponse>(
  request: api.GetApiV1MeAgendaNextRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeAgendaNextResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/agenda/next'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1MeAgendaNext', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeAgendaNext(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/me/agenda/next', operationId: 'getApiV1MeAgendaNext' },
  });
}

export function useGetApiV1MeAgendaNextV2<Selected = api.GetApiV1MeAgendaNextV2Response>(
  request: api.GetApiV1MeAgendaNextV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeAgendaNextV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/agenda/next'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeAgendaNextV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeAgendaNextV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/me/agenda/next', operationId: 'getApiV1MeAgendaNextV2' },
  });
}

export function useGetApiV1MeAlertRules<Selected = api.GetApiV1MeAlertRulesResponse>(
  request: api.GetApiV1MeAlertRulesRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeAlertRulesResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/alert-rules'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1MeAlertRules', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeAlertRules(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/me/alert-rules', operationId: 'getApiV1MeAlertRules' },
  });
}

export function useGetApiV1MeAlertRulesV2<Selected = api.GetApiV1MeAlertRulesV2Response>(
  request: api.GetApiV1MeAlertRulesV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeAlertRulesV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/alert-rules'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeAlertRulesV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeAlertRulesV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/me/alert-rules', operationId: 'getApiV1MeAlertRulesV2' },
  });
}

export function useGetApiV1MeAlerts<Selected = api.GetApiV1MeAlertsResponse>(
  request: api.GetApiV1MeAlertsRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeAlertsResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/alerts'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1MeAlerts', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeAlerts(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/me/alerts', operationId: 'getApiV1MeAlerts' },
  });
}

export function useGetApiV1MeAlertsV2<Selected = api.GetApiV1MeAlertsV2Response>(
  request: api.GetApiV1MeAlertsV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeAlertsV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/alerts'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1MeAlertsV2', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeAlertsV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/me/alerts', operationId: 'getApiV1MeAlertsV2' },
  });
}

export function useGetApiV1MeAnalyticsSettings<Selected = api.GetApiV1MeAnalyticsSettingsResponse>(
  request: api.GetApiV1MeAnalyticsSettingsRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeAnalyticsSettingsResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/analytics-settings'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeAnalyticsSettings',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeAnalyticsSettings(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/me/analytics-settings',
      operationId: 'getApiV1MeAnalyticsSettings',
    },
  });
}

export function useGetApiV1MeAnalyticsSettingsV2<
  Selected = api.GetApiV1MeAnalyticsSettingsV2Response,
>(
  request: api.GetApiV1MeAnalyticsSettingsV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeAnalyticsSettingsV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/analytics-settings'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeAnalyticsSettingsV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeAnalyticsSettingsV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/me/analytics-settings',
      operationId: 'getApiV1MeAnalyticsSettingsV2',
    },
  });
}

export function useGetApiV1MeAutomations<Selected = api.GetApiV1MeAutomationsResponse>(
  request: api.GetApiV1MeAutomationsRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeAutomationsResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/automations'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeAutomations',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeAutomations(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/me/automations', operationId: 'getApiV1MeAutomations' },
  });
}

export function useGetApiV1MeAutomationsV2<Selected = api.GetApiV1MeAutomationsV2Response>(
  request: api.GetApiV1MeAutomationsV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeAutomationsV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/automations'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeAutomationsV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeAutomationsV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/me/automations', operationId: 'getApiV1MeAutomationsV2' },
  });
}

export function useGetApiV1MeAutomationsById<Selected = api.GetApiV1MeAutomationsByIdResponse>(
  request: api.GetApiV1MeAutomationsByIdRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeAutomationsByIdResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/automations/{id}'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeAutomationsById',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeAutomationsById(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/me/automations/{id}',
      operationId: 'getApiV1MeAutomationsById',
    },
  });
}

export function useGetApiV1MeAutomationsByIdV2<Selected = api.GetApiV1MeAutomationsByIdV2Response>(
  request: api.GetApiV1MeAutomationsByIdV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeAutomationsByIdV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/automations/{id}'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeAutomationsByIdV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeAutomationsByIdV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/me/automations/{id}',
      operationId: 'getApiV1MeAutomationsByIdV2',
    },
  });
}

export function useGetApiV1MeAutomationsByIdActions<
  Selected = api.GetApiV1MeAutomationsByIdActionsResponse,
>(
  request: api.GetApiV1MeAutomationsByIdActionsRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeAutomationsByIdActionsResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/automations/{id}/actions'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeAutomationsByIdActions',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeAutomationsByIdActions(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/me/automations/{id}/actions',
      operationId: 'getApiV1MeAutomationsByIdActions',
    },
  });
}

export function useGetApiV1MeAutomationsByIdActionsV2<
  Selected = api.GetApiV1MeAutomationsByIdActionsV2Response,
>(
  request: api.GetApiV1MeAutomationsByIdActionsV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeAutomationsByIdActionsV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/automations/{id}/actions'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeAutomationsByIdActionsV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeAutomationsByIdActionsV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/me/automations/{id}/actions',
      operationId: 'getApiV1MeAutomationsByIdActionsV2',
    },
  });
}

export function useGetApiV1MeAutomationsByIdSchedule<
  Selected = api.GetApiV1MeAutomationsByIdScheduleResponse,
>(
  request: api.GetApiV1MeAutomationsByIdScheduleRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeAutomationsByIdScheduleResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/automations/{id}/schedule'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeAutomationsByIdSchedule',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeAutomationsByIdSchedule(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/me/automations/{id}/schedule',
      operationId: 'getApiV1MeAutomationsByIdSchedule',
    },
  });
}

export function useGetApiV1MeAutomationsByIdScheduleV2<
  Selected = api.GetApiV1MeAutomationsByIdScheduleV2Response,
>(
  request: api.GetApiV1MeAutomationsByIdScheduleV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeAutomationsByIdScheduleV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/automations/{id}/schedule'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeAutomationsByIdScheduleV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeAutomationsByIdScheduleV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/me/automations/{id}/schedule',
      operationId: 'getApiV1MeAutomationsByIdScheduleV2',
    },
  });
}

export function useGetApiV1MeAutomationsSavings<
  Selected = api.GetApiV1MeAutomationsSavingsResponse,
>(
  request: api.GetApiV1MeAutomationsSavingsRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeAutomationsSavingsResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/automations/savings'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeAutomationsSavings',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeAutomationsSavings(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/me/automations/savings',
      operationId: 'getApiV1MeAutomationsSavings',
    },
  });
}

export function useGetApiV1MeAutomationsSavingsV2<
  Selected = api.GetApiV1MeAutomationsSavingsV2Response,
>(
  request: api.GetApiV1MeAutomationsSavingsV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeAutomationsSavingsV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/automations/savings'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeAutomationsSavingsV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeAutomationsSavingsV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/me/automations/savings',
      operationId: 'getApiV1MeAutomationsSavingsV2',
    },
  });
}

export function useGetApiV1MeCalendarsById<Selected = api.GetApiV1MeCalendarsByIdResponse>(
  request: api.GetApiV1MeCalendarsByIdRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeCalendarsByIdResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/calendars/{id}'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeCalendarsById',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeCalendarsById(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/me/calendars/{id}',
      operationId: 'getApiV1MeCalendarsById',
    },
  });
}

export function useGetApiV1MeCalendarsByIdV2<Selected = api.GetApiV1MeCalendarsByIdV2Response>(
  request: api.GetApiV1MeCalendarsByIdV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeCalendarsByIdV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/calendars/{id}'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeCalendarsByIdV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeCalendarsByIdV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/me/calendars/{id}',
      operationId: 'getApiV1MeCalendarsByIdV2',
    },
  });
}

export function useGetApiV1MeCalendarsConnections<
  Selected = api.GetApiV1MeCalendarsConnectionsResponse,
>(
  request: api.GetApiV1MeCalendarsConnectionsRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeCalendarsConnectionsResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/calendars/connections'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeCalendarsConnections',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeCalendarsConnections(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/me/calendars/connections',
      operationId: 'getApiV1MeCalendarsConnections',
    },
  });
}

export function useGetApiV1MeCalendarsConnectionsV2<
  Selected = api.GetApiV1MeCalendarsConnectionsV2Response,
>(
  request: api.GetApiV1MeCalendarsConnectionsV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeCalendarsConnectionsV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/calendars/connections'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeCalendarsConnectionsV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeCalendarsConnectionsV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/me/calendars/connections',
      operationId: 'getApiV1MeCalendarsConnectionsV2',
    },
  });
}

export function useGetApiV1MeCalendarsOauthGoogleCallback<
  Selected = api.GetApiV1MeCalendarsOauthGoogleCallbackResponse,
>(
  request: api.GetApiV1MeCalendarsOauthGoogleCallbackRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeCalendarsOauthGoogleCallbackResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/calendars/oauth/google/callback'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeCalendarsOauthGoogleCallback',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeCalendarsOauthGoogleCallback(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/me/calendars/oauth/google/callback',
      operationId: 'getApiV1MeCalendarsOauthGoogleCallback',
    },
  });
}

export function useGetApiV1MeClockSettings<Selected = api.GetApiV1MeClockSettingsResponse>(
  request: api.GetApiV1MeClockSettingsRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeClockSettingsResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/clock-settings'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeClockSettings',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeClockSettings(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/me/clock-settings',
      operationId: 'getApiV1MeClockSettings',
    },
  });
}

export function useGetApiV1MeClockSettingsV2<Selected = api.GetApiV1MeClockSettingsV2Response>(
  request: api.GetApiV1MeClockSettingsV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeClockSettingsV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/clock-settings'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeClockSettingsV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeClockSettingsV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/me/clock-settings',
      operationId: 'getApiV1MeClockSettingsV2',
    },
  });
}

export function useGetApiV1MeDevices<Selected = api.GetApiV1MeDevicesResponse>(
  request: api.GetApiV1MeDevicesRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeDevicesResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/devices'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1MeDevices', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeDevices(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/me/devices', operationId: 'getApiV1MeDevices' },
  });
}

export function useGetApiV1MeDevicesV2<Selected = api.GetApiV1MeDevicesV2Response>(
  request: api.GetApiV1MeDevicesV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeDevicesV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/devices'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1MeDevicesV2', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeDevicesV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/me/devices', operationId: 'getApiV1MeDevicesV2' },
  });
}

export function useGetApiV1MeDevicesById<Selected = api.GetApiV1MeDevicesByIdResponse>(
  request: api.GetApiV1MeDevicesByIdRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeDevicesByIdResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/devices/{id}'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeDevicesById',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeDevicesById(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/me/devices/{id}', operationId: 'getApiV1MeDevicesById' },
  });
}

export function useGetApiV1MeDevicesByIdV2<Selected = api.GetApiV1MeDevicesByIdV2Response>(
  request: api.GetApiV1MeDevicesByIdV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeDevicesByIdV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/devices/{id}'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeDevicesByIdV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeDevicesByIdV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/me/devices/{id}', operationId: 'getApiV1MeDevicesByIdV2' },
  });
}

export function useGetApiV1MeDevicesByIdCommandsByActionId<
  Selected = api.GetApiV1MeDevicesByIdCommandsByActionIdResponse,
>(
  request: api.GetApiV1MeDevicesByIdCommandsByActionIdRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeDevicesByIdCommandsByActionIdResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/devices/{id}/commands/{actionId}'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeDevicesByIdCommandsByActionId',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeDevicesByIdCommandsByActionId(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/me/devices/{id}/commands/{actionId}',
      operationId: 'getApiV1MeDevicesByIdCommandsByActionId',
    },
  });
}

export function useGetApiV1MeDevicesByIdCommandsByActionIdV2<
  Selected = api.GetApiV1MeDevicesByIdCommandsByActionIdV2Response,
>(
  request: api.GetApiV1MeDevicesByIdCommandsByActionIdV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<
      api.GetApiV1MeDevicesByIdCommandsByActionIdV2Response,
      HommikApiError,
      Selected
    >,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/devices/{id}/commands/{actionId}'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeDevicesByIdCommandsByActionIdV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeDevicesByIdCommandsByActionIdV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/me/devices/{id}/commands/{actionId}',
      operationId: 'getApiV1MeDevicesByIdCommandsByActionIdV2',
    },
  });
}

export function useGetApiV1MeDevicesByIdLogConsents<
  Selected = api.GetApiV1MeDevicesByIdLogConsentsResponse,
>(
  request: api.GetApiV1MeDevicesByIdLogConsentsRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeDevicesByIdLogConsentsResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/devices/{id}/log-consents'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeDevicesByIdLogConsents',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeDevicesByIdLogConsents(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/me/devices/{id}/log-consents',
      operationId: 'getApiV1MeDevicesByIdLogConsents',
    },
  });
}

export function useGetApiV1MeDevicesByIdLogConsentsV2<
  Selected = api.GetApiV1MeDevicesByIdLogConsentsV2Response,
>(
  request: api.GetApiV1MeDevicesByIdLogConsentsV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeDevicesByIdLogConsentsV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/devices/{id}/log-consents'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeDevicesByIdLogConsentsV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeDevicesByIdLogConsentsV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/me/devices/{id}/log-consents',
      operationId: 'getApiV1MeDevicesByIdLogConsentsV2',
    },
  });
}

export function useGetApiV1MediaByKeyWebp<Selected = api.GetApiV1MediaByKeyWebpResponse>(
  request: api.GetApiV1MediaByKeyWebpRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1MediaByKeyWebpResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/media/{key}.webp'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MediaByKeyWebp',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MediaByKeyWebp(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/media/{key}.webp', operationId: 'getApiV1MediaByKeyWebp' },
  });
}

export function useGetApiV1MeDigestToday<Selected = api.GetApiV1MeDigestTodayResponse>(
  request: api.GetApiV1MeDigestTodayRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeDigestTodayResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/digest/today'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeDigestToday',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeDigestToday(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/me/digest/today', operationId: 'getApiV1MeDigestToday' },
  });
}

export function useGetApiV1MeDigestTodayV2<Selected = api.GetApiV1MeDigestTodayV2Response>(
  request: api.GetApiV1MeDigestTodayV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeDigestTodayV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/digest/today'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeDigestTodayV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeDigestTodayV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/me/digest/today', operationId: 'getApiV1MeDigestTodayV2' },
  });
}

export function useGetApiV1MeDigestTodayAudio<Selected = api.GetApiV1MeDigestTodayAudioResponse>(
  request: api.GetApiV1MeDigestTodayAudioRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeDigestTodayAudioResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/digest/today/audio'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeDigestTodayAudio',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeDigestTodayAudio(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/me/digest/today/audio',
      operationId: 'getApiV1MeDigestTodayAudio',
    },
  });
}

export function useGetApiV1MeDigestTodayAudioV2<
  Selected = api.GetApiV1MeDigestTodayAudioV2Response,
>(
  request: api.GetApiV1MeDigestTodayAudioV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeDigestTodayAudioV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/digest/today/audio'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeDigestTodayAudioV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeDigestTodayAudioV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/me/digest/today/audio',
      operationId: 'getApiV1MeDigestTodayAudioV2',
    },
  });
}

export function useGetApiV1MeEmailSettings<Selected = api.GetApiV1MeEmailSettingsResponse>(
  request: api.GetApiV1MeEmailSettingsRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeEmailSettingsResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/email-settings'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeEmailSettings',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeEmailSettings(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/me/email-settings',
      operationId: 'getApiV1MeEmailSettings',
    },
  });
}

export function useGetApiV1MeEmailSettingsV2<Selected = api.GetApiV1MeEmailSettingsV2Response>(
  request: api.GetApiV1MeEmailSettingsV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeEmailSettingsV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/email-settings'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeEmailSettingsV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeEmailSettingsV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/me/email-settings',
      operationId: 'getApiV1MeEmailSettingsV2',
    },
  });
}

export function useGetApiV1MeEnergySettings<Selected = api.GetApiV1MeEnergySettingsResponse>(
  request: api.GetApiV1MeEnergySettingsRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeEnergySettingsResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/energy-settings'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeEnergySettings',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeEnergySettings(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/me/energy-settings',
      operationId: 'getApiV1MeEnergySettings',
    },
  });
}

export function useGetApiV1MeEnergySettingsV2<Selected = api.GetApiV1MeEnergySettingsV2Response>(
  request: api.GetApiV1MeEnergySettingsV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeEnergySettingsV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/energy-settings'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeEnergySettingsV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeEnergySettingsV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/me/energy-settings',
      operationId: 'getApiV1MeEnergySettingsV2',
    },
  });
}

export function useGetApiV1MeExperiments<Selected = api.GetApiV1MeExperimentsResponse>(
  request: api.GetApiV1MeExperimentsRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeExperimentsResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/experiments'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeExperiments',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeExperiments(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/me/experiments', operationId: 'getApiV1MeExperiments' },
  });
}

export function useGetApiV1MeExperimentsV2<Selected = api.GetApiV1MeExperimentsV2Response>(
  request: api.GetApiV1MeExperimentsV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeExperimentsV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/experiments'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeExperimentsV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeExperimentsV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/me/experiments', operationId: 'getApiV1MeExperimentsV2' },
  });
}

export function useGetApiV1MeExport<Selected = api.GetApiV1MeExportResponse>(
  request: api.GetApiV1MeExportRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeExportResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/export'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1MeExport', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeExport(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/me/export', operationId: 'getApiV1MeExport' },
  });
}

export function useGetApiV1MeFeatureFlags<Selected = api.GetApiV1MeFeatureFlagsResponse>(
  request: api.GetApiV1MeFeatureFlagsRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeFeatureFlagsResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/feature-flags'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeFeatureFlags',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeFeatureFlags(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/me/feature-flags', operationId: 'getApiV1MeFeatureFlags' },
  });
}

export function useGetApiV1MeFeatureFlagsV2<Selected = api.GetApiV1MeFeatureFlagsV2Response>(
  request: api.GetApiV1MeFeatureFlagsV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeFeatureFlagsV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/feature-flags'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeFeatureFlagsV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeFeatureFlagsV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/me/feature-flags',
      operationId: 'getApiV1MeFeatureFlagsV2',
    },
  });
}

export function useGetApiV1MeFeedback<Selected = api.GetApiV1MeFeedbackResponse>(
  request: api.GetApiV1MeFeedbackRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeFeedbackResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/feedback'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1MeFeedback', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeFeedback(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/me/feedback', operationId: 'getApiV1MeFeedback' },
  });
}

export function useGetApiV1MeFeedbackV2<Selected = api.GetApiV1MeFeedbackV2Response>(
  request: api.GetApiV1MeFeedbackV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeFeedbackV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/feedback'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1MeFeedbackV2', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeFeedbackV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/me/feedback', operationId: 'getApiV1MeFeedbackV2' },
  });
}

export function useGetApiV1MeForecastSettings<Selected = api.GetApiV1MeForecastSettingsResponse>(
  request: api.GetApiV1MeForecastSettingsRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeForecastSettingsResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/forecast-settings'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeForecastSettings',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeForecastSettings(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/me/forecast-settings',
      operationId: 'getApiV1MeForecastSettings',
    },
  });
}

export function useGetApiV1MeForecastSettingsV2<
  Selected = api.GetApiV1MeForecastSettingsV2Response,
>(
  request: api.GetApiV1MeForecastSettingsV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeForecastSettingsV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/forecast-settings'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeForecastSettingsV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeForecastSettingsV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/me/forecast-settings',
      operationId: 'getApiV1MeForecastSettingsV2',
    },
  });
}

export function useGetApiV1MeHistory<Selected = api.GetApiV1MeHistoryResponse>(
  request: api.GetApiV1MeHistoryRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeHistoryResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/history'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1MeHistory', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeHistory(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/me/history', operationId: 'getApiV1MeHistory' },
  });
}

export function useGetApiV1MeHistoryV2<Selected = api.GetApiV1MeHistoryV2Response>(
  request: api.GetApiV1MeHistoryV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeHistoryV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/history'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1MeHistoryV2', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeHistoryV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/me/history', operationId: 'getApiV1MeHistoryV2' },
  });
}

export function useGetApiV1MeHouseholds<Selected = api.GetApiV1MeHouseholdsResponse>(
  request: api.GetApiV1MeHouseholdsRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeHouseholdsResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/households'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1MeHouseholds', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeHouseholds(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/me/households', operationId: 'getApiV1MeHouseholds' },
  });
}

export function useGetApiV1MeHouseholdsV2<Selected = api.GetApiV1MeHouseholdsV2Response>(
  request: api.GetApiV1MeHouseholdsV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeHouseholdsV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/households'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeHouseholdsV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeHouseholdsV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/me/households', operationId: 'getApiV1MeHouseholdsV2' },
  });
}

export function useGetApiV1MeImages<Selected = api.GetApiV1MeImagesResponse>(
  request: api.GetApiV1MeImagesRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeImagesResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/images'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1MeImages', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeImages(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/me/images', operationId: 'getApiV1MeImages' },
  });
}

export function useGetApiV1MeImagesV2<Selected = api.GetApiV1MeImagesV2Response>(
  request: api.GetApiV1MeImagesV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeImagesV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/images'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1MeImagesV2', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeImagesV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/me/images', operationId: 'getApiV1MeImagesV2' },
  });
}

export function useGetApiV1MeIntegrations<Selected = api.GetApiV1MeIntegrationsResponse>(
  request: api.GetApiV1MeIntegrationsRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeIntegrationsResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/integrations'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeIntegrations',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeIntegrations(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/me/integrations', operationId: 'getApiV1MeIntegrations' },
  });
}

export function useGetApiV1MeIntegrationsV2<Selected = api.GetApiV1MeIntegrationsV2Response>(
  request: api.GetApiV1MeIntegrationsV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeIntegrationsV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/integrations'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeIntegrationsV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeIntegrationsV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/me/integrations',
      operationId: 'getApiV1MeIntegrationsV2',
    },
  });
}

export function useGetApiV1MeIntegrationsActionsById<
  Selected = api.GetApiV1MeIntegrationsActionsByIdResponse,
>(
  request: api.GetApiV1MeIntegrationsActionsByIdRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeIntegrationsActionsByIdResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/integrations/actions/{id}'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeIntegrationsActionsById',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeIntegrationsActionsById(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/me/integrations/actions/{id}',
      operationId: 'getApiV1MeIntegrationsActionsById',
    },
  });
}

export function useGetApiV1MeIntegrationsActionsByIdV2<
  Selected = api.GetApiV1MeIntegrationsActionsByIdV2Response,
>(
  request: api.GetApiV1MeIntegrationsActionsByIdV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeIntegrationsActionsByIdV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/integrations/actions/{id}'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeIntegrationsActionsByIdV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeIntegrationsActionsByIdV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/me/integrations/actions/{id}',
      operationId: 'getApiV1MeIntegrationsActionsByIdV2',
    },
  });
}

export function useGetApiV1MeIntegrationsHomeassistant<
  Selected = api.GetApiV1MeIntegrationsHomeassistantResponse,
>(
  request: api.GetApiV1MeIntegrationsHomeassistantRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeIntegrationsHomeassistantResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/integrations/homeassistant'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeIntegrationsHomeassistant',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeIntegrationsHomeassistant(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/me/integrations/homeassistant',
      operationId: 'getApiV1MeIntegrationsHomeassistant',
    },
  });
}

export function useGetApiV1MeIntegrationsHomeassistantV2<
  Selected = api.GetApiV1MeIntegrationsHomeassistantV2Response,
>(
  request: api.GetApiV1MeIntegrationsHomeassistantV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeIntegrationsHomeassistantV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/integrations/homeassistant'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeIntegrationsHomeassistantV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeIntegrationsHomeassistantV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/me/integrations/homeassistant',
      operationId: 'getApiV1MeIntegrationsHomeassistantV2',
    },
  });
}

export function useGetApiV1MeIntegrationsHomeassistantEntities<
  Selected = api.GetApiV1MeIntegrationsHomeassistantEntitiesResponse,
>(
  request: api.GetApiV1MeIntegrationsHomeassistantEntitiesRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<
      api.GetApiV1MeIntegrationsHomeassistantEntitiesResponse,
      HommikApiError,
      Selected
    >,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/integrations/homeassistant/entities'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeIntegrationsHomeassistantEntities',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeIntegrationsHomeassistantEntities(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/me/integrations/homeassistant/entities',
      operationId: 'getApiV1MeIntegrationsHomeassistantEntities',
    },
  });
}

export function useGetApiV1MeIntegrationsHomeassistantEntitiesV2<
  Selected = api.GetApiV1MeIntegrationsHomeassistantEntitiesV2Response,
>(
  request: api.GetApiV1MeIntegrationsHomeassistantEntitiesV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<
      api.GetApiV1MeIntegrationsHomeassistantEntitiesV2Response,
      HommikApiError,
      Selected
    >,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/integrations/homeassistant/entities'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeIntegrationsHomeassistantEntitiesV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeIntegrationsHomeassistantEntitiesV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/me/integrations/homeassistant/entities',
      operationId: 'getApiV1MeIntegrationsHomeassistantEntitiesV2',
    },
  });
}

export function useGetApiV1MeIntegrationsIndoor<
  Selected = api.GetApiV1MeIntegrationsIndoorResponse,
>(
  request: api.GetApiV1MeIntegrationsIndoorRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeIntegrationsIndoorResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/integrations/indoor'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeIntegrationsIndoor',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeIntegrationsIndoor(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/me/integrations/indoor',
      operationId: 'getApiV1MeIntegrationsIndoor',
    },
  });
}

export function useGetApiV1MeIntegrationsIndoorV2<
  Selected = api.GetApiV1MeIntegrationsIndoorV2Response,
>(
  request: api.GetApiV1MeIntegrationsIndoorV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeIntegrationsIndoorV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/integrations/indoor'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeIntegrationsIndoorV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeIntegrationsIndoorV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/me/integrations/indoor',
      operationId: 'getApiV1MeIntegrationsIndoorV2',
    },
  });
}

export function useGetApiV1MeIntegrationsShelly<
  Selected = api.GetApiV1MeIntegrationsShellyResponse,
>(
  request: api.GetApiV1MeIntegrationsShellyRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeIntegrationsShellyResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/integrations/shelly'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeIntegrationsShelly',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeIntegrationsShelly(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/me/integrations/shelly',
      operationId: 'getApiV1MeIntegrationsShelly',
    },
  });
}

export function useGetApiV1MeIntegrationsShellyV2<
  Selected = api.GetApiV1MeIntegrationsShellyV2Response,
>(
  request: api.GetApiV1MeIntegrationsShellyV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeIntegrationsShellyV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/integrations/shelly'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeIntegrationsShellyV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeIntegrationsShellyV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/me/integrations/shelly',
      operationId: 'getApiV1MeIntegrationsShellyV2',
    },
  });
}

export function useGetApiV1MeIntegrationsShellyById<
  Selected = api.GetApiV1MeIntegrationsShellyByIdResponse,
>(
  request: api.GetApiV1MeIntegrationsShellyByIdRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeIntegrationsShellyByIdResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/integrations/shelly/{id}'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeIntegrationsShellyById',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeIntegrationsShellyById(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/me/integrations/shelly/{id}',
      operationId: 'getApiV1MeIntegrationsShellyById',
    },
  });
}

export function useGetApiV1MeIntegrationsShellyByIdV2<
  Selected = api.GetApiV1MeIntegrationsShellyByIdV2Response,
>(
  request: api.GetApiV1MeIntegrationsShellyByIdV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeIntegrationsShellyByIdV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/integrations/shelly/{id}'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeIntegrationsShellyByIdV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeIntegrationsShellyByIdV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/me/integrations/shelly/{id}',
      operationId: 'getApiV1MeIntegrationsShellyByIdV2',
    },
  });
}

export function useGetApiV1MeLoan<Selected = api.GetApiV1MeLoanResponse>(
  request: api.GetApiV1MeLoanRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeLoanResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/loan'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1MeLoan', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeLoan(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/me/loan', operationId: 'getApiV1MeLoan' },
  });
}

export function useGetApiV1MeLoanV2<Selected = api.GetApiV1MeLoanV2Response>(
  request: api.GetApiV1MeLoanV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeLoanV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/loan'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1MeLoanV2', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeLoanV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/me/loan', operationId: 'getApiV1MeLoanV2' },
  });
}

export function useGetApiV1MeNewsFilters<Selected = api.GetApiV1MeNewsFiltersResponse>(
  request: api.GetApiV1MeNewsFiltersRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeNewsFiltersResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/news-filters'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeNewsFilters',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeNewsFilters(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/me/news-filters', operationId: 'getApiV1MeNewsFilters' },
  });
}

export function useGetApiV1MeNewsFiltersV2<Selected = api.GetApiV1MeNewsFiltersV2Response>(
  request: api.GetApiV1MeNewsFiltersV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeNewsFiltersV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/news-filters'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeNewsFiltersV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeNewsFiltersV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/me/news-filters', operationId: 'getApiV1MeNewsFiltersV2' },
  });
}

export function useGetApiV1MeNotifications<Selected = api.GetApiV1MeNotificationsResponse>(
  request: api.GetApiV1MeNotificationsRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeNotificationsResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/notifications'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeNotifications',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeNotifications(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/me/notifications',
      operationId: 'getApiV1MeNotifications',
    },
  });
}

export function useGetApiV1MeNotificationsV2<Selected = api.GetApiV1MeNotificationsV2Response>(
  request: api.GetApiV1MeNotificationsV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeNotificationsV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/notifications'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeNotificationsV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeNotificationsV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/me/notifications',
      operationId: 'getApiV1MeNotificationsV2',
    },
  });
}

export function useGetApiV1MeParcels<Selected = api.GetApiV1MeParcelsResponse>(
  request: api.GetApiV1MeParcelsRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeParcelsResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/parcels'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1MeParcels', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeParcels(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/me/parcels', operationId: 'getApiV1MeParcels' },
  });
}

export function useGetApiV1MeParcelsV2<Selected = api.GetApiV1MeParcelsV2Response>(
  request: api.GetApiV1MeParcelsV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeParcelsV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/parcels'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1MeParcelsV2', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeParcelsV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/me/parcels', operationId: 'getApiV1MeParcelsV2' },
  });
}

export function useGetApiV1MePortfolio<Selected = api.GetApiV1MePortfolioResponse>(
  request: api.GetApiV1MePortfolioRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MePortfolioResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/portfolio'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1MePortfolio', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MePortfolio(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/me/portfolio', operationId: 'getApiV1MePortfolio' },
  });
}

export function useGetApiV1MePortfolioV2<Selected = api.GetApiV1MePortfolioV2Response>(
  request: api.GetApiV1MePortfolioV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MePortfolioV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/portfolio'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MePortfolioV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MePortfolioV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/me/portfolio', operationId: 'getApiV1MePortfolioV2' },
  });
}

export function useGetApiV1MePreferences<Selected = api.GetApiV1MePreferencesResponse>(
  request: api.GetApiV1MePreferencesRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MePreferencesResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/preferences'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MePreferences',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MePreferences(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/me/preferences', operationId: 'getApiV1MePreferences' },
  });
}

export function useGetApiV1MePreferencesV2<Selected = api.GetApiV1MePreferencesV2Response>(
  request: api.GetApiV1MePreferencesV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MePreferencesV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/preferences'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MePreferencesV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MePreferencesV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/me/preferences', operationId: 'getApiV1MePreferencesV2' },
  });
}

export function useGetApiV1MePushSettings<Selected = api.GetApiV1MePushSettingsResponse>(
  request: api.GetApiV1MePushSettingsRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MePushSettingsResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/push-settings'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MePushSettings',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MePushSettings(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/me/push-settings', operationId: 'getApiV1MePushSettings' },
  });
}

export function useGetApiV1MePushSettingsV2<Selected = api.GetApiV1MePushSettingsV2Response>(
  request: api.GetApiV1MePushSettingsV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MePushSettingsV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/push-settings'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MePushSettingsV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MePushSettingsV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/me/push-settings',
      operationId: 'getApiV1MePushSettingsV2',
    },
  });
}

export function useGetApiV1MePushSubscriptions<Selected = api.GetApiV1MePushSubscriptionsResponse>(
  request: api.GetApiV1MePushSubscriptionsRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MePushSubscriptionsResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/push-subscriptions'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MePushSubscriptions',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MePushSubscriptions(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/me/push-subscriptions',
      operationId: 'getApiV1MePushSubscriptions',
    },
  });
}

export function useGetApiV1MePushSubscriptionsV2<
  Selected = api.GetApiV1MePushSubscriptionsV2Response,
>(
  request: api.GetApiV1MePushSubscriptionsV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MePushSubscriptionsV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/push-subscriptions'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MePushSubscriptionsV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MePushSubscriptionsV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/me/push-subscriptions',
      operationId: 'getApiV1MePushSubscriptionsV2',
    },
  });
}

export function useGetApiV1MeRecommendations<Selected = api.GetApiV1MeRecommendationsResponse>(
  request: api.GetApiV1MeRecommendationsRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeRecommendationsResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/recommendations'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeRecommendations',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeRecommendations(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/me/recommendations',
      operationId: 'getApiV1MeRecommendations',
    },
  });
}

export function useGetApiV1MeRecommendationsV2<Selected = api.GetApiV1MeRecommendationsV2Response>(
  request: api.GetApiV1MeRecommendationsV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeRecommendationsV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/recommendations'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeRecommendationsV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeRecommendationsV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/me/recommendations',
      operationId: 'getApiV1MeRecommendationsV2',
    },
  });
}

export function useGetApiV1MeSaved<Selected = api.GetApiV1MeSavedResponse>(
  request: api.GetApiV1MeSavedRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeSavedResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/saved'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1MeSaved', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeSaved(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/me/saved', operationId: 'getApiV1MeSaved' },
  });
}

export function useGetApiV1MeSavedV2<Selected = api.GetApiV1MeSavedV2Response>(
  request: api.GetApiV1MeSavedV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeSavedV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/saved'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1MeSavedV2', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeSavedV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/me/saved', operationId: 'getApiV1MeSavedV2' },
  });
}

export function useGetApiV1MeSetupNext<Selected = api.GetApiV1MeSetupNextResponse>(
  request: api.GetApiV1MeSetupNextRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeSetupNextResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/setup/next'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1MeSetupNext', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeSetupNext(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/me/setup/next', operationId: 'getApiV1MeSetupNext' },
  });
}

export function useGetApiV1MeSetupNextV2<Selected = api.GetApiV1MeSetupNextV2Response>(
  request: api.GetApiV1MeSetupNextV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeSetupNextV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/setup/next'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeSetupNextV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeSetupNextV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/me/setup/next', operationId: 'getApiV1MeSetupNextV2' },
  });
}

export function useGetApiV1MeStops<Selected = api.GetApiV1MeStopsResponse>(
  request: api.GetApiV1MeStopsRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeStopsResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/stops'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1MeStops', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeStops(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/me/stops', operationId: 'getApiV1MeStops' },
  });
}

export function useGetApiV1MeStopsV2<Selected = api.GetApiV1MeStopsV2Response>(
  request: api.GetApiV1MeStopsV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeStopsV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/stops'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1MeStopsV2', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeStopsV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/me/stops', operationId: 'getApiV1MeStopsV2' },
  });
}

export function useGetApiV1MeTransportFavourites<
  Selected = api.GetApiV1MeTransportFavouritesResponse,
>(
  request: api.GetApiV1MeTransportFavouritesRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeTransportFavouritesResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/transport/favourites'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeTransportFavourites',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeTransportFavourites(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/me/transport/favourites',
      operationId: 'getApiV1MeTransportFavourites',
    },
  });
}

export function useGetApiV1MeTransportFavouritesV2<
  Selected = api.GetApiV1MeTransportFavouritesV2Response,
>(
  request: api.GetApiV1MeTransportFavouritesV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1MeTransportFavouritesV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/me/transport/favourites'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1MeTransportFavouritesV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1MeTransportFavouritesV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/me/transport/favourites',
      operationId: 'getApiV1MeTransportFavouritesV2',
    },
  });
}

export function useGetApiV1Nameday<Selected = api.GetApiV1NamedayResponse>(
  request: api.GetApiV1NamedayRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1NamedayResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/nameday'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1Nameday', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1Nameday(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/nameday', operationId: 'getApiV1Nameday' },
  });
}

export function useGetApiV1NamedayV2<Selected = api.GetApiV1NamedayV2Response>(
  request: api.GetApiV1NamedayV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1NamedayV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/nameday'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1NamedayV2', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1NamedayV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/nameday', operationId: 'getApiV1NamedayV2' },
  });
}

export function useGetApiV1NarrationAudioById<Selected = api.GetApiV1NarrationAudioByIdResponse>(
  request: api.GetApiV1NarrationAudioByIdRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1NarrationAudioByIdResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/narration/audio/{id}'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1NarrationAudioById',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1NarrationAudioById(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/narration/audio/{id}',
      operationId: 'getApiV1NarrationAudioById',
    },
  });
}

export function useGetApiV1News<Selected = api.GetApiV1NewsResponse>(
  request: api.GetApiV1NewsRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1NewsResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/news'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1News', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1News(client, { ...request, signal: requestSignal(signal, request.signal) }),
    meta: { hommik: true, path: '/api/v1/news', operationId: 'getApiV1News' },
  });
}

export function useGetApiV1NewsV2<Selected = api.GetApiV1NewsV2Response>(
  request: api.GetApiV1NewsV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1NewsV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/news'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1NewsV2', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1NewsV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/news', operationId: 'getApiV1NewsV2' },
  });
}

export function useGetApiV1NewsByIdTranslation<Selected = api.GetApiV1NewsByIdTranslationResponse>(
  request: api.GetApiV1NewsByIdTranslationRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1NewsByIdTranslationResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/news/{id}/translation'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1NewsByIdTranslation',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1NewsByIdTranslation(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/news/{id}/translation',
      operationId: 'getApiV1NewsByIdTranslation',
    },
  });
}

export function useGetApiV1NewsByIdTranslationV2<
  Selected = api.GetApiV1NewsByIdTranslationV2Response,
>(
  request: api.GetApiV1NewsByIdTranslationV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1NewsByIdTranslationV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/news/{id}/translation'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1NewsByIdTranslationV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1NewsByIdTranslationV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/news/{id}/translation',
      operationId: 'getApiV1NewsByIdTranslationV2',
    },
  });
}

export function useGetApiV1NewsSources<Selected = api.GetApiV1NewsSourcesResponse>(
  request: api.GetApiV1NewsSourcesRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1NewsSourcesResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/news/sources'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1NewsSources', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1NewsSources(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/news/sources', operationId: 'getApiV1NewsSources' },
  });
}

export function useGetApiV1NewsSourcesV2<Selected = api.GetApiV1NewsSourcesV2Response>(
  request: api.GetApiV1NewsSourcesV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1NewsSourcesV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/news/sources'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1NewsSourcesV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1NewsSourcesV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/news/sources', operationId: 'getApiV1NewsSourcesV2' },
  });
}

export function useGetApiV1NewsStories<Selected = api.GetApiV1NewsStoriesResponse>(
  request: api.GetApiV1NewsStoriesRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1NewsStoriesResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/news/stories'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1NewsStories', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1NewsStories(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/news/stories', operationId: 'getApiV1NewsStories' },
  });
}

export function useGetApiV1NewsStoriesV2<Selected = api.GetApiV1NewsStoriesV2Response>(
  request: api.GetApiV1NewsStoriesV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1NewsStoriesV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/news/stories'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1NewsStoriesV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1NewsStoriesV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/news/stories', operationId: 'getApiV1NewsStoriesV2' },
  });
}

export function useGetApiV1NewsStoriesByIdCoverage<
  Selected = api.GetApiV1NewsStoriesByIdCoverageResponse,
>(
  request: api.GetApiV1NewsStoriesByIdCoverageRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1NewsStoriesByIdCoverageResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/news/stories/{id}/coverage'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1NewsStoriesByIdCoverage',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1NewsStoriesByIdCoverage(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/news/stories/{id}/coverage',
      operationId: 'getApiV1NewsStoriesByIdCoverage',
    },
  });
}

export function useGetApiV1NewsStoriesByIdCoverageV2<
  Selected = api.GetApiV1NewsStoriesByIdCoverageV2Response,
>(
  request: api.GetApiV1NewsStoriesByIdCoverageV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1NewsStoriesByIdCoverageV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/news/stories/{id}/coverage'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1NewsStoriesByIdCoverageV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1NewsStoriesByIdCoverageV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/news/stories/{id}/coverage',
      operationId: 'getApiV1NewsStoriesByIdCoverageV2',
    },
  });
}

export function useGetApiV1NewsStoriesByIdSummary<
  Selected = api.GetApiV1NewsStoriesByIdSummaryResponse,
>(
  request: api.GetApiV1NewsStoriesByIdSummaryRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1NewsStoriesByIdSummaryResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/news/stories/{id}/summary'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1NewsStoriesByIdSummary',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1NewsStoriesByIdSummary(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/news/stories/{id}/summary',
      operationId: 'getApiV1NewsStoriesByIdSummary',
    },
  });
}

export function useGetApiV1NewsStoriesByIdSummaryV2<
  Selected = api.GetApiV1NewsStoriesByIdSummaryV2Response,
>(
  request: api.GetApiV1NewsStoriesByIdSummaryV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1NewsStoriesByIdSummaryV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/news/stories/{id}/summary'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1NewsStoriesByIdSummaryV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1NewsStoriesByIdSummaryV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/news/stories/{id}/summary',
      operationId: 'getApiV1NewsStoriesByIdSummaryV2',
    },
  });
}

export function useGetApiV1NewsTrending<Selected = api.GetApiV1NewsTrendingResponse>(
  request: api.GetApiV1NewsTrendingRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1NewsTrendingResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/news/trending'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1NewsTrending', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1NewsTrending(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/news/trending', operationId: 'getApiV1NewsTrending' },
  });
}

export function useGetApiV1NewsTrendingV2<Selected = api.GetApiV1NewsTrendingV2Response>(
  request: api.GetApiV1NewsTrendingV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1NewsTrendingV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/news/trending'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1NewsTrendingV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1NewsTrendingV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/news/trending', operationId: 'getApiV1NewsTrendingV2' },
  });
}

export function useGetApiV1Onboarding<Selected = api.GetApiV1OnboardingResponse>(
  request: api.GetApiV1OnboardingRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1OnboardingResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/onboarding'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1Onboarding', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1Onboarding(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/onboarding', operationId: 'getApiV1Onboarding' },
  });
}

export function useGetApiV1OnboardingV2<Selected = api.GetApiV1OnboardingV2Response>(
  request: api.GetApiV1OnboardingV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1OnboardingV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/onboarding'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1OnboardingV2', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1OnboardingV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/onboarding', operationId: 'getApiV1OnboardingV2' },
  });
}

export function useGetApiV1OnboardingDraftsByIdGeoReverse<
  Selected = api.GetApiV1OnboardingDraftsByIdGeoReverseResponse,
>(
  request: api.GetApiV1OnboardingDraftsByIdGeoReverseRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1OnboardingDraftsByIdGeoReverseResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/onboarding/drafts/{id}/geo/reverse'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1OnboardingDraftsByIdGeoReverse',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1OnboardingDraftsByIdGeoReverse(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/onboarding/drafts/{id}/geo/reverse',
      operationId: 'getApiV1OnboardingDraftsByIdGeoReverse',
    },
  });
}

export function useGetApiV1OnboardingDraftsByIdGeoReverseV2<
  Selected = api.GetApiV1OnboardingDraftsByIdGeoReverseV2Response,
>(
  request: api.GetApiV1OnboardingDraftsByIdGeoReverseV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1OnboardingDraftsByIdGeoReverseV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/onboarding/drafts/{id}/geo/reverse'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1OnboardingDraftsByIdGeoReverseV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1OnboardingDraftsByIdGeoReverseV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/onboarding/drafts/{id}/geo/reverse',
      operationId: 'getApiV1OnboardingDraftsByIdGeoReverseV2',
    },
  });
}

export function useGetApiV1OnboardingDraftsByIdGeoSearch<
  Selected = api.GetApiV1OnboardingDraftsByIdGeoSearchResponse,
>(
  request: api.GetApiV1OnboardingDraftsByIdGeoSearchRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1OnboardingDraftsByIdGeoSearchResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/onboarding/drafts/{id}/geo/search'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1OnboardingDraftsByIdGeoSearch',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1OnboardingDraftsByIdGeoSearch(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/onboarding/drafts/{id}/geo/search',
      operationId: 'getApiV1OnboardingDraftsByIdGeoSearch',
    },
  });
}

export function useGetApiV1OnboardingDraftsByIdGeoSearchV2<
  Selected = api.GetApiV1OnboardingDraftsByIdGeoSearchV2Response,
>(
  request: api.GetApiV1OnboardingDraftsByIdGeoSearchV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1OnboardingDraftsByIdGeoSearchV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/onboarding/drafts/{id}/geo/search'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1OnboardingDraftsByIdGeoSearchV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1OnboardingDraftsByIdGeoSearchV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/onboarding/drafts/{id}/geo/search',
      operationId: 'getApiV1OnboardingDraftsByIdGeoSearchV2',
    },
  });
}

export function useGetApiV1OnboardingDraftsByIdPreview<
  Selected = api.GetApiV1OnboardingDraftsByIdPreviewResponse,
>(
  request: api.GetApiV1OnboardingDraftsByIdPreviewRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1OnboardingDraftsByIdPreviewResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/onboarding/drafts/{id}/preview'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1OnboardingDraftsByIdPreview',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1OnboardingDraftsByIdPreview(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/onboarding/drafts/{id}/preview',
      operationId: 'getApiV1OnboardingDraftsByIdPreview',
    },
  });
}

export function useGetApiV1OnboardingDraftsByIdPreviewV2<
  Selected = api.GetApiV1OnboardingDraftsByIdPreviewV2Response,
>(
  request: api.GetApiV1OnboardingDraftsByIdPreviewV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1OnboardingDraftsByIdPreviewV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/onboarding/drafts/{id}/preview'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1OnboardingDraftsByIdPreviewV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1OnboardingDraftsByIdPreviewV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/onboarding/drafts/{id}/preview',
      operationId: 'getApiV1OnboardingDraftsByIdPreviewV2',
    },
  });
}

export function useGetApiV1OnboardingDraftsByIdTransportFavourites<
  Selected = api.GetApiV1OnboardingDraftsByIdTransportFavouritesResponse,
>(
  request: api.GetApiV1OnboardingDraftsByIdTransportFavouritesRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<
      api.GetApiV1OnboardingDraftsByIdTransportFavouritesResponse,
      HommikApiError,
      Selected
    >,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/onboarding/drafts/{id}/transport/favourites'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1OnboardingDraftsByIdTransportFavourites',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1OnboardingDraftsByIdTransportFavourites(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/onboarding/drafts/{id}/transport/favourites',
      operationId: 'getApiV1OnboardingDraftsByIdTransportFavourites',
    },
  });
}

export function useGetApiV1OnboardingDraftsByIdTransportFavouritesV2<
  Selected = api.GetApiV1OnboardingDraftsByIdTransportFavouritesV2Response,
>(
  request: api.GetApiV1OnboardingDraftsByIdTransportFavouritesV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<
      api.GetApiV1OnboardingDraftsByIdTransportFavouritesV2Response,
      HommikApiError,
      Selected
    >,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/onboarding/drafts/{id}/transport/favourites'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1OnboardingDraftsByIdTransportFavouritesV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1OnboardingDraftsByIdTransportFavouritesV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/onboarding/drafts/{id}/transport/favourites',
      operationId: 'getApiV1OnboardingDraftsByIdTransportFavouritesV2',
    },
  });
}

export function useGetApiV1OnboardingQuestions<Selected = api.GetApiV1OnboardingQuestionsResponse>(
  request: api.GetApiV1OnboardingQuestionsRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1OnboardingQuestionsResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/onboarding/questions'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1OnboardingQuestions',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1OnboardingQuestions(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/onboarding/questions',
      operationId: 'getApiV1OnboardingQuestions',
    },
  });
}

export function useGetApiV1OnboardingQuestionsV2<
  Selected = api.GetApiV1OnboardingQuestionsV2Response,
>(
  request: api.GetApiV1OnboardingQuestionsV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1OnboardingQuestionsV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/onboarding/questions'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1OnboardingQuestionsV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1OnboardingQuestionsV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/onboarding/questions',
      operationId: 'getApiV1OnboardingQuestionsV2',
    },
  });
}

export function useGetApiV1ParcelsCarriers<Selected = api.GetApiV1ParcelsCarriersResponse>(
  request: api.GetApiV1ParcelsCarriersRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1ParcelsCarriersResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/parcels/carriers'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1ParcelsCarriers',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1ParcelsCarriers(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/parcels/carriers',
      operationId: 'getApiV1ParcelsCarriers',
    },
  });
}

export function useGetApiV1ParcelsCarriersV2<Selected = api.GetApiV1ParcelsCarriersV2Response>(
  request: api.GetApiV1ParcelsCarriersV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1ParcelsCarriersV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/parcels/carriers'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1ParcelsCarriersV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1ParcelsCarriersV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/parcels/carriers',
      operationId: 'getApiV1ParcelsCarriersV2',
    },
  });
}

export function useGetApiV1Presets<Selected = api.GetApiV1PresetsResponse>(
  request: api.GetApiV1PresetsRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1PresetsResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/presets'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1Presets', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1Presets(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/presets', operationId: 'getApiV1Presets' },
  });
}

export function useGetApiV1PresetsV2<Selected = api.GetApiV1PresetsV2Response>(
  request: api.GetApiV1PresetsV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1PresetsV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/presets'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1PresetsV2', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1PresetsV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/presets', operationId: 'getApiV1PresetsV2' },
  });
}

export function useGetApiV1PublicIntro<Selected = api.GetApiV1PublicIntroResponse>(
  request: api.GetApiV1PublicIntroRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1PublicIntroResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/public/intro'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1PublicIntro', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1PublicIntro(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/public/intro', operationId: 'getApiV1PublicIntro' },
  });
}

export function useGetApiV1PublicIntroV2<Selected = api.GetApiV1PublicIntroV2Response>(
  request: api.GetApiV1PublicIntroV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1PublicIntroV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/public/intro'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1PublicIntroV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1PublicIntroV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/public/intro', operationId: 'getApiV1PublicIntroV2' },
  });
}

export function useGetApiV1PushKey<Selected = api.GetApiV1PushKeyResponse>(
  request: api.GetApiV1PushKeyRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1PushKeyResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/push/key'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1PushKey', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1PushKey(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/push/key', operationId: 'getApiV1PushKey' },
  });
}

export function useGetApiV1PushKeyV2<Selected = api.GetApiV1PushKeyV2Response>(
  request: api.GetApiV1PushKeyV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1PushKeyV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/push/key'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1PushKeyV2', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1PushKeyV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/push/key', operationId: 'getApiV1PushKeyV2' },
  });
}

export function useGetApiV1RByToken<Selected = api.GetApiV1RByTokenResponse>(
  request: api.GetApiV1RByTokenRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1RByTokenResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/r/{token}'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1RByToken', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1RByToken(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/r/{token}', operationId: 'getApiV1RByToken' },
  });
}

export function useGetApiV1RByTokenV2<Selected = api.GetApiV1RByTokenV2Response>(
  request: api.GetApiV1RByTokenV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1RByTokenV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/r/{token}'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1RByTokenV2', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1RByTokenV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/r/{token}', operationId: 'getApiV1RByTokenV2' },
  });
}

export function useGetApiV1ReferenceCoverageRegions<
  Selected = api.GetApiV1ReferenceCoverageRegionsResponse,
>(
  request: api.GetApiV1ReferenceCoverageRegionsRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1ReferenceCoverageRegionsResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/reference/coverage-regions'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1ReferenceCoverageRegions',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1ReferenceCoverageRegions(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/reference/coverage-regions',
      operationId: 'getApiV1ReferenceCoverageRegions',
    },
  });
}

export function useGetApiV1ReferenceCoverageRegionsV2<
  Selected = api.GetApiV1ReferenceCoverageRegionsV2Response,
>(
  request: api.GetApiV1ReferenceCoverageRegionsV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1ReferenceCoverageRegionsV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/reference/coverage-regions'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1ReferenceCoverageRegionsV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1ReferenceCoverageRegionsV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/reference/coverage-regions',
      operationId: 'getApiV1ReferenceCoverageRegionsV2',
    },
  });
}

export function useGetApiV1ReferenceOfficialSources<
  Selected = api.GetApiV1ReferenceOfficialSourcesResponse,
>(
  request: api.GetApiV1ReferenceOfficialSourcesRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1ReferenceOfficialSourcesResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/reference/official-sources'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1ReferenceOfficialSources',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1ReferenceOfficialSources(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/reference/official-sources',
      operationId: 'getApiV1ReferenceOfficialSources',
    },
  });
}

export function useGetApiV1ReferenceOfficialSourcesV2<
  Selected = api.GetApiV1ReferenceOfficialSourcesV2Response,
>(
  request: api.GetApiV1ReferenceOfficialSourcesV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1ReferenceOfficialSourcesV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/reference/official-sources'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1ReferenceOfficialSourcesV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1ReferenceOfficialSourcesV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/reference/official-sources',
      operationId: 'getApiV1ReferenceOfficialSourcesV2',
    },
  });
}

export function useGetApiV1Releases<Selected = api.GetApiV1ReleasesResponse>(
  request: api.GetApiV1ReleasesRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1ReleasesResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/releases'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1Releases', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1Releases(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/releases', operationId: 'getApiV1Releases' },
  });
}

export function useGetApiV1ReleasesV2<Selected = api.GetApiV1ReleasesV2Response>(
  request: api.GetApiV1ReleasesV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1ReleasesV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/releases'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1ReleasesV2', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1ReleasesV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/releases', operationId: 'getApiV1ReleasesV2' },
  });
}

export function useGetApiV1RemoteByDeviceId<Selected = api.GetApiV1RemoteByDeviceIdResponse>(
  request: api.GetApiV1RemoteByDeviceIdRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1RemoteByDeviceIdResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/remote/{deviceId}'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1RemoteByDeviceId',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1RemoteByDeviceId(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/remote/{deviceId}',
      operationId: 'getApiV1RemoteByDeviceId',
    },
  });
}

export function useGetApiV1RemoteByDeviceIdV2<Selected = api.GetApiV1RemoteByDeviceIdV2Response>(
  request: api.GetApiV1RemoteByDeviceIdV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1RemoteByDeviceIdV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/remote/{deviceId}'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1RemoteByDeviceIdV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1RemoteByDeviceIdV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/remote/{deviceId}',
      operationId: 'getApiV1RemoteByDeviceIdV2',
    },
  });
}

export function useGetApiV1RemoteByDeviceIdGeoSearch<
  Selected = api.GetApiV1RemoteByDeviceIdGeoSearchResponse,
>(
  request: api.GetApiV1RemoteByDeviceIdGeoSearchRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1RemoteByDeviceIdGeoSearchResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/remote/{deviceId}/geo/search'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1RemoteByDeviceIdGeoSearch',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1RemoteByDeviceIdGeoSearch(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/remote/{deviceId}/geo/search',
      operationId: 'getApiV1RemoteByDeviceIdGeoSearch',
    },
  });
}

export function useGetApiV1RemoteByDeviceIdGeoSearchV2<
  Selected = api.GetApiV1RemoteByDeviceIdGeoSearchV2Response,
>(
  request: api.GetApiV1RemoteByDeviceIdGeoSearchV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1RemoteByDeviceIdGeoSearchV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/remote/{deviceId}/geo/search'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1RemoteByDeviceIdGeoSearchV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1RemoteByDeviceIdGeoSearchV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/remote/{deviceId}/geo/search',
      operationId: 'getApiV1RemoteByDeviceIdGeoSearchV2',
    },
  });
}

export function useGetApiV1SByCode<Selected = api.GetApiV1SByCodeResponse>(
  request: api.GetApiV1SByCodeRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1SByCodeResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/s/{code}'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1SByCode', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1SByCode(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/s/{code}', operationId: 'getApiV1SByCode' },
  });
}

export function useGetApiV1Screen<Selected = api.GetApiV1ScreenResponse>(
  request: api.GetApiV1ScreenRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1ScreenResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/screen'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1Screen', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1Screen(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/screen', operationId: 'getApiV1Screen' },
  });
}

export function useGetApiV1ScreenV2<Selected = api.GetApiV1ScreenV2Response>(
  request: api.GetApiV1ScreenV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1ScreenV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/screen'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1ScreenV2', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1ScreenV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/screen', operationId: 'getApiV1ScreenV2' },
  });
}

export function useGetApiV1Search<Selected = api.GetApiV1SearchResponse>(
  request: api.GetApiV1SearchRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1SearchResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/search'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1Search', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1Search(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/search', operationId: 'getApiV1Search' },
  });
}

export function useGetApiV1SearchV2<Selected = api.GetApiV1SearchV2Response>(
  request: api.GetApiV1SearchV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1SearchV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/search'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1SearchV2', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1SearchV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/search', operationId: 'getApiV1SearchV2' },
  });
}

export function useGetApiV1SettingsSchema<Selected = api.GetApiV1SettingsSchemaResponse>(
  request: api.GetApiV1SettingsSchemaRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1SettingsSchemaResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/settings/schema'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1SettingsSchema',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1SettingsSchema(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/settings/schema', operationId: 'getApiV1SettingsSchema' },
  });
}

export function useGetApiV1SettingsSchemaV2<Selected = api.GetApiV1SettingsSchemaV2Response>(
  request: api.GetApiV1SettingsSchemaV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1SettingsSchemaV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/settings/schema'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1SettingsSchemaV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1SettingsSchemaV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/settings/schema',
      operationId: 'getApiV1SettingsSchemaV2',
    },
  });
}

export function useGetApiV1SetupByToken<Selected = api.GetApiV1SetupByTokenResponse>(
  request: api.GetApiV1SetupByTokenRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1SetupByTokenResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/setup/{token}'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1SetupByToken', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1SetupByToken(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/setup/{token}', operationId: 'getApiV1SetupByToken' },
  });
}

export function useGetApiV1SetupByTokenV2<Selected = api.GetApiV1SetupByTokenV2Response>(
  request: api.GetApiV1SetupByTokenV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1SetupByTokenV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/setup/{token}'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1SetupByTokenV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1SetupByTokenV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/setup/{token}', operationId: 'getApiV1SetupByTokenV2' },
  });
}

export function useGetApiV1SignalsCentralBanks<Selected = api.GetApiV1SignalsCentralBanksResponse>(
  request: api.GetApiV1SignalsCentralBanksRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1SignalsCentralBanksResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/signals/central-banks'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1SignalsCentralBanks',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1SignalsCentralBanks(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/signals/central-banks',
      operationId: 'getApiV1SignalsCentralBanks',
    },
  });
}

export function useGetApiV1SignalsCentralBanksV2<
  Selected = api.GetApiV1SignalsCentralBanksV2Response,
>(
  request: api.GetApiV1SignalsCentralBanksV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1SignalsCentralBanksV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/signals/central-banks'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1SignalsCentralBanksV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1SignalsCentralBanksV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/signals/central-banks',
      operationId: 'getApiV1SignalsCentralBanksV2',
    },
  });
}

export function useGetApiV1SignalsCommodities<Selected = api.GetApiV1SignalsCommoditiesResponse>(
  request: api.GetApiV1SignalsCommoditiesRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1SignalsCommoditiesResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/signals/commodities'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1SignalsCommodities',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1SignalsCommodities(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/signals/commodities',
      operationId: 'getApiV1SignalsCommodities',
    },
  });
}

export function useGetApiV1SignalsCommoditiesV2<
  Selected = api.GetApiV1SignalsCommoditiesV2Response,
>(
  request: api.GetApiV1SignalsCommoditiesV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1SignalsCommoditiesV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/signals/commodities'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1SignalsCommoditiesV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1SignalsCommoditiesV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/signals/commodities',
      operationId: 'getApiV1SignalsCommoditiesV2',
    },
  });
}

export function useGetApiV1SignalsEuribor<Selected = api.GetApiV1SignalsEuriborResponse>(
  request: api.GetApiV1SignalsEuriborRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1SignalsEuriborResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/signals/euribor'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1SignalsEuribor',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1SignalsEuribor(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/signals/euribor', operationId: 'getApiV1SignalsEuribor' },
  });
}

export function useGetApiV1SignalsEuriborV2<Selected = api.GetApiV1SignalsEuriborV2Response>(
  request: api.GetApiV1SignalsEuriborV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1SignalsEuriborV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/signals/euribor'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1SignalsEuriborV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1SignalsEuriborV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/signals/euribor',
      operationId: 'getApiV1SignalsEuriborV2',
    },
  });
}

export function useGetApiV1SignalsMacro<Selected = api.GetApiV1SignalsMacroResponse>(
  request: api.GetApiV1SignalsMacroRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1SignalsMacroResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/signals/macro'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1SignalsMacro', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1SignalsMacro(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/signals/macro', operationId: 'getApiV1SignalsMacro' },
  });
}

export function useGetApiV1SignalsMacroV2<Selected = api.GetApiV1SignalsMacroV2Response>(
  request: api.GetApiV1SignalsMacroV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1SignalsMacroV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/signals/macro'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1SignalsMacroV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1SignalsMacroV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/signals/macro', operationId: 'getApiV1SignalsMacroV2' },
  });
}

export { useStream as useGetApiV1Stream } from './react-stream.js';

export function useGetApiV1Time<Selected = api.GetApiV1TimeResponse>(
  request: api.GetApiV1TimeRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1TimeResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/time'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1Time', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1Time(client, { ...request, signal: requestSignal(signal, request.signal) }),
    meta: { hommik: true, path: '/api/v1/time', operationId: 'getApiV1Time' },
  });
}

export function useGetApiV1TimeV2<Selected = api.GetApiV1TimeV2Response>(
  request: api.GetApiV1TimeV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1TimeV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/time'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1TimeV2', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1TimeV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/time', operationId: 'getApiV1TimeV2' },
  });
}

export function useGetApiV1TimelineSummary<Selected = api.GetApiV1TimelineSummaryResponse>(
  request: api.GetApiV1TimelineSummaryRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1TimelineSummaryResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/timeline/summary'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1TimelineSummary',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1TimelineSummary(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/timeline/summary',
      operationId: 'getApiV1TimelineSummary',
    },
  });
}

export function useGetApiV1TimelineSummaryV2<Selected = api.GetApiV1TimelineSummaryV2Response>(
  request: api.GetApiV1TimelineSummaryV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1TimelineSummaryV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/timeline/summary'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1TimelineSummaryV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1TimelineSummaryV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/timeline/summary',
      operationId: 'getApiV1TimelineSummaryV2',
    },
  });
}

export function useGetApiV1TransportAirport<Selected = api.GetApiV1TransportAirportResponse>(
  request: api.GetApiV1TransportAirportRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1TransportAirportResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/transport/airport'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1TransportAirport',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1TransportAirport(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/transport/airport',
      operationId: 'getApiV1TransportAirport',
    },
  });
}

export function useGetApiV1TransportAirportV2<Selected = api.GetApiV1TransportAirportV2Response>(
  request: api.GetApiV1TransportAirportV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1TransportAirportV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/transport/airport'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1TransportAirportV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1TransportAirportV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/transport/airport',
      operationId: 'getApiV1TransportAirportV2',
    },
  });
}

export function useGetApiV1TransportDepartures<Selected = api.GetApiV1TransportDeparturesResponse>(
  request: api.GetApiV1TransportDeparturesRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1TransportDeparturesResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/transport/departures'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1TransportDepartures',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1TransportDepartures(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/transport/departures',
      operationId: 'getApiV1TransportDepartures',
    },
  });
}

export function useGetApiV1TransportDeparturesV2<
  Selected = api.GetApiV1TransportDeparturesV2Response,
>(
  request: api.GetApiV1TransportDeparturesV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1TransportDeparturesV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/transport/departures'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1TransportDeparturesV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1TransportDeparturesV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/transport/departures',
      operationId: 'getApiV1TransportDeparturesV2',
    },
  });
}

export function useGetApiV1TransportLinesByIdShape<
  Selected = api.GetApiV1TransportLinesByIdShapeResponse,
>(
  request: api.GetApiV1TransportLinesByIdShapeRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1TransportLinesByIdShapeResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/transport/lines/{id}/shape'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1TransportLinesByIdShape',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1TransportLinesByIdShape(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/transport/lines/{id}/shape',
      operationId: 'getApiV1TransportLinesByIdShape',
    },
  });
}

export function useGetApiV1TransportLinesByIdShapeV2<
  Selected = api.GetApiV1TransportLinesByIdShapeV2Response,
>(
  request: api.GetApiV1TransportLinesByIdShapeV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1TransportLinesByIdShapeV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/transport/lines/{id}/shape'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1TransportLinesByIdShapeV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1TransportLinesByIdShapeV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/transport/lines/{id}/shape',
      operationId: 'getApiV1TransportLinesByIdShapeV2',
    },
  });
}

export function useGetApiV1TransportStatus<Selected = api.GetApiV1TransportStatusResponse>(
  request: api.GetApiV1TransportStatusRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1TransportStatusResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/transport/status'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1TransportStatus',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1TransportStatus(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/transport/status',
      operationId: 'getApiV1TransportStatus',
    },
  });
}

export function useGetApiV1TransportStatusV2<Selected = api.GetApiV1TransportStatusV2Response>(
  request: api.GetApiV1TransportStatusV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1TransportStatusV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/transport/status'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1TransportStatusV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1TransportStatusV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/transport/status',
      operationId: 'getApiV1TransportStatusV2',
    },
  });
}

export function useGetApiV1TransportStops<Selected = api.GetApiV1TransportStopsResponse>(
  request: api.GetApiV1TransportStopsRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1TransportStopsResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/transport/stops'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1TransportStops',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1TransportStops(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/transport/stops', operationId: 'getApiV1TransportStops' },
  });
}

export function useGetApiV1TransportStopsV2<Selected = api.GetApiV1TransportStopsV2Response>(
  request: api.GetApiV1TransportStopsV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1TransportStopsV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/transport/stops'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1TransportStopsV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1TransportStopsV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/transport/stops',
      operationId: 'getApiV1TransportStopsV2',
    },
  });
}

export function useGetApiV1TransportStopsById<Selected = api.GetApiV1TransportStopsByIdResponse>(
  request: api.GetApiV1TransportStopsByIdRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1TransportStopsByIdResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/transport/stops/{id}'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1TransportStopsById',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1TransportStopsById(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/transport/stops/{id}',
      operationId: 'getApiV1TransportStopsById',
    },
  });
}

export function useGetApiV1TransportStopsByIdV2<
  Selected = api.GetApiV1TransportStopsByIdV2Response,
>(
  request: api.GetApiV1TransportStopsByIdV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1TransportStopsByIdV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/transport/stops/{id}'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1TransportStopsByIdV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1TransportStopsByIdV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/transport/stops/{id}',
      operationId: 'getApiV1TransportStopsByIdV2',
    },
  });
}

export function useGetApiV1TransportStopsNearby<
  Selected = api.GetApiV1TransportStopsNearbyResponse,
>(
  request: api.GetApiV1TransportStopsNearbyRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1TransportStopsNearbyResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/transport/stops/nearby'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1TransportStopsNearby',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1TransportStopsNearby(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/transport/stops/nearby',
      operationId: 'getApiV1TransportStopsNearby',
    },
  });
}

export function useGetApiV1TransportStopsNearbyV2<
  Selected = api.GetApiV1TransportStopsNearbyV2Response,
>(
  request: api.GetApiV1TransportStopsNearbyV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1TransportStopsNearbyV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/transport/stops/nearby'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1TransportStopsNearbyV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1TransportStopsNearbyV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/transport/stops/nearby',
      operationId: 'getApiV1TransportStopsNearbyV2',
    },
  });
}

export function useGetApiV1TransportStopsViewport<
  Selected = api.GetApiV1TransportStopsViewportResponse,
>(
  request: api.GetApiV1TransportStopsViewportRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1TransportStopsViewportResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/transport/stops/viewport'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1TransportStopsViewport',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1TransportStopsViewport(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/transport/stops/viewport',
      operationId: 'getApiV1TransportStopsViewport',
    },
  });
}

export function useGetApiV1TransportStopsViewportV2<
  Selected = api.GetApiV1TransportStopsViewportV2Response,
>(
  request: api.GetApiV1TransportStopsViewportV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1TransportStopsViewportV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/transport/stops/viewport'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1TransportStopsViewportV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1TransportStopsViewportV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/transport/stops/viewport',
      operationId: 'getApiV1TransportStopsViewportV2',
    },
  });
}

export function useGetApiV1TransportVehicles<Selected = api.GetApiV1TransportVehiclesResponse>(
  request: api.GetApiV1TransportVehiclesRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1TransportVehiclesResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/transport/vehicles'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1TransportVehicles',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1TransportVehicles(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/transport/vehicles',
      operationId: 'getApiV1TransportVehicles',
    },
  });
}

export function useGetApiV1TransportVehiclesV2<Selected = api.GetApiV1TransportVehiclesV2Response>(
  request: api.GetApiV1TransportVehiclesV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1TransportVehiclesV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/transport/vehicles'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1TransportVehiclesV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1TransportVehiclesV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/transport/vehicles',
      operationId: 'getApiV1TransportVehiclesV2',
    },
  });
}

export function useGetApiV1Weather<Selected = api.GetApiV1WeatherResponse>(
  request: api.GetApiV1WeatherRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1WeatherResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/weather'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1Weather', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1Weather(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/weather', operationId: 'getApiV1Weather' },
  });
}

export function useGetApiV1WeatherV2<Selected = api.GetApiV1WeatherV2Response>(
  request: api.GetApiV1WeatherV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1WeatherV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/weather'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1WeatherV2', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1WeatherV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/weather', operationId: 'getApiV1WeatherV2' },
  });
}

export function useGetApiV1WeatherCompare<Selected = api.GetApiV1WeatherCompareResponse>(
  request: api.GetApiV1WeatherCompareRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1WeatherCompareResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/weather/compare'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1WeatherCompare',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1WeatherCompare(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/weather/compare', operationId: 'getApiV1WeatherCompare' },
  });
}

export function useGetApiV1WeatherCompareV2<Selected = api.GetApiV1WeatherCompareV2Response>(
  request: api.GetApiV1WeatherCompareV2Request | typeof skipToken,
  options?: Omit<
    UseQueryOptions<api.GetApiV1WeatherCompareV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/weather/compare'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1WeatherCompareV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1WeatherCompareV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/weather/compare',
      operationId: 'getApiV1WeatherCompareV2',
    },
  });
}

export function useGetApiV1WeatherNature<Selected = api.GetApiV1WeatherNatureResponse>(
  request: api.GetApiV1WeatherNatureRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1WeatherNatureResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/weather/nature'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1WeatherNature',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1WeatherNature(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/weather/nature', operationId: 'getApiV1WeatherNature' },
  });
}

export function useGetApiV1WeatherNatureV2<Selected = api.GetApiV1WeatherNatureV2Response>(
  request: api.GetApiV1WeatherNatureV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1WeatherNatureV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/weather/nature'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1WeatherNatureV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1WeatherNatureV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/weather/nature', operationId: 'getApiV1WeatherNatureV2' },
  });
}

export function useGetApiV1WeatherNowcast<Selected = api.GetApiV1WeatherNowcastResponse>(
  request: api.GetApiV1WeatherNowcastRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1WeatherNowcastResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/weather/nowcast'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1WeatherNowcast',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1WeatherNowcast(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/weather/nowcast', operationId: 'getApiV1WeatherNowcast' },
  });
}

export function useGetApiV1WeatherNowcastV2<Selected = api.GetApiV1WeatherNowcastV2Response>(
  request: api.GetApiV1WeatherNowcastV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1WeatherNowcastV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/weather/nowcast'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1WeatherNowcastV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1WeatherNowcastV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/weather/nowcast',
      operationId: 'getApiV1WeatherNowcastV2',
    },
  });
}

export function useGetApiV1WeatherRadar<Selected = api.GetApiV1WeatherRadarResponse>(
  request: api.GetApiV1WeatherRadarRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1WeatherRadarResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/weather/radar'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getApiV1WeatherRadar', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1WeatherRadar(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/weather/radar', operationId: 'getApiV1WeatherRadar' },
  });
}

export function useGetApiV1WeatherRadarV2<Selected = api.GetApiV1WeatherRadarV2Response>(
  request: api.GetApiV1WeatherRadarV2Request | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetApiV1WeatherRadarV2Response, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/weather/radar'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1WeatherRadarV2',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1WeatherRadarV2(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/api/v1/weather/radar', operationId: 'getApiV1WeatherRadarV2' },
  });
}

export function useGetApiV1WeatherRadarTilesByTimeByZByXByYPng<
  Selected = api.GetApiV1WeatherRadarTilesByTimeByZByXByYPngResponse,
>(
  request: api.GetApiV1WeatherRadarTilesByTimeByZByXByYPngRequest | typeof skipToken,
  options?: Omit<
    UseQueryOptions<
      api.GetApiV1WeatherRadarTilesByTimeByZByXByYPngResponse,
      HommikApiError,
      Selected
    >,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/api/v1/weather/radar/tiles/{time}/{z}/{x}/{y}.png'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey(
      'getApiV1WeatherRadarTilesByTimeByZByXByYPng',
      request === skipToken ? 'disabled' : request,
    ),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getApiV1WeatherRadarTilesByTimeByZByXByYPng(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: {
      hommik: true,
      path: '/api/v1/weather/radar/tiles/{time}/{z}/{x}/{y}.png',
      operationId: 'getApiV1WeatherRadarTilesByTimeByZByXByYPng',
    },
  });
}

export function useGetHealth<Selected = api.GetHealthResponse>(
  request: api.GetHealthRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetHealthResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/health'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getHealth', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getHealth(client, { ...request, signal: requestSignal(signal, request.signal) }),
    meta: { hommik: true, path: '/health', operationId: 'getHealth' },
  });
}

export function useGetHealthReady<Selected = api.GetHealthReadyResponse>(
  request: api.GetHealthReadyRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetHealthReadyResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/health/ready'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getHealthReady', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getHealthReady(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/health/ready', operationId: 'getHealthReady' },
  });
}

export function useGetHealthStartup<Selected = api.GetHealthStartupResponse>(
  request: api.GetHealthStartupRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetHealthStartupResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/health/startup'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getHealthStartup', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getHealthStartup(client, {
              ...request,
              signal: requestSignal(signal, request.signal),
            }),
    meta: { hommik: true, path: '/health/startup', operationId: 'getHealthStartup' },
  });
}

export function useGetLive<Selected = api.GetLiveResponse>(
  request: api.GetLiveRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetLiveResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/live'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getLive', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getLive(client, { ...request, signal: requestSignal(signal, request.signal) }),
    meta: { hommik: true, path: '/live', operationId: 'getLive' },
  });
}

export function useGetMetrics<Selected = api.GetMetricsResponse>(
  request: api.GetMetricsRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetMetricsResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/metrics'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getMetrics', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getMetrics(client, { ...request, signal: requestSignal(signal, request.signal) }),
    meta: { hommik: true, path: '/metrics', operationId: 'getMetrics' },
  });
}

export function useGetReady<Selected = api.GetReadyResponse>(
  request: api.GetReadyRequest | typeof skipToken = {},
  options?: Omit<
    UseQueryOptions<api.GetReadyResponse, HommikApiError, Selected>,
    'queryFn' | 'queryKey'
  >,
) {
  const client = useHommikClient();
  return useQuery({
    ...queryPolicy('/ready'),
    retry: queryRetry,
    retryDelay: queryRetryDelay,
    refetchIntervalInBackground: false,
    ...options,
    queryKey: client.queryKey('getReady', request === skipToken ? 'disabled' : request),
    queryFn:
      request === skipToken
        ? skipToken
        : ({ signal }) =>
            api.getReady(client, { ...request, signal: requestSignal(signal, request.signal) }),
    meta: { hommik: true, path: '/ready', operationId: 'getReady' },
  });
}

export function usePatchApiV1AdminDeviceReleasesById(
  options?: Omit<
    UseMutationOptions<
      api.PatchApiV1AdminDeviceReleasesByIdResponse,
      HommikApiError,
      api.PatchApiV1AdminDeviceReleasesByIdRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'patchApiV1AdminDeviceReleasesById'],
    mutationFn: (request) => api.patchApiV1AdminDeviceReleasesById(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePatchApiV1AdminDeviceReleasesByIdV2(
  options?: Omit<
    UseMutationOptions<
      api.PatchApiV1AdminDeviceReleasesByIdV2Response,
      HommikApiError,
      api.PatchApiV1AdminDeviceReleasesByIdV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'patchApiV1AdminDeviceReleasesByIdV2'],
    mutationFn: (request) => api.patchApiV1AdminDeviceReleasesByIdV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePatchApiV1AdminExperimentsById(
  options?: Omit<
    UseMutationOptions<
      api.PatchApiV1AdminExperimentsByIdResponse,
      HommikApiError,
      api.PatchApiV1AdminExperimentsByIdRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'patchApiV1AdminExperimentsById'],
    mutationFn: (request) => api.patchApiV1AdminExperimentsById(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePatchApiV1AdminExperimentsByIdV2(
  options?: Omit<
    UseMutationOptions<
      api.PatchApiV1AdminExperimentsByIdV2Response,
      HommikApiError,
      api.PatchApiV1AdminExperimentsByIdV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'patchApiV1AdminExperimentsByIdV2'],
    mutationFn: (request) => api.patchApiV1AdminExperimentsByIdV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePatchApiV1AdminFeedbackById(
  options?: Omit<
    UseMutationOptions<
      api.PatchApiV1AdminFeedbackByIdResponse,
      HommikApiError,
      api.PatchApiV1AdminFeedbackByIdRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'patchApiV1AdminFeedbackById'],
    mutationFn: (request) => api.patchApiV1AdminFeedbackById(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePatchApiV1AdminFeedbackByIdV2(
  options?: Omit<
    UseMutationOptions<
      api.PatchApiV1AdminFeedbackByIdV2Response,
      HommikApiError,
      api.PatchApiV1AdminFeedbackByIdV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'patchApiV1AdminFeedbackByIdV2'],
    mutationFn: (request) => api.patchApiV1AdminFeedbackByIdV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePatchApiV1AdminUsersById(
  options?: Omit<
    UseMutationOptions<
      api.PatchApiV1AdminUsersByIdResponse,
      HommikApiError,
      api.PatchApiV1AdminUsersByIdRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'patchApiV1AdminUsersById'],
    mutationFn: (request) => api.patchApiV1AdminUsersById(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePatchApiV1AdminUsersByIdV2(
  options?: Omit<
    UseMutationOptions<
      api.PatchApiV1AdminUsersByIdV2Response,
      HommikApiError,
      api.PatchApiV1AdminUsersByIdV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'patchApiV1AdminUsersByIdV2'],
    mutationFn: (request) => api.patchApiV1AdminUsersByIdV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePatchApiV1HouseholdsById(
  options?: Omit<
    UseMutationOptions<
      api.PatchApiV1HouseholdsByIdResponse,
      HommikApiError,
      api.PatchApiV1HouseholdsByIdRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'patchApiV1HouseholdsById'],
    mutationFn: (request) => api.patchApiV1HouseholdsById(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePatchApiV1HouseholdsByIdV2(
  options?: Omit<
    UseMutationOptions<
      api.PatchApiV1HouseholdsByIdV2Response,
      HommikApiError,
      api.PatchApiV1HouseholdsByIdV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'patchApiV1HouseholdsByIdV2'],
    mutationFn: (request) => api.patchApiV1HouseholdsByIdV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePatchApiV1HouseholdsByIdListsByListId(
  options?: Omit<
    UseMutationOptions<
      api.PatchApiV1HouseholdsByIdListsByListIdResponse,
      HommikApiError,
      api.PatchApiV1HouseholdsByIdListsByListIdRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'patchApiV1HouseholdsByIdListsByListId'],
    mutationFn: (request) => api.patchApiV1HouseholdsByIdListsByListId(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePatchApiV1HouseholdsByIdListsByListIdV2(
  options?: Omit<
    UseMutationOptions<
      api.PatchApiV1HouseholdsByIdListsByListIdV2Response,
      HommikApiError,
      api.PatchApiV1HouseholdsByIdListsByListIdV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'patchApiV1HouseholdsByIdListsByListIdV2'],
    mutationFn: (request) => api.patchApiV1HouseholdsByIdListsByListIdV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePatchApiV1HouseholdsByIdListsByListIdItemsByItemId(
  options?: Omit<
    UseMutationOptions<
      api.PatchApiV1HouseholdsByIdListsByListIdItemsByItemIdResponse,
      HommikApiError,
      api.PatchApiV1HouseholdsByIdListsByListIdItemsByItemIdRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [
      client.id,
      client.getSnapshot(),
      'patchApiV1HouseholdsByIdListsByListIdItemsByItemId',
    ],
    mutationFn: (request) =>
      api.patchApiV1HouseholdsByIdListsByListIdItemsByItemId(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePatchApiV1HouseholdsByIdListsByListIdItemsByItemIdV2(
  options?: Omit<
    UseMutationOptions<
      api.PatchApiV1HouseholdsByIdListsByListIdItemsByItemIdV2Response,
      HommikApiError,
      api.PatchApiV1HouseholdsByIdListsByListIdItemsByItemIdV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [
      client.id,
      client.getSnapshot(),
      'patchApiV1HouseholdsByIdListsByListIdItemsByItemIdV2',
    ],
    mutationFn: (request) =>
      api.patchApiV1HouseholdsByIdListsByListIdItemsByItemIdV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePatchApiV1HouseholdsByIdNotesByNoteId(
  options?: Omit<
    UseMutationOptions<
      api.PatchApiV1HouseholdsByIdNotesByNoteIdResponse,
      HommikApiError,
      api.PatchApiV1HouseholdsByIdNotesByNoteIdRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'patchApiV1HouseholdsByIdNotesByNoteId'],
    mutationFn: (request) => api.patchApiV1HouseholdsByIdNotesByNoteId(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePatchApiV1HouseholdsByIdNotesByNoteIdV2(
  options?: Omit<
    UseMutationOptions<
      api.PatchApiV1HouseholdsByIdNotesByNoteIdV2Response,
      HommikApiError,
      api.PatchApiV1HouseholdsByIdNotesByNoteIdV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'patchApiV1HouseholdsByIdNotesByNoteIdV2'],
    mutationFn: (request) => api.patchApiV1HouseholdsByIdNotesByNoteIdV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePatchApiV1HouseholdsByIdRemindersByReminderId(
  options?: Omit<
    UseMutationOptions<
      api.PatchApiV1HouseholdsByIdRemindersByReminderIdResponse,
      HommikApiError,
      api.PatchApiV1HouseholdsByIdRemindersByReminderIdRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'patchApiV1HouseholdsByIdRemindersByReminderId'],
    mutationFn: (request) => api.patchApiV1HouseholdsByIdRemindersByReminderId(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePatchApiV1HouseholdsByIdRemindersByReminderIdV2(
  options?: Omit<
    UseMutationOptions<
      api.PatchApiV1HouseholdsByIdRemindersByReminderIdV2Response,
      HommikApiError,
      api.PatchApiV1HouseholdsByIdRemindersByReminderIdV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [
      client.id,
      client.getSnapshot(),
      'patchApiV1HouseholdsByIdRemindersByReminderIdV2',
    ],
    mutationFn: (request) => api.patchApiV1HouseholdsByIdRemindersByReminderIdV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePatchApiV1MeAutomationsById(
  options?: Omit<
    UseMutationOptions<
      api.PatchApiV1MeAutomationsByIdResponse,
      HommikApiError,
      api.PatchApiV1MeAutomationsByIdRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'patchApiV1MeAutomationsById'],
    mutationFn: (request) => api.patchApiV1MeAutomationsById(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePatchApiV1MeAutomationsByIdV2(
  options?: Omit<
    UseMutationOptions<
      api.PatchApiV1MeAutomationsByIdV2Response,
      HommikApiError,
      api.PatchApiV1MeAutomationsByIdV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'patchApiV1MeAutomationsByIdV2'],
    mutationFn: (request) => api.patchApiV1MeAutomationsByIdV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePatchApiV1MeAutomationsByIdMoney(
  options?: Omit<
    UseMutationOptions<
      api.PatchApiV1MeAutomationsByIdMoneyResponse,
      HommikApiError,
      api.PatchApiV1MeAutomationsByIdMoneyRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'patchApiV1MeAutomationsByIdMoney'],
    mutationFn: (request) => api.patchApiV1MeAutomationsByIdMoney(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePatchApiV1MeCalendarsById(
  options?: Omit<
    UseMutationOptions<
      api.PatchApiV1MeCalendarsByIdResponse,
      HommikApiError,
      api.PatchApiV1MeCalendarsByIdRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'patchApiV1MeCalendarsById'],
    mutationFn: (request) => api.patchApiV1MeCalendarsById(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePatchApiV1MeCalendarsByIdV2(
  options?: Omit<
    UseMutationOptions<
      api.PatchApiV1MeCalendarsByIdV2Response,
      HommikApiError,
      api.PatchApiV1MeCalendarsByIdV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'patchApiV1MeCalendarsByIdV2'],
    mutationFn: (request) => api.patchApiV1MeCalendarsByIdV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePatchApiV1MeCalendarsConnectionsById(
  options?: Omit<
    UseMutationOptions<
      api.PatchApiV1MeCalendarsConnectionsByIdResponse,
      HommikApiError,
      api.PatchApiV1MeCalendarsConnectionsByIdRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'patchApiV1MeCalendarsConnectionsById'],
    mutationFn: (request) => api.patchApiV1MeCalendarsConnectionsById(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePatchApiV1MeCalendarsConnectionsByIdV2(
  options?: Omit<
    UseMutationOptions<
      api.PatchApiV1MeCalendarsConnectionsByIdV2Response,
      HommikApiError,
      api.PatchApiV1MeCalendarsConnectionsByIdV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'patchApiV1MeCalendarsConnectionsByIdV2'],
    mutationFn: (request) => api.patchApiV1MeCalendarsConnectionsByIdV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePatchApiV1MeDevicesById(
  options?: Omit<
    UseMutationOptions<
      api.PatchApiV1MeDevicesByIdResponse,
      HommikApiError,
      api.PatchApiV1MeDevicesByIdRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'patchApiV1MeDevicesById'],
    mutationFn: (request) => api.patchApiV1MeDevicesById(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePatchApiV1MeDevicesByIdV2(
  options?: Omit<
    UseMutationOptions<
      api.PatchApiV1MeDevicesByIdV2Response,
      HommikApiError,
      api.PatchApiV1MeDevicesByIdV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'patchApiV1MeDevicesByIdV2'],
    mutationFn: (request) => api.patchApiV1MeDevicesByIdV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePatchApiV1MeImagesById(
  options?: Omit<
    UseMutationOptions<
      api.PatchApiV1MeImagesByIdResponse,
      HommikApiError,
      api.PatchApiV1MeImagesByIdRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'patchApiV1MeImagesById'],
    mutationFn: (request) => api.patchApiV1MeImagesById(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePatchApiV1MeImagesByIdV2(
  options?: Omit<
    UseMutationOptions<
      api.PatchApiV1MeImagesByIdV2Response,
      HommikApiError,
      api.PatchApiV1MeImagesByIdV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'patchApiV1MeImagesByIdV2'],
    mutationFn: (request) => api.patchApiV1MeImagesByIdV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePatchApiV1MeNotificationsById(
  options?: Omit<
    UseMutationOptions<
      api.PatchApiV1MeNotificationsByIdResponse,
      HommikApiError,
      api.PatchApiV1MeNotificationsByIdRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'patchApiV1MeNotificationsById'],
    mutationFn: (request) => api.patchApiV1MeNotificationsById(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePatchApiV1MeNotificationsByIdV2(
  options?: Omit<
    UseMutationOptions<
      api.PatchApiV1MeNotificationsByIdV2Response,
      HommikApiError,
      api.PatchApiV1MeNotificationsByIdV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'patchApiV1MeNotificationsByIdV2'],
    mutationFn: (request) => api.patchApiV1MeNotificationsByIdV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePatchApiV1RemoteByDeviceIdProfile(
  options?: Omit<
    UseMutationOptions<
      api.PatchApiV1RemoteByDeviceIdProfileResponse,
      HommikApiError,
      api.PatchApiV1RemoteByDeviceIdProfileRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'patchApiV1RemoteByDeviceIdProfile'],
    mutationFn: (request) => api.patchApiV1RemoteByDeviceIdProfile(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePatchApiV1RemoteByDeviceIdProfileV2(
  options?: Omit<
    UseMutationOptions<
      api.PatchApiV1RemoteByDeviceIdProfileV2Response,
      HommikApiError,
      api.PatchApiV1RemoteByDeviceIdProfileV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'patchApiV1RemoteByDeviceIdProfileV2'],
    mutationFn: (request) => api.patchApiV1RemoteByDeviceIdProfileV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1AdminBroadcasts(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1AdminBroadcastsResponse,
      HommikApiError,
      api.PostApiV1AdminBroadcastsRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1AdminBroadcasts'],
    mutationFn: (request) => api.postApiV1AdminBroadcasts(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1AdminBroadcastsV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1AdminBroadcastsV2Response,
      HommikApiError,
      api.PostApiV1AdminBroadcastsV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1AdminBroadcastsV2'],
    mutationFn: (request) => api.postApiV1AdminBroadcastsV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1AdminClassifiersRetrain(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1AdminClassifiersRetrainResponse,
      HommikApiError,
      api.PostApiV1AdminClassifiersRetrainRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1AdminClassifiersRetrain'],
    mutationFn: (request) => api.postApiV1AdminClassifiersRetrain(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1AdminClassifiersRetrainV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1AdminClassifiersRetrainV2Response,
      HommikApiError,
      api.PostApiV1AdminClassifiersRetrainV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1AdminClassifiersRetrainV2'],
    mutationFn: (request) => api.postApiV1AdminClassifiersRetrainV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1AdminDataQualityAlertsByIdAck(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1AdminDataQualityAlertsByIdAckResponse,
      HommikApiError,
      api.PostApiV1AdminDataQualityAlertsByIdAckRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1AdminDataQualityAlertsByIdAck'],
    mutationFn: (request) => api.postApiV1AdminDataQualityAlertsByIdAck(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1AdminDataQualityAlertsByIdAckV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1AdminDataQualityAlertsByIdAckV2Response,
      HommikApiError,
      api.PostApiV1AdminDataQualityAlertsByIdAckV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1AdminDataQualityAlertsByIdAckV2'],
    mutationFn: (request) => api.postApiV1AdminDataQualityAlertsByIdAckV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1AdminDeviceReleases(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1AdminDeviceReleasesResponse,
      HommikApiError,
      api.PostApiV1AdminDeviceReleasesRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1AdminDeviceReleases'],
    mutationFn: (request) => api.postApiV1AdminDeviceReleases(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1AdminDeviceReleasesV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1AdminDeviceReleasesV2Response,
      HommikApiError,
      api.PostApiV1AdminDeviceReleasesV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1AdminDeviceReleasesV2'],
    mutationFn: (request) => api.postApiV1AdminDeviceReleasesV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1AdminDevicesByIdLogRequests(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1AdminDevicesByIdLogRequestsResponse,
      HommikApiError,
      api.PostApiV1AdminDevicesByIdLogRequestsRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1AdminDevicesByIdLogRequests'],
    mutationFn: (request) => api.postApiV1AdminDevicesByIdLogRequests(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1AdminDevicesByIdLogRequestsV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1AdminDevicesByIdLogRequestsV2Response,
      HommikApiError,
      api.PostApiV1AdminDevicesByIdLogRequestsV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1AdminDevicesByIdLogRequestsV2'],
    mutationFn: (request) => api.postApiV1AdminDevicesByIdLogRequestsV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1AdminExperiments(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1AdminExperimentsResponse,
      HommikApiError,
      api.PostApiV1AdminExperimentsRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1AdminExperiments'],
    mutationFn: (request) => api.postApiV1AdminExperiments(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1AdminExperimentsV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1AdminExperimentsV2Response,
      HommikApiError,
      api.PostApiV1AdminExperimentsV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1AdminExperimentsV2'],
    mutationFn: (request) => api.postApiV1AdminExperimentsV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1AdminFeatureFlags(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1AdminFeatureFlagsResponse,
      HommikApiError,
      api.PostApiV1AdminFeatureFlagsRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1AdminFeatureFlags'],
    mutationFn: (request) => api.postApiV1AdminFeatureFlags(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1AdminFeatureFlagsV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1AdminFeatureFlagsV2Response,
      HommikApiError,
      api.PostApiV1AdminFeatureFlagsV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1AdminFeatureFlagsV2'],
    mutationFn: (request) => api.postApiV1AdminFeatureFlagsV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1AdminJobsByNameRuns(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1AdminJobsByNameRunsResponse,
      HommikApiError,
      api.PostApiV1AdminJobsByNameRunsRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1AdminJobsByNameRuns'],
    mutationFn: (request) => api.postApiV1AdminJobsByNameRuns(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1AdminJobsByNameRunsV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1AdminJobsByNameRunsV2Response,
      HommikApiError,
      api.PostApiV1AdminJobsByNameRunsV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1AdminJobsByNameRunsV2'],
    mutationFn: (request) => api.postApiV1AdminJobsByNameRunsV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1AdminReleases(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1AdminReleasesResponse,
      HommikApiError,
      api.PostApiV1AdminReleasesRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1AdminReleases'],
    mutationFn: (request) => api.postApiV1AdminReleases(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1AdminReleasesV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1AdminReleasesV2Response,
      HommikApiError,
      api.PostApiV1AdminReleasesV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1AdminReleasesV2'],
    mutationFn: (request) => api.postApiV1AdminReleasesV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1AdminTariffsComponents(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1AdminTariffsComponentsResponse,
      HommikApiError,
      api.PostApiV1AdminTariffsComponentsRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1AdminTariffsComponents'],
    mutationFn: (request) => api.postApiV1AdminTariffsComponents(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1AdminTariffsComponentsV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1AdminTariffsComponentsV2Response,
      HommikApiError,
      api.PostApiV1AdminTariffsComponentsV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1AdminTariffsComponentsV2'],
    mutationFn: (request) => api.postApiV1AdminTariffsComponentsV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1AdminTariffsComponentsMoney(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1AdminTariffsComponentsMoneyResponse,
      HommikApiError,
      api.PostApiV1AdminTariffsComponentsMoneyRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1AdminTariffsComponentsMoney'],
    mutationFn: (request) => api.postApiV1AdminTariffsComponentsMoney(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1AdminTariffsNetwork(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1AdminTariffsNetworkResponse,
      HommikApiError,
      api.PostApiV1AdminTariffsNetworkRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1AdminTariffsNetwork'],
    mutationFn: (request) => api.postApiV1AdminTariffsNetwork(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1AdminTariffsNetworkV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1AdminTariffsNetworkV2Response,
      HommikApiError,
      api.PostApiV1AdminTariffsNetworkV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1AdminTariffsNetworkV2'],
    mutationFn: (request) => api.postApiV1AdminTariffsNetworkV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1AdminTariffsNetworkMoney(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1AdminTariffsNetworkMoneyResponse,
      HommikApiError,
      api.PostApiV1AdminTariffsNetworkMoneyRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1AdminTariffsNetworkMoney'],
    mutationFn: (request) => api.postApiV1AdminTariffsNetworkMoney(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1AnalyticsEvents(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1AnalyticsEventsResponse,
      HommikApiError,
      api.PostApiV1AnalyticsEventsRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1AnalyticsEvents'],
    mutationFn: (request) => api.postApiV1AnalyticsEvents(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1AnalyticsEventsV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1AnalyticsEventsV2Response,
      HommikApiError,
      api.PostApiV1AnalyticsEventsV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1AnalyticsEventsV2'],
    mutationFn: (request) => api.postApiV1AnalyticsEventsV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1AuthForgot(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1AuthForgotResponse,
      HommikApiError,
      api.PostApiV1AuthForgotRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1AuthForgot'],
    mutationFn: (request) => api.postApiV1AuthForgot(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1AuthForgotV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1AuthForgotV2Response,
      HommikApiError,
      api.PostApiV1AuthForgotV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1AuthForgotV2'],
    mutationFn: (request) => api.postApiV1AuthForgotV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1AuthLogin(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1AuthLoginResponse,
      HommikApiError,
      api.PostApiV1AuthLoginRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1AuthLogin'],
    mutationFn: (request) => api.postApiV1AuthLogin(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1AuthLoginV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1AuthLoginV2Response,
      HommikApiError,
      api.PostApiV1AuthLoginV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1AuthLoginV2'],
    mutationFn: (request) => api.postApiV1AuthLoginV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1AuthLogout(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1AuthLogoutResponse,
      HommikApiError,
      api.PostApiV1AuthLogoutRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1AuthLogout'],
    mutationFn: (request) => api.postApiV1AuthLogout(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1AuthRegister(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1AuthRegisterResponse,
      HommikApiError,
      api.PostApiV1AuthRegisterRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1AuthRegister'],
    mutationFn: (request) => api.postApiV1AuthRegister(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1AuthRegisterV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1AuthRegisterV2Response,
      HommikApiError,
      api.PostApiV1AuthRegisterV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1AuthRegisterV2'],
    mutationFn: (request) => api.postApiV1AuthRegisterV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1AuthResendVerification(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1AuthResendVerificationResponse,
      HommikApiError,
      api.PostApiV1AuthResendVerificationRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1AuthResendVerification'],
    mutationFn: (request) => api.postApiV1AuthResendVerification(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1AuthResendVerificationV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1AuthResendVerificationV2Response,
      HommikApiError,
      api.PostApiV1AuthResendVerificationV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1AuthResendVerificationV2'],
    mutationFn: (request) => api.postApiV1AuthResendVerificationV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1AuthReset(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1AuthResetResponse,
      HommikApiError,
      api.PostApiV1AuthResetRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1AuthReset'],
    mutationFn: (request) => api.postApiV1AuthReset(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1AuthResetV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1AuthResetV2Response,
      HommikApiError,
      api.PostApiV1AuthResetV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1AuthResetV2'],
    mutationFn: (request) => api.postApiV1AuthResetV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1AuthVerifyEmail(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1AuthVerifyEmailResponse,
      HommikApiError,
      api.PostApiV1AuthVerifyEmailRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1AuthVerifyEmail'],
    mutationFn: (request) => api.postApiV1AuthVerifyEmail(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1AuthVerifyEmailV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1AuthVerifyEmailV2Response,
      HommikApiError,
      api.PostApiV1AuthVerifyEmailV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1AuthVerifyEmailV2'],
    mutationFn: (request) => api.postApiV1AuthVerifyEmailV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1ClientErrors(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1ClientErrorsResponse,
      HommikApiError,
      api.PostApiV1ClientErrorsRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1ClientErrors'],
    mutationFn: (request) => api.postApiV1ClientErrors(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1ClientErrorsV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1ClientErrorsV2Response,
      HommikApiError,
      api.PostApiV1ClientErrorsV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1ClientErrorsV2'],
    mutationFn: (request) => api.postApiV1ClientErrorsV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1DevicesByIdActions(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1DevicesByIdActionsResponse,
      HommikApiError,
      api.PostApiV1DevicesByIdActionsRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1DevicesByIdActions'],
    mutationFn: (request) => api.postApiV1DevicesByIdActions(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1DevicesByIdActionsV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1DevicesByIdActionsV2Response,
      HommikApiError,
      api.PostApiV1DevicesByIdActionsV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1DevicesByIdActionsV2'],
    mutationFn: (request) => api.postApiV1DevicesByIdActionsV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1DevicesByIdActionsByActionIdAck(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1DevicesByIdActionsByActionIdAckResponse,
      HommikApiError,
      api.PostApiV1DevicesByIdActionsByActionIdAckRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1DevicesByIdActionsByActionIdAck'],
    mutationFn: (request) => api.postApiV1DevicesByIdActionsByActionIdAck(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1DevicesByIdActionsByActionIdAckV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1DevicesByIdActionsByActionIdAckV2Response,
      HommikApiError,
      api.PostApiV1DevicesByIdActionsByActionIdAckV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1DevicesByIdActionsByActionIdAckV2'],
    mutationFn: (request) => api.postApiV1DevicesByIdActionsByActionIdAckV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1DevicesByIdAnalyticsEvents(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1DevicesByIdAnalyticsEventsResponse,
      HommikApiError,
      api.PostApiV1DevicesByIdAnalyticsEventsRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1DevicesByIdAnalyticsEvents'],
    mutationFn: (request) => api.postApiV1DevicesByIdAnalyticsEvents(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1DevicesByIdAnalyticsEventsV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1DevicesByIdAnalyticsEventsV2Response,
      HommikApiError,
      api.PostApiV1DevicesByIdAnalyticsEventsV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1DevicesByIdAnalyticsEventsV2'],
    mutationFn: (request) => api.postApiV1DevicesByIdAnalyticsEventsV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1DevicesByIdAutomationsByRuleIdOverride(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1DevicesByIdAutomationsByRuleIdOverrideResponse,
      HommikApiError,
      api.PostApiV1DevicesByIdAutomationsByRuleIdOverrideRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [
      client.id,
      client.getSnapshot(),
      'postApiV1DevicesByIdAutomationsByRuleIdOverride',
    ],
    mutationFn: (request) => api.postApiV1DevicesByIdAutomationsByRuleIdOverride(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1DevicesByIdAutomationsByRuleIdOverrideV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1DevicesByIdAutomationsByRuleIdOverrideV2Response,
      HommikApiError,
      api.PostApiV1DevicesByIdAutomationsByRuleIdOverrideV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [
      client.id,
      client.getSnapshot(),
      'postApiV1DevicesByIdAutomationsByRuleIdOverrideV2',
    ],
    mutationFn: (request) => api.postApiV1DevicesByIdAutomationsByRuleIdOverrideV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1DevicesByIdCoverage(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1DevicesByIdCoverageResponse,
      HommikApiError,
      api.PostApiV1DevicesByIdCoverageRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1DevicesByIdCoverage'],
    mutationFn: (request) => api.postApiV1DevicesByIdCoverage(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1DevicesByIdCoverageV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1DevicesByIdCoverageV2Response,
      HommikApiError,
      api.PostApiV1DevicesByIdCoverageV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1DevicesByIdCoverageV2'],
    mutationFn: (request) => api.postApiV1DevicesByIdCoverageV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1DevicesByIdEvents(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1DevicesByIdEventsResponse,
      HommikApiError,
      api.PostApiV1DevicesByIdEventsRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1DevicesByIdEvents'],
    mutationFn: (request) => api.postApiV1DevicesByIdEvents(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1DevicesByIdEventsV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1DevicesByIdEventsV2Response,
      HommikApiError,
      api.PostApiV1DevicesByIdEventsV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1DevicesByIdEventsV2'],
    mutationFn: (request) => api.postApiV1DevicesByIdEventsV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1DevicesByIdExperimentsByExperimentIdEvents(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1DevicesByIdExperimentsByExperimentIdEventsResponse,
      HommikApiError,
      api.PostApiV1DevicesByIdExperimentsByExperimentIdEventsRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [
      client.id,
      client.getSnapshot(),
      'postApiV1DevicesByIdExperimentsByExperimentIdEvents',
    ],
    mutationFn: (request) =>
      api.postApiV1DevicesByIdExperimentsByExperimentIdEvents(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1DevicesByIdExperimentsByExperimentIdEventsV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1DevicesByIdExperimentsByExperimentIdEventsV2Response,
      HommikApiError,
      api.PostApiV1DevicesByIdExperimentsByExperimentIdEventsV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [
      client.id,
      client.getSnapshot(),
      'postApiV1DevicesByIdExperimentsByExperimentIdEventsV2',
    ],
    mutationFn: (request) =>
      api.postApiV1DevicesByIdExperimentsByExperimentIdEventsV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1DevicesByIdFeedback(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1DevicesByIdFeedbackResponse,
      HommikApiError,
      api.PostApiV1DevicesByIdFeedbackRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1DevicesByIdFeedback'],
    mutationFn: (request) => api.postApiV1DevicesByIdFeedback(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1DevicesByIdFeedbackV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1DevicesByIdFeedbackV2Response,
      HommikApiError,
      api.PostApiV1DevicesByIdFeedbackV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1DevicesByIdFeedbackV2'],
    mutationFn: (request) => api.postApiV1DevicesByIdFeedbackV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1DevicesByIdFeedbackMoney(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1DevicesByIdFeedbackMoneyResponse,
      HommikApiError,
      api.PostApiV1DevicesByIdFeedbackMoneyRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1DevicesByIdFeedbackMoney'],
    mutationFn: (request) => api.postApiV1DevicesByIdFeedbackMoney(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1DevicesByIdHeartbeat(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1DevicesByIdHeartbeatResponse,
      HommikApiError,
      api.PostApiV1DevicesByIdHeartbeatRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1DevicesByIdHeartbeat'],
    mutationFn: (request) => api.postApiV1DevicesByIdHeartbeat(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1DevicesByIdHeartbeatV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1DevicesByIdHeartbeatV2Response,
      HommikApiError,
      api.PostApiV1DevicesByIdHeartbeatV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1DevicesByIdHeartbeatV2'],
    mutationFn: (request) => api.postApiV1DevicesByIdHeartbeatV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1DevicesByIdHomeActions(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1DevicesByIdHomeActionsResponse,
      HommikApiError,
      api.PostApiV1DevicesByIdHomeActionsRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1DevicesByIdHomeActions'],
    mutationFn: (request) => api.postApiV1DevicesByIdHomeActions(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1DevicesByIdHomeActionsV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1DevicesByIdHomeActionsV2Response,
      HommikApiError,
      api.PostApiV1DevicesByIdHomeActionsV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1DevicesByIdHomeActionsV2'],
    mutationFn: (request) => api.postApiV1DevicesByIdHomeActionsV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1DevicesByIdHomeCommandsByCommandIdResult(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1DevicesByIdHomeCommandsByCommandIdResultResponse,
      HommikApiError,
      api.PostApiV1DevicesByIdHomeCommandsByCommandIdResultRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [
      client.id,
      client.getSnapshot(),
      'postApiV1DevicesByIdHomeCommandsByCommandIdResult',
    ],
    mutationFn: (request) => api.postApiV1DevicesByIdHomeCommandsByCommandIdResult(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1DevicesByIdHomeCommandsClaim(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1DevicesByIdHomeCommandsClaimResponse,
      HommikApiError,
      api.PostApiV1DevicesByIdHomeCommandsClaimRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1DevicesByIdHomeCommandsClaim'],
    mutationFn: (request) => api.postApiV1DevicesByIdHomeCommandsClaim(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1DevicesByIdHomeCommandsClaimV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1DevicesByIdHomeCommandsClaimV2Response,
      HommikApiError,
      api.PostApiV1DevicesByIdHomeCommandsClaimV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1DevicesByIdHomeCommandsClaimV2'],
    mutationFn: (request) => api.postApiV1DevicesByIdHomeCommandsClaimV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1DevicesByIdHouseholdActions(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1DevicesByIdHouseholdActionsResponse,
      HommikApiError,
      api.PostApiV1DevicesByIdHouseholdActionsRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1DevicesByIdHouseholdActions'],
    mutationFn: (request) => api.postApiV1DevicesByIdHouseholdActions(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1DevicesByIdHouseholdActionsV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1DevicesByIdHouseholdActionsV2Response,
      HommikApiError,
      api.PostApiV1DevicesByIdHouseholdActionsV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1DevicesByIdHouseholdActionsV2'],
    mutationFn: (request) => api.postApiV1DevicesByIdHouseholdActionsV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1DevicesByIdImagesByImageIdUrl(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1DevicesByIdImagesByImageIdUrlResponse,
      HommikApiError,
      api.PostApiV1DevicesByIdImagesByImageIdUrlRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1DevicesByIdImagesByImageIdUrl'],
    mutationFn: (request) => api.postApiV1DevicesByIdImagesByImageIdUrl(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1DevicesByIdImagesByImageIdUrlV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1DevicesByIdImagesByImageIdUrlV2Response,
      HommikApiError,
      api.PostApiV1DevicesByIdImagesByImageIdUrlV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1DevicesByIdImagesByImageIdUrlV2'],
    mutationFn: (request) => api.postApiV1DevicesByIdImagesByImageIdUrlV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1DevicesByIdLogRequestsByRequestIdResult(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1DevicesByIdLogRequestsByRequestIdResultResponse,
      HommikApiError,
      api.PostApiV1DevicesByIdLogRequestsByRequestIdResultRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [
      client.id,
      client.getSnapshot(),
      'postApiV1DevicesByIdLogRequestsByRequestIdResult',
    ],
    mutationFn: (request) => api.postApiV1DevicesByIdLogRequestsByRequestIdResult(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1DevicesByIdLogRequestsByRequestIdResultV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1DevicesByIdLogRequestsByRequestIdResultV2Response,
      HommikApiError,
      api.PostApiV1DevicesByIdLogRequestsByRequestIdResultV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [
      client.id,
      client.getSnapshot(),
      'postApiV1DevicesByIdLogRequestsByRequestIdResultV2',
    ],
    mutationFn: (request) =>
      api.postApiV1DevicesByIdLogRequestsByRequestIdResultV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1DevicesByIdNarration(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1DevicesByIdNarrationResponse,
      HommikApiError,
      api.PostApiV1DevicesByIdNarrationRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1DevicesByIdNarration'],
    mutationFn: (request) => api.postApiV1DevicesByIdNarration(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1DevicesByIdNarrationV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1DevicesByIdNarrationV2Response,
      HommikApiError,
      api.PostApiV1DevicesByIdNarrationV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1DevicesByIdNarrationV2'],
    mutationFn: (request) => api.postApiV1DevicesByIdNarrationV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1DevicesByIdNowShowing(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1DevicesByIdNowShowingResponse,
      HommikApiError,
      api.PostApiV1DevicesByIdNowShowingRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1DevicesByIdNowShowing'],
    mutationFn: (request) => api.postApiV1DevicesByIdNowShowing(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1DevicesByIdNowShowingV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1DevicesByIdNowShowingV2Response,
      HommikApiError,
      api.PostApiV1DevicesByIdNowShowingV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1DevicesByIdNowShowingV2'],
    mutationFn: (request) => api.postApiV1DevicesByIdNowShowingV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1DevicesByIdReleasesByReleaseIdSeen(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1DevicesByIdReleasesByReleaseIdSeenResponse,
      HommikApiError,
      api.PostApiV1DevicesByIdReleasesByReleaseIdSeenRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1DevicesByIdReleasesByReleaseIdSeen'],
    mutationFn: (request) => api.postApiV1DevicesByIdReleasesByReleaseIdSeen(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1DevicesByIdRotationByTrialIdAck(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1DevicesByIdRotationByTrialIdAckResponse,
      HommikApiError,
      api.PostApiV1DevicesByIdRotationByTrialIdAckRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1DevicesByIdRotationByTrialIdAck'],
    mutationFn: (request) => api.postApiV1DevicesByIdRotationByTrialIdAck(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1DevicesByIdRotationByTrialIdAckV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1DevicesByIdRotationByTrialIdAckV2Response,
      HommikApiError,
      api.PostApiV1DevicesByIdRotationByTrialIdAckV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1DevicesByIdRotationByTrialIdAckV2'],
    mutationFn: (request) => api.postApiV1DevicesByIdRotationByTrialIdAckV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1DevicesByIdSetupCredential(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1DevicesByIdSetupCredentialResponse,
      HommikApiError,
      api.PostApiV1DevicesByIdSetupCredentialRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1DevicesByIdSetupCredential'],
    mutationFn: (request) => api.postApiV1DevicesByIdSetupCredential(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1DevicesByIdSetupCredentialV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1DevicesByIdSetupCredentialV2Response,
      HommikApiError,
      api.PostApiV1DevicesByIdSetupCredentialV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1DevicesByIdSetupCredentialV2'],
    mutationFn: (request) => api.postApiV1DevicesByIdSetupCredentialV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1DevicesByIdSetupSession(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1DevicesByIdSetupSessionResponse,
      HommikApiError,
      api.PostApiV1DevicesByIdSetupSessionRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1DevicesByIdSetupSession'],
    mutationFn: (request) => api.postApiV1DevicesByIdSetupSession(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1DevicesByIdSetupSessionV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1DevicesByIdSetupSessionV2Response,
      HommikApiError,
      api.PostApiV1DevicesByIdSetupSessionV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1DevicesByIdSetupSessionV2'],
    mutationFn: (request) => api.postApiV1DevicesByIdSetupSessionV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1DevicesByIdStorySummary(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1DevicesByIdStorySummaryResponse,
      HommikApiError,
      api.PostApiV1DevicesByIdStorySummaryRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1DevicesByIdStorySummary'],
    mutationFn: (request) => api.postApiV1DevicesByIdStorySummary(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1DevicesByIdStorySummaryV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1DevicesByIdStorySummaryV2Response,
      HommikApiError,
      api.PostApiV1DevicesByIdStorySummaryV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1DevicesByIdStorySummaryV2'],
    mutationFn: (request) => api.postApiV1DevicesByIdStorySummaryV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1DevicesByIdTranslations(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1DevicesByIdTranslationsResponse,
      HommikApiError,
      api.PostApiV1DevicesByIdTranslationsRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1DevicesByIdTranslations'],
    mutationFn: (request) => api.postApiV1DevicesByIdTranslations(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1DevicesByIdTranslationsV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1DevicesByIdTranslationsV2Response,
      HommikApiError,
      api.PostApiV1DevicesByIdTranslationsV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1DevicesByIdTranslationsV2'],
    mutationFn: (request) => api.postApiV1DevicesByIdTranslationsV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1DevicesPair(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1DevicesPairResponse,
      HommikApiError,
      api.PostApiV1DevicesPairRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1DevicesPair'],
    mutationFn: (request) => api.postApiV1DevicesPair(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1DevicesPairV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1DevicesPairV2Response,
      HommikApiError,
      api.PostApiV1DevicesPairV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1DevicesPairV2'],
    mutationFn: (request) => api.postApiV1DevicesPairV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1DevicesPairingCode(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1DevicesPairingCodeResponse,
      HommikApiError,
      api.PostApiV1DevicesPairingCodeRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1DevicesPairingCode'],
    mutationFn: (request) => api.postApiV1DevicesPairingCode(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1DevicesPairingCodeV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1DevicesPairingCodeV2Response,
      HommikApiError,
      api.PostApiV1DevicesPairingCodeV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1DevicesPairingCodeV2'],
    mutationFn: (request) => api.postApiV1DevicesPairingCodeV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1DevicesRegister(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1DevicesRegisterResponse,
      HommikApiError,
      api.PostApiV1DevicesRegisterRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1DevicesRegister'],
    mutationFn: (request) => api.postApiV1DevicesRegister(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1DevicesRegisterV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1DevicesRegisterV2Response,
      HommikApiError,
      api.PostApiV1DevicesRegisterV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1DevicesRegisterV2'],
    mutationFn: (request) => api.postApiV1DevicesRegisterV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1EmailBounces(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1EmailBouncesResponse,
      HommikApiError,
      api.PostApiV1EmailBouncesRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1EmailBounces'],
    mutationFn: (request) => api.postApiV1EmailBounces(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1EmailBouncesV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1EmailBouncesV2Response,
      HommikApiError,
      api.PostApiV1EmailBouncesV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1EmailBouncesV2'],
    mutationFn: (request) => api.postApiV1EmailBouncesV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1EmailUnsubscribe(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1EmailUnsubscribeResponse,
      HommikApiError,
      api.PostApiV1EmailUnsubscribeRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1EmailUnsubscribe'],
    mutationFn: (request) => api.postApiV1EmailUnsubscribe(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1EmailUnsubscribeV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1EmailUnsubscribeV2Response,
      HommikApiError,
      api.PostApiV1EmailUnsubscribeV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1EmailUnsubscribeV2'],
    mutationFn: (request) => api.postApiV1EmailUnsubscribeV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1HouseholdsByIdInvites(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1HouseholdsByIdInvitesResponse,
      HommikApiError,
      api.PostApiV1HouseholdsByIdInvitesRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1HouseholdsByIdInvites'],
    mutationFn: (request) => api.postApiV1HouseholdsByIdInvites(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1HouseholdsByIdInvitesV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1HouseholdsByIdInvitesV2Response,
      HommikApiError,
      api.PostApiV1HouseholdsByIdInvitesV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1HouseholdsByIdInvitesV2'],
    mutationFn: (request) => api.postApiV1HouseholdsByIdInvitesV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1HouseholdsByIdLists(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1HouseholdsByIdListsResponse,
      HommikApiError,
      api.PostApiV1HouseholdsByIdListsRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1HouseholdsByIdLists'],
    mutationFn: (request) => api.postApiV1HouseholdsByIdLists(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1HouseholdsByIdListsV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1HouseholdsByIdListsV2Response,
      HommikApiError,
      api.PostApiV1HouseholdsByIdListsV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1HouseholdsByIdListsV2'],
    mutationFn: (request) => api.postApiV1HouseholdsByIdListsV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1HouseholdsByIdListsByListIdItems(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1HouseholdsByIdListsByListIdItemsResponse,
      HommikApiError,
      api.PostApiV1HouseholdsByIdListsByListIdItemsRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1HouseholdsByIdListsByListIdItems'],
    mutationFn: (request) => api.postApiV1HouseholdsByIdListsByListIdItems(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1HouseholdsByIdListsByListIdItemsV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1HouseholdsByIdListsByListIdItemsV2Response,
      HommikApiError,
      api.PostApiV1HouseholdsByIdListsByListIdItemsV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1HouseholdsByIdListsByListIdItemsV2'],
    mutationFn: (request) => api.postApiV1HouseholdsByIdListsByListIdItemsV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1HouseholdsByIdNotes(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1HouseholdsByIdNotesResponse,
      HommikApiError,
      api.PostApiV1HouseholdsByIdNotesRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1HouseholdsByIdNotes'],
    mutationFn: (request) => api.postApiV1HouseholdsByIdNotes(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1HouseholdsByIdNotesV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1HouseholdsByIdNotesV2Response,
      HommikApiError,
      api.PostApiV1HouseholdsByIdNotesV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1HouseholdsByIdNotesV2'],
    mutationFn: (request) => api.postApiV1HouseholdsByIdNotesV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1HouseholdsByIdNoticesByNoticeIdRead(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1HouseholdsByIdNoticesByNoticeIdReadResponse,
      HommikApiError,
      api.PostApiV1HouseholdsByIdNoticesByNoticeIdReadRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1HouseholdsByIdNoticesByNoticeIdRead'],
    mutationFn: (request) => api.postApiV1HouseholdsByIdNoticesByNoticeIdRead(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1HouseholdsByIdReminders(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1HouseholdsByIdRemindersResponse,
      HommikApiError,
      api.PostApiV1HouseholdsByIdRemindersRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1HouseholdsByIdReminders'],
    mutationFn: (request) => api.postApiV1HouseholdsByIdReminders(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1HouseholdsByIdRemindersV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1HouseholdsByIdRemindersV2Response,
      HommikApiError,
      api.PostApiV1HouseholdsByIdRemindersV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1HouseholdsByIdRemindersV2'],
    mutationFn: (request) => api.postApiV1HouseholdsByIdRemindersV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1HouseholdsByIdTransfer(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1HouseholdsByIdTransferResponse,
      HommikApiError,
      api.PostApiV1HouseholdsByIdTransferRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1HouseholdsByIdTransfer'],
    mutationFn: (request) => api.postApiV1HouseholdsByIdTransfer(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1HouseholdsByIdTransferV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1HouseholdsByIdTransferV2Response,
      HommikApiError,
      api.PostApiV1HouseholdsByIdTransferV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1HouseholdsByIdTransferV2'],
    mutationFn: (request) => api.postApiV1HouseholdsByIdTransferV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1MeAlertRules(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1MeAlertRulesResponse,
      HommikApiError,
      api.PostApiV1MeAlertRulesRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1MeAlertRules'],
    mutationFn: (request) => api.postApiV1MeAlertRules(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1MeAlertRulesV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1MeAlertRulesV2Response,
      HommikApiError,
      api.PostApiV1MeAlertRulesV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1MeAlertRulesV2'],
    mutationFn: (request) => api.postApiV1MeAlertRulesV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1MeAlerts(
  options?: Omit<
    UseMutationOptions<api.PostApiV1MeAlertsResponse, HommikApiError, api.PostApiV1MeAlertsRequest>,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1MeAlerts'],
    mutationFn: (request) => api.postApiV1MeAlerts(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1MeAlertsV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1MeAlertsV2Response,
      HommikApiError,
      api.PostApiV1MeAlertsV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1MeAlertsV2'],
    mutationFn: (request) => api.postApiV1MeAlertsV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1MeAlertsMoney(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1MeAlertsMoneyResponse,
      HommikApiError,
      api.PostApiV1MeAlertsMoneyRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1MeAlertsMoney'],
    mutationFn: (request) => api.postApiV1MeAlertsMoney(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1MeAutomations(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1MeAutomationsResponse,
      HommikApiError,
      api.PostApiV1MeAutomationsRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1MeAutomations'],
    mutationFn: (request) => api.postApiV1MeAutomations(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1MeAutomationsV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1MeAutomationsV2Response,
      HommikApiError,
      api.PostApiV1MeAutomationsV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1MeAutomationsV2'],
    mutationFn: (request) => api.postApiV1MeAutomationsV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1MeAutomationsMoney(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1MeAutomationsMoneyResponse,
      HommikApiError,
      api.PostApiV1MeAutomationsMoneyRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1MeAutomationsMoney'],
    mutationFn: (request) => api.postApiV1MeAutomationsMoney(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1MeAutomationsByIdOverride(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1MeAutomationsByIdOverrideResponse,
      HommikApiError,
      api.PostApiV1MeAutomationsByIdOverrideRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1MeAutomationsByIdOverride'],
    mutationFn: (request) => api.postApiV1MeAutomationsByIdOverride(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1MeAutomationsByIdOverrideV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1MeAutomationsByIdOverrideV2Response,
      HommikApiError,
      api.PostApiV1MeAutomationsByIdOverrideV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1MeAutomationsByIdOverrideV2'],
    mutationFn: (request) => api.postApiV1MeAutomationsByIdOverrideV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1MeCalendars(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1MeCalendarsResponse,
      HommikApiError,
      api.PostApiV1MeCalendarsRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1MeCalendars'],
    mutationFn: (request) => api.postApiV1MeCalendars(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1MeCalendarsV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1MeCalendarsV2Response,
      HommikApiError,
      api.PostApiV1MeCalendarsV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1MeCalendarsV2'],
    mutationFn: (request) => api.postApiV1MeCalendarsV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1MeCalendarsByIdTest(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1MeCalendarsByIdTestResponse,
      HommikApiError,
      api.PostApiV1MeCalendarsByIdTestRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1MeCalendarsByIdTest'],
    mutationFn: (request) => api.postApiV1MeCalendarsByIdTest(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1MeCalendarsByIdTestV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1MeCalendarsByIdTestV2Response,
      HommikApiError,
      api.PostApiV1MeCalendarsByIdTestV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1MeCalendarsByIdTestV2'],
    mutationFn: (request) => api.postApiV1MeCalendarsByIdTestV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1MeCalendarsConnectionsByIdEvents(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1MeCalendarsConnectionsByIdEventsResponse,
      HommikApiError,
      api.PostApiV1MeCalendarsConnectionsByIdEventsRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1MeCalendarsConnectionsByIdEvents'],
    mutationFn: (request) => api.postApiV1MeCalendarsConnectionsByIdEvents(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1MeCalendarsConnectionsByIdEventsV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1MeCalendarsConnectionsByIdEventsV2Response,
      HommikApiError,
      api.PostApiV1MeCalendarsConnectionsByIdEventsV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1MeCalendarsConnectionsByIdEventsV2'],
    mutationFn: (request) => api.postApiV1MeCalendarsConnectionsByIdEventsV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1MeCalendarsIcs(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1MeCalendarsIcsResponse,
      HommikApiError,
      api.PostApiV1MeCalendarsIcsRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1MeCalendarsIcs'],
    mutationFn: (request) => api.postApiV1MeCalendarsIcs(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1MeCalendarsIcsV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1MeCalendarsIcsV2Response,
      HommikApiError,
      api.PostApiV1MeCalendarsIcsV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1MeCalendarsIcsV2'],
    mutationFn: (request) => api.postApiV1MeCalendarsIcsV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1MeCalendarsOauthByProviderComplete(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1MeCalendarsOauthByProviderCompleteResponse,
      HommikApiError,
      api.PostApiV1MeCalendarsOauthByProviderCompleteRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1MeCalendarsOauthByProviderComplete'],
    mutationFn: (request) => api.postApiV1MeCalendarsOauthByProviderComplete(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1MeCalendarsOauthByProviderCompleteV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1MeCalendarsOauthByProviderCompleteV2Response,
      HommikApiError,
      api.PostApiV1MeCalendarsOauthByProviderCompleteV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1MeCalendarsOauthByProviderCompleteV2'],
    mutationFn: (request) => api.postApiV1MeCalendarsOauthByProviderCompleteV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1MeCalendarsOauthByProviderStart(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1MeCalendarsOauthByProviderStartResponse,
      HommikApiError,
      api.PostApiV1MeCalendarsOauthByProviderStartRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1MeCalendarsOauthByProviderStart'],
    mutationFn: (request) => api.postApiV1MeCalendarsOauthByProviderStart(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1MeCalendarsOauthByProviderStartV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1MeCalendarsOauthByProviderStartV2Response,
      HommikApiError,
      api.PostApiV1MeCalendarsOauthByProviderStartV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1MeCalendarsOauthByProviderStartV2'],
    mutationFn: (request) => api.postApiV1MeCalendarsOauthByProviderStartV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1MeDevicesByIdCommandsByCommand(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1MeDevicesByIdCommandsByCommandResponse,
      HommikApiError,
      api.PostApiV1MeDevicesByIdCommandsByCommandRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1MeDevicesByIdCommandsByCommand'],
    mutationFn: (request) => api.postApiV1MeDevicesByIdCommandsByCommand(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1MeDevicesByIdCommandsByCommandV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1MeDevicesByIdCommandsByCommandV2Response,
      HommikApiError,
      api.PostApiV1MeDevicesByIdCommandsByCommandV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1MeDevicesByIdCommandsByCommandV2'],
    mutationFn: (request) => api.postApiV1MeDevicesByIdCommandsByCommandV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1MeDevicesByIdHistoryByChangeIdRestore(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1MeDevicesByIdHistoryByChangeIdRestoreResponse,
      HommikApiError,
      api.PostApiV1MeDevicesByIdHistoryByChangeIdRestoreRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [
      client.id,
      client.getSnapshot(),
      'postApiV1MeDevicesByIdHistoryByChangeIdRestore',
    ],
    mutationFn: (request) => api.postApiV1MeDevicesByIdHistoryByChangeIdRestore(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1MeDevicesByIdHistoryByChangeIdRestoreV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1MeDevicesByIdHistoryByChangeIdRestoreV2Response,
      HommikApiError,
      api.PostApiV1MeDevicesByIdHistoryByChangeIdRestoreV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [
      client.id,
      client.getSnapshot(),
      'postApiV1MeDevicesByIdHistoryByChangeIdRestoreV2',
    ],
    mutationFn: (request) => api.postApiV1MeDevicesByIdHistoryByChangeIdRestoreV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1MeDevicesByIdLogConsents(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1MeDevicesByIdLogConsentsResponse,
      HommikApiError,
      api.PostApiV1MeDevicesByIdLogConsentsRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1MeDevicesByIdLogConsents'],
    mutationFn: (request) => api.postApiV1MeDevicesByIdLogConsents(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1MeDevicesByIdLogConsentsV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1MeDevicesByIdLogConsentsV2Response,
      HommikApiError,
      api.PostApiV1MeDevicesByIdLogConsentsV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1MeDevicesByIdLogConsentsV2'],
    mutationFn: (request) => api.postApiV1MeDevicesByIdLogConsentsV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1MeDevicesByIdRotationByTrialIdConfirm(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1MeDevicesByIdRotationByTrialIdConfirmResponse,
      HommikApiError,
      api.PostApiV1MeDevicesByIdRotationByTrialIdConfirmRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [
      client.id,
      client.getSnapshot(),
      'postApiV1MeDevicesByIdRotationByTrialIdConfirm',
    ],
    mutationFn: (request) => api.postApiV1MeDevicesByIdRotationByTrialIdConfirm(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1MeDevicesByIdRotationByTrialIdConfirmV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1MeDevicesByIdRotationByTrialIdConfirmV2Response,
      HommikApiError,
      api.PostApiV1MeDevicesByIdRotationByTrialIdConfirmV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [
      client.id,
      client.getSnapshot(),
      'postApiV1MeDevicesByIdRotationByTrialIdConfirmV2',
    ],
    mutationFn: (request) => api.postApiV1MeDevicesByIdRotationByTrialIdConfirmV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1MeExperimentsByIdEvents(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1MeExperimentsByIdEventsResponse,
      HommikApiError,
      api.PostApiV1MeExperimentsByIdEventsRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1MeExperimentsByIdEvents'],
    mutationFn: (request) => api.postApiV1MeExperimentsByIdEvents(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1MeExperimentsByIdEventsV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1MeExperimentsByIdEventsV2Response,
      HommikApiError,
      api.PostApiV1MeExperimentsByIdEventsV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1MeExperimentsByIdEventsV2'],
    mutationFn: (request) => api.postApiV1MeExperimentsByIdEventsV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1MeFeedback(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1MeFeedbackResponse,
      HommikApiError,
      api.PostApiV1MeFeedbackRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1MeFeedback'],
    mutationFn: (request) => api.postApiV1MeFeedback(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1MeFeedbackV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1MeFeedbackV2Response,
      HommikApiError,
      api.PostApiV1MeFeedbackV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1MeFeedbackV2'],
    mutationFn: (request) => api.postApiV1MeFeedbackV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1MeFeedbackMoney(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1MeFeedbackMoneyResponse,
      HommikApiError,
      api.PostApiV1MeFeedbackMoneyRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1MeFeedbackMoney'],
    mutationFn: (request) => api.postApiV1MeFeedbackMoney(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1MeHistory(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1MeHistoryResponse,
      HommikApiError,
      api.PostApiV1MeHistoryRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1MeHistory'],
    mutationFn: (request) => api.postApiV1MeHistory(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1MeHouseholdInvitesAccept(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1MeHouseholdInvitesAcceptResponse,
      HommikApiError,
      api.PostApiV1MeHouseholdInvitesAcceptRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1MeHouseholdInvitesAccept'],
    mutationFn: (request) => api.postApiV1MeHouseholdInvitesAccept(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1MeHouseholdInvitesAcceptV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1MeHouseholdInvitesAcceptV2Response,
      HommikApiError,
      api.PostApiV1MeHouseholdInvitesAcceptV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1MeHouseholdInvitesAcceptV2'],
    mutationFn: (request) => api.postApiV1MeHouseholdInvitesAcceptV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1MeHouseholds(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1MeHouseholdsResponse,
      HommikApiError,
      api.PostApiV1MeHouseholdsRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1MeHouseholds'],
    mutationFn: (request) => api.postApiV1MeHouseholds(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1MeHouseholdsV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1MeHouseholdsV2Response,
      HommikApiError,
      api.PostApiV1MeHouseholdsV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1MeHouseholdsV2'],
    mutationFn: (request) => api.postApiV1MeHouseholdsV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1MeImages(
  options?: Omit<
    UseMutationOptions<api.PostApiV1MeImagesResponse, HommikApiError, api.PostApiV1MeImagesRequest>,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1MeImages'],
    mutationFn: (request) => api.postApiV1MeImages(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1MeImagesV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1MeImagesV2Response,
      HommikApiError,
      api.PostApiV1MeImagesV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1MeImagesV2'],
    mutationFn: (request) => api.postApiV1MeImagesV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1MeImagesByIdUrl(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1MeImagesByIdUrlResponse,
      HommikApiError,
      api.PostApiV1MeImagesByIdUrlRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1MeImagesByIdUrl'],
    mutationFn: (request) => api.postApiV1MeImagesByIdUrl(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1MeImagesByIdUrlV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1MeImagesByIdUrlV2Response,
      HommikApiError,
      api.PostApiV1MeImagesByIdUrlV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1MeImagesByIdUrlV2'],
    mutationFn: (request) => api.postApiV1MeImagesByIdUrlV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1MeIntegrationsHomeassistantServices(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1MeIntegrationsHomeassistantServicesResponse,
      HommikApiError,
      api.PostApiV1MeIntegrationsHomeassistantServicesRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1MeIntegrationsHomeassistantServices'],
    mutationFn: (request) => api.postApiV1MeIntegrationsHomeassistantServices(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1MeIntegrationsHomeassistantServicesV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1MeIntegrationsHomeassistantServicesV2Response,
      HommikApiError,
      api.PostApiV1MeIntegrationsHomeassistantServicesV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [
      client.id,
      client.getSnapshot(),
      'postApiV1MeIntegrationsHomeassistantServicesV2',
    ],
    mutationFn: (request) => api.postApiV1MeIntegrationsHomeassistantServicesV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1MeIntegrationsShelly(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1MeIntegrationsShellyResponse,
      HommikApiError,
      api.PostApiV1MeIntegrationsShellyRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1MeIntegrationsShelly'],
    mutationFn: (request) => api.postApiV1MeIntegrationsShelly(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1MeIntegrationsShellyV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1MeIntegrationsShellyV2Response,
      HommikApiError,
      api.PostApiV1MeIntegrationsShellyV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1MeIntegrationsShellyV2'],
    mutationFn: (request) => api.postApiV1MeIntegrationsShellyV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1MeIntegrationsShellyByIdSwitch(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1MeIntegrationsShellyByIdSwitchResponse,
      HommikApiError,
      api.PostApiV1MeIntegrationsShellyByIdSwitchRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1MeIntegrationsShellyByIdSwitch'],
    mutationFn: (request) => api.postApiV1MeIntegrationsShellyByIdSwitch(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1MeIntegrationsShellyByIdSwitchV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1MeIntegrationsShellyByIdSwitchV2Response,
      HommikApiError,
      api.PostApiV1MeIntegrationsShellyByIdSwitchV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1MeIntegrationsShellyByIdSwitchV2'],
    mutationFn: (request) => api.postApiV1MeIntegrationsShellyByIdSwitchV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1MeIntegrationsShellyDiscover(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1MeIntegrationsShellyDiscoverResponse,
      HommikApiError,
      api.PostApiV1MeIntegrationsShellyDiscoverRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1MeIntegrationsShellyDiscover'],
    mutationFn: (request) => api.postApiV1MeIntegrationsShellyDiscover(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1MeIntegrationsShellyDiscoverV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1MeIntegrationsShellyDiscoverV2Response,
      HommikApiError,
      api.PostApiV1MeIntegrationsShellyDiscoverV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1MeIntegrationsShellyDiscoverV2'],
    mutationFn: (request) => api.postApiV1MeIntegrationsShellyDiscoverV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1MeNewsFilters(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1MeNewsFiltersResponse,
      HommikApiError,
      api.PostApiV1MeNewsFiltersRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1MeNewsFilters'],
    mutationFn: (request) => api.postApiV1MeNewsFilters(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1MeNewsFiltersV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1MeNewsFiltersV2Response,
      HommikApiError,
      api.PostApiV1MeNewsFiltersV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1MeNewsFiltersV2'],
    mutationFn: (request) => api.postApiV1MeNewsFiltersV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1MeNotificationsByIdRead(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1MeNotificationsByIdReadResponse,
      HommikApiError,
      api.PostApiV1MeNotificationsByIdReadRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1MeNotificationsByIdRead'],
    mutationFn: (request) => api.postApiV1MeNotificationsByIdRead(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1MeNotificationsByIdReadV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1MeNotificationsByIdReadV2Response,
      HommikApiError,
      api.PostApiV1MeNotificationsByIdReadV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1MeNotificationsByIdReadV2'],
    mutationFn: (request) => api.postApiV1MeNotificationsByIdReadV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1MeParcels(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1MeParcelsResponse,
      HommikApiError,
      api.PostApiV1MeParcelsRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1MeParcels'],
    mutationFn: (request) => api.postApiV1MeParcels(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1MeParcelsV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1MeParcelsV2Response,
      HommikApiError,
      api.PostApiV1MeParcelsV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1MeParcelsV2'],
    mutationFn: (request) => api.postApiV1MeParcelsV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1MePortfolio(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1MePortfolioResponse,
      HommikApiError,
      api.PostApiV1MePortfolioRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1MePortfolio'],
    mutationFn: (request) => api.postApiV1MePortfolio(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1MePortfolioV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1MePortfolioV2Response,
      HommikApiError,
      api.PostApiV1MePortfolioV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1MePortfolioV2'],
    mutationFn: (request) => api.postApiV1MePortfolioV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1MePortfolioMoney(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1MePortfolioMoneyResponse,
      HommikApiError,
      api.PostApiV1MePortfolioMoneyRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1MePortfolioMoney'],
    mutationFn: (request) => api.postApiV1MePortfolioMoney(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1MePushSubscriptions(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1MePushSubscriptionsResponse,
      HommikApiError,
      api.PostApiV1MePushSubscriptionsRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1MePushSubscriptions'],
    mutationFn: (request) => api.postApiV1MePushSubscriptions(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1MePushSubscriptionsV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1MePushSubscriptionsV2Response,
      HommikApiError,
      api.PostApiV1MePushSubscriptionsV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1MePushSubscriptionsV2'],
    mutationFn: (request) => api.postApiV1MePushSubscriptionsV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1MeSaved(
  options?: Omit<
    UseMutationOptions<api.PostApiV1MeSavedResponse, HommikApiError, api.PostApiV1MeSavedRequest>,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1MeSaved'],
    mutationFn: (request) => api.postApiV1MeSaved(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1MeStops(
  options?: Omit<
    UseMutationOptions<api.PostApiV1MeStopsResponse, HommikApiError, api.PostApiV1MeStopsRequest>,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1MeStops'],
    mutationFn: (request) => api.postApiV1MeStops(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1MeUsage(
  options?: Omit<
    UseMutationOptions<api.PostApiV1MeUsageResponse, HommikApiError, api.PostApiV1MeUsageRequest>,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1MeUsage'],
    mutationFn: (request) => api.postApiV1MeUsage(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1MeUsageV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1MeUsageV2Response,
      HommikApiError,
      api.PostApiV1MeUsageV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1MeUsageV2'],
    mutationFn: (request) => api.postApiV1MeUsageV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1NewsTranslations(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1NewsTranslationsResponse,
      HommikApiError,
      api.PostApiV1NewsTranslationsRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1NewsTranslations'],
    mutationFn: (request) => api.postApiV1NewsTranslations(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1NewsTranslationsV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1NewsTranslationsV2Response,
      HommikApiError,
      api.PostApiV1NewsTranslationsV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1NewsTranslationsV2'],
    mutationFn: (request) => api.postApiV1NewsTranslationsV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1OnboardingAddress(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1OnboardingAddressResponse,
      HommikApiError,
      api.PostApiV1OnboardingAddressRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1OnboardingAddress'],
    mutationFn: (request) => api.postApiV1OnboardingAddress(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1OnboardingAddressV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1OnboardingAddressV2Response,
      HommikApiError,
      api.PostApiV1OnboardingAddressV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1OnboardingAddressV2'],
    mutationFn: (request) => api.postApiV1OnboardingAddressV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1OnboardingComplete(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1OnboardingCompleteResponse,
      HommikApiError,
      api.PostApiV1OnboardingCompleteRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1OnboardingComplete'],
    mutationFn: (request) => api.postApiV1OnboardingComplete(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1OnboardingCompleteV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1OnboardingCompleteV2Response,
      HommikApiError,
      api.PostApiV1OnboardingCompleteV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1OnboardingCompleteV2'],
    mutationFn: (request) => api.postApiV1OnboardingCompleteV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1OnboardingDrafts(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1OnboardingDraftsResponse,
      HommikApiError,
      api.PostApiV1OnboardingDraftsRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1OnboardingDrafts'],
    mutationFn: (request) => api.postApiV1OnboardingDrafts(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1OnboardingDraftsV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1OnboardingDraftsV2Response,
      HommikApiError,
      api.PostApiV1OnboardingDraftsV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1OnboardingDraftsV2'],
    mutationFn: (request) => api.postApiV1OnboardingDraftsV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1OnboardingDraftsByIdCalendarsTest(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1OnboardingDraftsByIdCalendarsTestResponse,
      HommikApiError,
      api.PostApiV1OnboardingDraftsByIdCalendarsTestRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1OnboardingDraftsByIdCalendarsTest'],
    mutationFn: (request) => api.postApiV1OnboardingDraftsByIdCalendarsTest(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1OnboardingDraftsByIdCalendarsTestV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1OnboardingDraftsByIdCalendarsTestV2Response,
      HommikApiError,
      api.PostApiV1OnboardingDraftsByIdCalendarsTestV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1OnboardingDraftsByIdCalendarsTestV2'],
    mutationFn: (request) => api.postApiV1OnboardingDraftsByIdCalendarsTestV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1OnboardingPreview(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1OnboardingPreviewResponse,
      HommikApiError,
      api.PostApiV1OnboardingPreviewRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1OnboardingPreview'],
    mutationFn: (request) => api.postApiV1OnboardingPreview(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1OnboardingPreviewV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1OnboardingPreviewV2Response,
      HommikApiError,
      api.PostApiV1OnboardingPreviewV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1OnboardingPreviewV2'],
    mutationFn: (request) => api.postApiV1OnboardingPreviewV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1OnboardingPreviewMoney(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1OnboardingPreviewMoneyResponse,
      HommikApiError,
      api.PostApiV1OnboardingPreviewMoneyRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1OnboardingPreviewMoney'],
    mutationFn: (request) => api.postApiV1OnboardingPreviewMoney(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1OnboardingSkip(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1OnboardingSkipResponse,
      HommikApiError,
      api.PostApiV1OnboardingSkipRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1OnboardingSkip'],
    mutationFn: (request) => api.postApiV1OnboardingSkip(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1OnboardingSkipV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1OnboardingSkipV2Response,
      HommikApiError,
      api.PostApiV1OnboardingSkipV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1OnboardingSkipV2'],
    mutationFn: (request) => api.postApiV1OnboardingSkipV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1RemoteByDeviceIdUndo(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1RemoteByDeviceIdUndoResponse,
      HommikApiError,
      api.PostApiV1RemoteByDeviceIdUndoRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1RemoteByDeviceIdUndo'],
    mutationFn: (request) => api.postApiV1RemoteByDeviceIdUndo(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1RemoteByDeviceIdUndoV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1RemoteByDeviceIdUndoV2Response,
      HommikApiError,
      api.PostApiV1RemoteByDeviceIdUndoV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1RemoteByDeviceIdUndoV2'],
    mutationFn: (request) => api.postApiV1RemoteByDeviceIdUndoV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1SetupByCode(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1SetupByCodeResponse,
      HommikApiError,
      api.PostApiV1SetupByCodeRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1SetupByCode'],
    mutationFn: (request) => api.postApiV1SetupByCode(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1SetupByCodeV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1SetupByCodeV2Response,
      HommikApiError,
      api.PostApiV1SetupByCodeV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1SetupByCodeV2'],
    mutationFn: (request) => api.postApiV1SetupByCodeV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1SetupClaim(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1SetupClaimResponse,
      HommikApiError,
      api.PostApiV1SetupClaimRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1SetupClaim'],
    mutationFn: (request) => api.postApiV1SetupClaim(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1SetupClaimV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1SetupClaimV2Response,
      HommikApiError,
      api.PostApiV1SetupClaimV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1SetupClaimV2'],
    mutationFn: (request) => api.postApiV1SetupClaimV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1SetupDraft(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1SetupDraftResponse,
      HommikApiError,
      api.PostApiV1SetupDraftRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1SetupDraft'],
    mutationFn: (request) => api.postApiV1SetupDraft(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePostApiV1SetupDraftV2(
  options?: Omit<
    UseMutationOptions<
      api.PostApiV1SetupDraftV2Response,
      HommikApiError,
      api.PostApiV1SetupDraftV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'postApiV1SetupDraftV2'],
    mutationFn: (request) => api.postApiV1SetupDraftV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePutApiV1AdminCuratedStoriesByStoryId(
  options?: Omit<
    UseMutationOptions<
      api.PutApiV1AdminCuratedStoriesByStoryIdResponse,
      HommikApiError,
      api.PutApiV1AdminCuratedStoriesByStoryIdRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'putApiV1AdminCuratedStoriesByStoryId'],
    mutationFn: (request) => api.putApiV1AdminCuratedStoriesByStoryId(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePutApiV1AdminCuratedStoriesByStoryIdV2(
  options?: Omit<
    UseMutationOptions<
      api.PutApiV1AdminCuratedStoriesByStoryIdV2Response,
      HommikApiError,
      api.PutApiV1AdminCuratedStoriesByStoryIdV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'putApiV1AdminCuratedStoriesByStoryIdV2'],
    mutationFn: (request) => api.putApiV1AdminCuratedStoriesByStoryIdV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePutApiV1AdminFeatureFlagsById(
  options?: Omit<
    UseMutationOptions<
      api.PutApiV1AdminFeatureFlagsByIdResponse,
      HommikApiError,
      api.PutApiV1AdminFeatureFlagsByIdRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'putApiV1AdminFeatureFlagsById'],
    mutationFn: (request) => api.putApiV1AdminFeatureFlagsById(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePutApiV1AdminFeatureFlagsByIdV2(
  options?: Omit<
    UseMutationOptions<
      api.PutApiV1AdminFeatureFlagsByIdV2Response,
      HommikApiError,
      api.PutApiV1AdminFeatureFlagsByIdV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'putApiV1AdminFeatureFlagsByIdV2'],
    mutationFn: (request) => api.putApiV1AdminFeatureFlagsByIdV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePutApiV1AdminFeedbackByIdLabel(
  options?: Omit<
    UseMutationOptions<
      api.PutApiV1AdminFeedbackByIdLabelResponse,
      HommikApiError,
      api.PutApiV1AdminFeedbackByIdLabelRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'putApiV1AdminFeedbackByIdLabel'],
    mutationFn: (request) => api.putApiV1AdminFeedbackByIdLabel(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePutApiV1AdminFeedbackByIdLabelV2(
  options?: Omit<
    UseMutationOptions<
      api.PutApiV1AdminFeedbackByIdLabelV2Response,
      HommikApiError,
      api.PutApiV1AdminFeedbackByIdLabelV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'putApiV1AdminFeedbackByIdLabelV2'],
    mutationFn: (request) => api.putApiV1AdminFeedbackByIdLabelV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePutApiV1DevicesByIdDisplaySettings(
  options?: Omit<
    UseMutationOptions<
      api.PutApiV1DevicesByIdDisplaySettingsResponse,
      HommikApiError,
      api.PutApiV1DevicesByIdDisplaySettingsRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'putApiV1DevicesByIdDisplaySettings'],
    mutationFn: (request) => api.putApiV1DevicesByIdDisplaySettings(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePutApiV1DevicesByIdDisplaySettingsV2(
  options?: Omit<
    UseMutationOptions<
      api.PutApiV1DevicesByIdDisplaySettingsV2Response,
      HommikApiError,
      api.PutApiV1DevicesByIdDisplaySettingsV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'putApiV1DevicesByIdDisplaySettingsV2'],
    mutationFn: (request) => api.putApiV1DevicesByIdDisplaySettingsV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePutApiV1HouseholdsByIdDevicesByDeviceId(
  options?: Omit<
    UseMutationOptions<
      api.PutApiV1HouseholdsByIdDevicesByDeviceIdResponse,
      HommikApiError,
      api.PutApiV1HouseholdsByIdDevicesByDeviceIdRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'putApiV1HouseholdsByIdDevicesByDeviceId'],
    mutationFn: (request) => api.putApiV1HouseholdsByIdDevicesByDeviceId(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePutApiV1HouseholdsByIdDevicesByDeviceIdV2(
  options?: Omit<
    UseMutationOptions<
      api.PutApiV1HouseholdsByIdDevicesByDeviceIdV2Response,
      HommikApiError,
      api.PutApiV1HouseholdsByIdDevicesByDeviceIdV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'putApiV1HouseholdsByIdDevicesByDeviceIdV2'],
    mutationFn: (request) => api.putApiV1HouseholdsByIdDevicesByDeviceIdV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePutApiV1MeAdminMode(
  options?: Omit<
    UseMutationOptions<
      api.PutApiV1MeAdminModeResponse,
      HommikApiError,
      api.PutApiV1MeAdminModeRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'putApiV1MeAdminMode'],
    mutationFn: (request) => api.putApiV1MeAdminMode(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePutApiV1MeAdminModeV2(
  options?: Omit<
    UseMutationOptions<
      api.PutApiV1MeAdminModeV2Response,
      HommikApiError,
      api.PutApiV1MeAdminModeV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'putApiV1MeAdminModeV2'],
    mutationFn: (request) => api.putApiV1MeAdminModeV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePutApiV1MeAlertRules(
  options?: Omit<
    UseMutationOptions<
      api.PutApiV1MeAlertRulesResponse,
      HommikApiError,
      api.PutApiV1MeAlertRulesRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'putApiV1MeAlertRules'],
    mutationFn: (request) => api.putApiV1MeAlertRules(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePutApiV1MeAlertRulesV2(
  options?: Omit<
    UseMutationOptions<
      api.PutApiV1MeAlertRulesV2Response,
      HommikApiError,
      api.PutApiV1MeAlertRulesV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'putApiV1MeAlertRulesV2'],
    mutationFn: (request) => api.putApiV1MeAlertRulesV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePutApiV1MeAlertRulesById(
  options?: Omit<
    UseMutationOptions<
      api.PutApiV1MeAlertRulesByIdResponse,
      HommikApiError,
      api.PutApiV1MeAlertRulesByIdRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'putApiV1MeAlertRulesById'],
    mutationFn: (request) => api.putApiV1MeAlertRulesById(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePutApiV1MeAlertRulesByIdV2(
  options?: Omit<
    UseMutationOptions<
      api.PutApiV1MeAlertRulesByIdV2Response,
      HommikApiError,
      api.PutApiV1MeAlertRulesByIdV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'putApiV1MeAlertRulesByIdV2'],
    mutationFn: (request) => api.putApiV1MeAlertRulesByIdV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePutApiV1MeAnalyticsSettings(
  options?: Omit<
    UseMutationOptions<
      api.PutApiV1MeAnalyticsSettingsResponse,
      HommikApiError,
      api.PutApiV1MeAnalyticsSettingsRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'putApiV1MeAnalyticsSettings'],
    mutationFn: (request) => api.putApiV1MeAnalyticsSettings(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePutApiV1MeAnalyticsSettingsV2(
  options?: Omit<
    UseMutationOptions<
      api.PutApiV1MeAnalyticsSettingsV2Response,
      HommikApiError,
      api.PutApiV1MeAnalyticsSettingsV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'putApiV1MeAnalyticsSettingsV2'],
    mutationFn: (request) => api.putApiV1MeAnalyticsSettingsV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePutApiV1MeClockSettings(
  options?: Omit<
    UseMutationOptions<
      api.PutApiV1MeClockSettingsResponse,
      HommikApiError,
      api.PutApiV1MeClockSettingsRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'putApiV1MeClockSettings'],
    mutationFn: (request) => api.putApiV1MeClockSettings(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePutApiV1MeClockSettingsV2(
  options?: Omit<
    UseMutationOptions<
      api.PutApiV1MeClockSettingsV2Response,
      HommikApiError,
      api.PutApiV1MeClockSettingsV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'putApiV1MeClockSettingsV2'],
    mutationFn: (request) => api.putApiV1MeClockSettingsV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePutApiV1MeEmailSettings(
  options?: Omit<
    UseMutationOptions<
      api.PutApiV1MeEmailSettingsResponse,
      HommikApiError,
      api.PutApiV1MeEmailSettingsRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'putApiV1MeEmailSettings'],
    mutationFn: (request) => api.putApiV1MeEmailSettings(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePutApiV1MeEmailSettingsV2(
  options?: Omit<
    UseMutationOptions<
      api.PutApiV1MeEmailSettingsV2Response,
      HommikApiError,
      api.PutApiV1MeEmailSettingsV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'putApiV1MeEmailSettingsV2'],
    mutationFn: (request) => api.putApiV1MeEmailSettingsV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePutApiV1MeEnergySettings(
  options?: Omit<
    UseMutationOptions<
      api.PutApiV1MeEnergySettingsResponse,
      HommikApiError,
      api.PutApiV1MeEnergySettingsRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'putApiV1MeEnergySettings'],
    mutationFn: (request) => api.putApiV1MeEnergySettings(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePutApiV1MeEnergySettingsV2(
  options?: Omit<
    UseMutationOptions<
      api.PutApiV1MeEnergySettingsV2Response,
      HommikApiError,
      api.PutApiV1MeEnergySettingsV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'putApiV1MeEnergySettingsV2'],
    mutationFn: (request) => api.putApiV1MeEnergySettingsV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePutApiV1MeEnergySettingsMoney(
  options?: Omit<
    UseMutationOptions<
      api.PutApiV1MeEnergySettingsMoneyResponse,
      HommikApiError,
      api.PutApiV1MeEnergySettingsMoneyRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'putApiV1MeEnergySettingsMoney'],
    mutationFn: (request) => api.putApiV1MeEnergySettingsMoney(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePutApiV1MeForecastSettings(
  options?: Omit<
    UseMutationOptions<
      api.PutApiV1MeForecastSettingsResponse,
      HommikApiError,
      api.PutApiV1MeForecastSettingsRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'putApiV1MeForecastSettings'],
    mutationFn: (request) => api.putApiV1MeForecastSettings(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePutApiV1MeForecastSettingsV2(
  options?: Omit<
    UseMutationOptions<
      api.PutApiV1MeForecastSettingsV2Response,
      HommikApiError,
      api.PutApiV1MeForecastSettingsV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'putApiV1MeForecastSettingsV2'],
    mutationFn: (request) => api.putApiV1MeForecastSettingsV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePutApiV1MeForecastSettingsMoney(
  options?: Omit<
    UseMutationOptions<
      api.PutApiV1MeForecastSettingsMoneyResponse,
      HommikApiError,
      api.PutApiV1MeForecastSettingsMoneyRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'putApiV1MeForecastSettingsMoney'],
    mutationFn: (request) => api.putApiV1MeForecastSettingsMoney(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePutApiV1MeIntegrationsHomeassistant(
  options?: Omit<
    UseMutationOptions<
      api.PutApiV1MeIntegrationsHomeassistantResponse,
      HommikApiError,
      api.PutApiV1MeIntegrationsHomeassistantRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'putApiV1MeIntegrationsHomeassistant'],
    mutationFn: (request) => api.putApiV1MeIntegrationsHomeassistant(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePutApiV1MeIntegrationsHomeassistantV2(
  options?: Omit<
    UseMutationOptions<
      api.PutApiV1MeIntegrationsHomeassistantV2Response,
      HommikApiError,
      api.PutApiV1MeIntegrationsHomeassistantV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'putApiV1MeIntegrationsHomeassistantV2'],
    mutationFn: (request) => api.putApiV1MeIntegrationsHomeassistantV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePutApiV1MeLoan(
  options?: Omit<
    UseMutationOptions<api.PutApiV1MeLoanResponse, HommikApiError, api.PutApiV1MeLoanRequest>,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'putApiV1MeLoan'],
    mutationFn: (request) => api.putApiV1MeLoan(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePutApiV1MeLoanV2(
  options?: Omit<
    UseMutationOptions<api.PutApiV1MeLoanV2Response, HommikApiError, api.PutApiV1MeLoanV2Request>,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'putApiV1MeLoanV2'],
    mutationFn: (request) => api.putApiV1MeLoanV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePutApiV1MePortfolioById(
  options?: Omit<
    UseMutationOptions<
      api.PutApiV1MePortfolioByIdResponse,
      HommikApiError,
      api.PutApiV1MePortfolioByIdRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'putApiV1MePortfolioById'],
    mutationFn: (request) => api.putApiV1MePortfolioById(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePutApiV1MePortfolioByIdV2(
  options?: Omit<
    UseMutationOptions<
      api.PutApiV1MePortfolioByIdV2Response,
      HommikApiError,
      api.PutApiV1MePortfolioByIdV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'putApiV1MePortfolioByIdV2'],
    mutationFn: (request) => api.putApiV1MePortfolioByIdV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePutApiV1MePortfolioByIdMoney(
  options?: Omit<
    UseMutationOptions<
      api.PutApiV1MePortfolioByIdMoneyResponse,
      HommikApiError,
      api.PutApiV1MePortfolioByIdMoneyRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'putApiV1MePortfolioByIdMoney'],
    mutationFn: (request) => api.putApiV1MePortfolioByIdMoney(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePutApiV1MePreferences(
  options?: Omit<
    UseMutationOptions<
      api.PutApiV1MePreferencesResponse,
      HommikApiError,
      api.PutApiV1MePreferencesRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'putApiV1MePreferences'],
    mutationFn: (request) => api.putApiV1MePreferences(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePutApiV1MePreferencesV2(
  options?: Omit<
    UseMutationOptions<
      api.PutApiV1MePreferencesV2Response,
      HommikApiError,
      api.PutApiV1MePreferencesV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'putApiV1MePreferencesV2'],
    mutationFn: (request) => api.putApiV1MePreferencesV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePutApiV1MePreferencesMoney(
  options?: Omit<
    UseMutationOptions<
      api.PutApiV1MePreferencesMoneyResponse,
      HommikApiError,
      api.PutApiV1MePreferencesMoneyRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'putApiV1MePreferencesMoney'],
    mutationFn: (request) => api.putApiV1MePreferencesMoney(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePutApiV1MePushSettings(
  options?: Omit<
    UseMutationOptions<
      api.PutApiV1MePushSettingsResponse,
      HommikApiError,
      api.PutApiV1MePushSettingsRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'putApiV1MePushSettings'],
    mutationFn: (request) => api.putApiV1MePushSettings(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePutApiV1MePushSettingsV2(
  options?: Omit<
    UseMutationOptions<
      api.PutApiV1MePushSettingsV2Response,
      HommikApiError,
      api.PutApiV1MePushSettingsV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'putApiV1MePushSettingsV2'],
    mutationFn: (request) => api.putApiV1MePushSettingsV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePutApiV1MeStopsByStopId(
  options?: Omit<
    UseMutationOptions<
      api.PutApiV1MeStopsByStopIdResponse,
      HommikApiError,
      api.PutApiV1MeStopsByStopIdRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'putApiV1MeStopsByStopId'],
    mutationFn: (request) => api.putApiV1MeStopsByStopId(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePutApiV1MeStopsByStopIdV2(
  options?: Omit<
    UseMutationOptions<
      api.PutApiV1MeStopsByStopIdV2Response,
      HommikApiError,
      api.PutApiV1MeStopsByStopIdV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'putApiV1MeStopsByStopIdV2'],
    mutationFn: (request) => api.putApiV1MeStopsByStopIdV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePutApiV1MeTransportFavourites(
  options?: Omit<
    UseMutationOptions<
      api.PutApiV1MeTransportFavouritesResponse,
      HommikApiError,
      api.PutApiV1MeTransportFavouritesRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'putApiV1MeTransportFavourites'],
    mutationFn: (request) => api.putApiV1MeTransportFavourites(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePutApiV1MeTransportFavouritesV2(
  options?: Omit<
    UseMutationOptions<
      api.PutApiV1MeTransportFavouritesV2Response,
      HommikApiError,
      api.PutApiV1MeTransportFavouritesV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'putApiV1MeTransportFavouritesV2'],
    mutationFn: (request) => api.putApiV1MeTransportFavouritesV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePutApiV1OnboardingAnswersByQuestionId(
  options?: Omit<
    UseMutationOptions<
      api.PutApiV1OnboardingAnswersByQuestionIdResponse,
      HommikApiError,
      api.PutApiV1OnboardingAnswersByQuestionIdRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'putApiV1OnboardingAnswersByQuestionId'],
    mutationFn: (request) => api.putApiV1OnboardingAnswersByQuestionId(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePutApiV1OnboardingAnswersByQuestionIdV2(
  options?: Omit<
    UseMutationOptions<
      api.PutApiV1OnboardingAnswersByQuestionIdV2Response,
      HommikApiError,
      api.PutApiV1OnboardingAnswersByQuestionIdV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'putApiV1OnboardingAnswersByQuestionIdV2'],
    mutationFn: (request) => api.putApiV1OnboardingAnswersByQuestionIdV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePutApiV1OnboardingDraftsByIdStepsByStep(
  options?: Omit<
    UseMutationOptions<
      api.PutApiV1OnboardingDraftsByIdStepsByStepResponse,
      HommikApiError,
      api.PutApiV1OnboardingDraftsByIdStepsByStepRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'putApiV1OnboardingDraftsByIdStepsByStep'],
    mutationFn: (request) => api.putApiV1OnboardingDraftsByIdStepsByStep(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePutApiV1OnboardingDraftsByIdStepsByStepV2(
  options?: Omit<
    UseMutationOptions<
      api.PutApiV1OnboardingDraftsByIdStepsByStepV2Response,
      HommikApiError,
      api.PutApiV1OnboardingDraftsByIdStepsByStepV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'putApiV1OnboardingDraftsByIdStepsByStepV2'],
    mutationFn: (request) => api.putApiV1OnboardingDraftsByIdStepsByStepV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePutApiV1OnboardingDraftsByIdTransportFavourites(
  options?: Omit<
    UseMutationOptions<
      api.PutApiV1OnboardingDraftsByIdTransportFavouritesResponse,
      HommikApiError,
      api.PutApiV1OnboardingDraftsByIdTransportFavouritesRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [
      client.id,
      client.getSnapshot(),
      'putApiV1OnboardingDraftsByIdTransportFavourites',
    ],
    mutationFn: (request) => api.putApiV1OnboardingDraftsByIdTransportFavourites(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePutApiV1OnboardingDraftsByIdTransportFavouritesV2(
  options?: Omit<
    UseMutationOptions<
      api.PutApiV1OnboardingDraftsByIdTransportFavouritesV2Response,
      HommikApiError,
      api.PutApiV1OnboardingDraftsByIdTransportFavouritesV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [
      client.id,
      client.getSnapshot(),
      'putApiV1OnboardingDraftsByIdTransportFavouritesV2',
    ],
    mutationFn: (request) => api.putApiV1OnboardingDraftsByIdTransportFavouritesV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePutApiV1OnboardingStepsByStepId(
  options?: Omit<
    UseMutationOptions<
      api.PutApiV1OnboardingStepsByStepIdResponse,
      HommikApiError,
      api.PutApiV1OnboardingStepsByStepIdRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'putApiV1OnboardingStepsByStepId'],
    mutationFn: (request) => api.putApiV1OnboardingStepsByStepId(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePutApiV1OnboardingStepsByStepIdV2(
  options?: Omit<
    UseMutationOptions<
      api.PutApiV1OnboardingStepsByStepIdV2Response,
      HommikApiError,
      api.PutApiV1OnboardingStepsByStepIdV2Request
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'putApiV1OnboardingStepsByStepIdV2'],
    mutationFn: (request) => api.putApiV1OnboardingStepsByStepIdV2(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export function usePutApiV1OnboardingStepsByStepIdMoney(
  options?: Omit<
    UseMutationOptions<
      api.PutApiV1OnboardingStepsByStepIdMoneyResponse,
      HommikApiError,
      api.PutApiV1OnboardingStepsByStepIdMoneyRequest
    >,
    'mutationFn' | 'mutationKey'
  >,
) {
  const client = useHommikClient(),
    cache = useQueryClient();
  return useMutation({
    retry: false,
    gcTime: 0,
    ...options,
    mutationKey: [client.id, client.getSnapshot(), 'putApiV1OnboardingStepsByStepIdMoney'],
    mutationFn: (request) => api.putApiV1OnboardingStepsByStepIdMoney(client, request),
    onSuccess: (...args) => {
      void cache.invalidateQueries({ queryKey: [client.id] });
      return options?.onSuccess?.(...args);
    },
  });
}

export const useCapabilities = useGetApiV1Capabilities;
export const useCapabilitiesV2 = useGetApiV1CapabilitiesV2;

export const useNews = useGetApiV1News;
export const useNewsV2 = useGetApiV1NewsV2;

export const useElectricity = useGetApiV1Electricity;
export const useElectricityV2 = useGetApiV1ElectricityV2;

export const useWeather = useGetApiV1Weather;
export const useWeatherV2 = useGetApiV1WeatherV2;

export const useMarkets = useGetApiV1Markets;
export const useMarketsV2 = useGetApiV1MarketsV2;

export const useCurrency = useGetApiV1Currency;
export const useCurrencyV2 = useGetApiV1CurrencyV2;

export const useDashboard = useGetApiV1Dashboard;
export const useDashboardV2 = useGetApiV1DashboardV2;

export const useEvents = useGetApiV1Events;
export const useEventsV2 = useGetApiV1EventsV2;

export const useAuthMe = useGetApiV1AuthMe;
export const useAuthMeV2 = useGetApiV1AuthMeV2;

export const usePreferences = useGetApiV1MePreferences;
export const usePreferencesV2 = useGetApiV1MePreferencesV2;

export const useNotifications = useGetApiV1MeNotifications;
export const useNotificationsV2 = useGetApiV1MeNotificationsV2;

export const useLogin = usePostApiV1AuthLogin;
export const useLoginV2 = usePostApiV1AuthLoginV2;

export const useLogout = usePostApiV1AuthLogout;

export const useRegister = usePostApiV1AuthRegister;
export const useRegisterV2 = usePostApiV1AuthRegisterV2;
