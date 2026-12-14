import { db } from '../db/client.js';
import type { SearchResult } from '../api/search-result-types.js';
export const HOUSEHOLD_SCAN_LIMIT = 500;
export async function searchMemberships(userId?: string) {
  return userId
    ? db.householdMember.findMany({
        where: { userId, household: { origin: 'real' } },
        select: { householdId: true, joinedAt: true },
        orderBy: { householdId: 'asc' },
      })
    : [];
}
export async function householdSearchEntries(householdIds: string[]) {
  if (!householdIds.length) return [];
  const where = { householdId: { in: householdIds } },
    take = HOUSEHOLD_SCAN_LIMIT;
  const [lists, items, notes, reminders] = await Promise.all([
    db.sharedList.findMany({
      where,
      take,
      orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
      select: { id: true, householdId: true, name: true },
    }),
    db.sharedItem.findMany({
      where: { list: where },
      take,
      orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
      select: { id: true, listId: true, text: true, list: { select: { householdId: true } } },
    }),
    db.householdNote.findMany({
      where,
      take,
      orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
      select: { id: true, householdId: true, text: true },
    }),
    db.householdReminder.findMany({
      where,
      take,
      orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
      select: { id: true, householdId: true, title: true },
    }),
  ]);
  const make = (
    resource: 'list' | 'item' | 'note' | 'reminder',
    id: string,
    householdId: string,
    title: string,
    listId: string | null = null,
  ): { hit: SearchResult; terms: string[] } => ({
    hit: {
      id: 'household:' + resource + ':' + id,
      type: 'household',
      title: title.slice(0, 1000),
      description: null,
      capability: null,
      requiresLogin: true,
      target: { kind: 'household', householdId, resource, id, listId },
    },
    terms: [title],
  });
  return [
    ...lists.map((row) => make('list', row.id, row.householdId, row.name)),
    ...items.map((row) => make('item', row.id, row.list.householdId, row.text, row.listId)),
    ...notes.map((row) => make('note', row.id, row.householdId, row.text)),
    ...reminders.map((row) => make('reminder', row.id, row.householdId, row.title)),
  ];
}
