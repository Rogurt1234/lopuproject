import * as op from '@hommik/api-client';
import { hommik as c } from './client';

/* v8 phase 3: household space, shared lists/notes/reminders and parcel bookmarks (calendars: api/calendars.ts). */

type Body<R extends { body?: unknown }> = NonNullable<R['body']>;

export type HouseholdSpace = op.GetApiV1HouseholdsByIdSpaceResponse;
export type HouseholdDetail = op.GetApiV1HouseholdsByIdResponse;
export type Household = HouseholdDetail['household'];
export type Role = Household['role'];
export type HouseholdMember = HouseholdDetail['members'][number];
export type HouseholdDevice = HouseholdDetail['devices'][number];
export type HouseholdInvite = op.GetApiV1HouseholdsByIdInvitesResponse['invites'][number];
export type SharedList = HouseholdSpace['lists'][number];
export type SharedItem = SharedList['items'][number];
export type ListKind = SharedList['kind'];
export type HouseholdNote = HouseholdSpace['notes'][number];
export type HouseholdReminder = HouseholdSpace['reminders'][number];
export type ReminderSchedule = HouseholdReminder['schedule'];
export type Repeat = ReminderSchedule['repeat'];
export type HouseholdNotice = HouseholdSpace['notices'][number];
export type ParcelBookmark = op.GetApiV1MeParcelsResponse['items'][number];
export type Carrier = ParcelBookmark['carrier'];

const id = (value: string) => ({ params: { path: { id: value } } });

export const household = {
  mine: () => op.getApiV1MeHouseholds(c),
  create: (name: string) => op.postApiV1MeHouseholds(c, { body: { name } }),
  detail: (householdId: string) => op.getApiV1HouseholdsById(c, id(householdId)),
  space: (householdId: string) => op.getApiV1HouseholdsByIdSpace(c, id(householdId)),
  invites: (householdId: string) => op.getApiV1HouseholdsByIdInvites(c, id(householdId)),
  invite: (householdId: string, email: string) =>
    op.postApiV1HouseholdsByIdInvites(c, { ...id(householdId), body: { email } }),
  revokeInvite: (householdId: string, inviteId: string) =>
    op.deleteApiV1HouseholdsByIdInvitesByInviteId(c, { params: { path: { id: householdId, inviteId } } }),
  removeMember: (householdId: string, userId: string) =>
    op.deleteApiV1HouseholdsByIdMembersByUserId(c, { params: { path: { id: householdId, userId } } }),
  acceptInvite: (token: string) => op.postApiV1MeHouseholdInvitesAccept(c, { body: { token } }),

  createList: (householdId: string, name: string, kind: ListKind) =>
    op.postApiV1HouseholdsByIdLists(c, { ...id(householdId), body: { name, kind } }),
  deleteList: (householdId: string, listId: string) =>
    op.deleteApiV1HouseholdsByIdListsByListId(c, { params: { path: { id: householdId, listId } } }),
  addItem: (householdId: string, listId: string, text: string, quantity?: string) =>
    op.postApiV1HouseholdsByIdListsByListIdItems(c, {
      params: { path: { id: householdId, listId } },
      body: quantity ? { text, quantity } : { text },
    }),
  updateItem: (householdId: string, item: SharedItem, change: { done?: boolean; text?: string }) =>
    op.patchApiV1HouseholdsByIdListsByListIdItemsByItemId(c, {
      params: { path: { id: householdId, listId: item.listId, itemId: item.id } },
      body: { version: item.version, ...change },
    }),
  deleteItem: (householdId: string, item: SharedItem) =>
    op.deleteApiV1HouseholdsByIdListsByListIdItemsByItemId(c, {
      params: { path: { id: householdId, listId: item.listId, itemId: item.id } },
    }),

  addNote: (householdId: string, text: string) => op.postApiV1HouseholdsByIdNotes(c, { ...id(householdId), body: { text, pinned: false } }),
  updateNote: (householdId: string, note: HouseholdNote, change: { pinned?: boolean; text?: string }) =>
    op.patchApiV1HouseholdsByIdNotesByNoteId(c, {
      params: { path: { id: householdId, noteId: note.id } },
      body: { version: note.version, ...change },
    }),
  deleteNote: (householdId: string, noteId: string) =>
    op.deleteApiV1HouseholdsByIdNotesByNoteId(c, { params: { path: { id: householdId, noteId } } }),

  addReminder: (householdId: string, title: string, schedule: ReminderSchedule) =>
    op.postApiV1HouseholdsByIdReminders(c, { ...id(householdId), body: { title, schedule, enabled: true } }),
  updateReminder: (householdId: string, reminder: HouseholdReminder, change: { enabled?: boolean }) =>
    op.patchApiV1HouseholdsByIdRemindersByReminderId(c, {
      params: { path: { id: householdId, reminderId: reminder.id } },
      body: { version: reminder.version, ...change },
    }),
  deleteReminder: (householdId: string, reminderId: string) =>
    op.deleteApiV1HouseholdsByIdRemindersByReminderId(c, { params: { path: { id: householdId, reminderId } } }),
  readNotice: (householdId: string, noticeId: string) =>
    op.postApiV1HouseholdsByIdNoticesByNoticeIdRead(c, { params: { path: { id: householdId, noticeId } }, body: {} }),

  carriers: () => op.getApiV1ParcelsCarriers(c),
  parcels: () => op.getApiV1MeParcels(c),
  addParcel: (body: Body<op.PostApiV1MeParcelsRequest>) => op.postApiV1MeParcels(c, { body }),
  deleteParcel: (parcelId: string) => op.deleteApiV1MeParcelsById(c, id(parcelId)),

};
