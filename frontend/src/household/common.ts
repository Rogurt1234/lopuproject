import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ApiError } from '../api/client';
import type { HouseholdSpace, SharedItem } from '../api/household';
import { useI18n } from '../i18n/I18nProvider';

export const homeKeys = {
  mine: ['household', 'mine'] as const,
  space: (id: string) => ['household', id, 'space'] as const,
  detail: (id: string) => ['household', id, 'detail'] as const,
  invites: (id: string) => ['household', id, 'invites'] as const,
  parcels: ['household', 'parcels'] as const,
  carriers: ['household', 'carriers'] as const,
  calendars: ['household', 'calendars'] as const,
  agenda: ['household', 'agenda'] as const,
};

/** One readable sentence for a failed household write; a version conflict means someone else got there first. */
export function useErrorText() {
  const { t } = useI18n();
  return (error: unknown) => {
    if (!(error instanceof ApiError)) return t.state.networkError;
    if (error.code === 'VERSION_CONFLICT' || error.status === 409) return t.home.conflict;
    if (error.code === 'EMAIL_NOT_CONFIGURED') return t.home.emailOff;
    if (error.code === 'EMAIL_VERIFICATION_REQUIRED') return t.home.verifyFirst;
    if (error.code === 'INVALID_CALENDAR_URL') return t.home.badCalendarUrl;
    if (error.status === 429) return t.state.rateLimited;
    if (error.status === 400 || error.status === 422) return error.message;
    return t.state.unavailable;
  };
}

/**
 * A write to the shared space: on success or conflict the affected queries are refetched so the page
 * always shows what the household actually has. The last error is kept for an inline alert.
 * `optimistic` edits the cached space at once (ticks, pins); a failure's refetch puts it right.
 */
export function useHomeWrite<A>(
  fn: (args: A) => Promise<unknown>,
  keys: readonly (readonly unknown[])[],
  optimistic?: { householdId: string; apply: (space: HouseholdSpace, args: A) => HouseholdSpace },
) {
  const client = useQueryClient();
  const errorText = useErrorText();
  const [error, setError] = useState<string | null>(null);
  const mutation = useMutation({
    mutationFn: fn,
    onMutate: async (args: A) => {
      setError(null);
      if (!optimistic) return;
      const key = homeKeys.space(optimistic.householdId);
      await client.cancelQueries({ queryKey: key });
      client.setQueryData<HouseholdSpace>(key, (space) => (space ? optimistic.apply(space, args) : space));
    },
    onError: (failure) => setError(errorText(failure)),
    onSettled: () => Promise.all(keys.map((queryKey) => client.invalidateQueries({ queryKey }))),
  });
  /** Resolves true on success; failures are shown through `error`, never thrown. */
  const run = (args: A) =>
    mutation.mutateAsync(args).then(
      () => true,
      () => false,
    );
  return { run, busy: mutation.isPending, error, clear: () => setError(null) };
}

/** The space with one list item replaced by `change` applied to it. */
export function withItem(space: HouseholdSpace, item: SharedItem, change: Partial<SharedItem>): HouseholdSpace {
  return {
    ...space,
    lists: space.lists.map((list) =>
      list.id === item.listId
        ? { ...list, items: list.items.map((entry) => (entry.id === item.id ? { ...entry, ...change } : entry)) }
        : list,
    ),
  };
}
