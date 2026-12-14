import type { Device } from '@prisma/client';
import { db } from '../../db/client.js';
import { dataMeta, dataOrigin } from '../../lib/data.js';
import { AppError } from '../../lib/errors.js';
import { screenActionSchema } from '../../api/household-types.js';
import { householdMember, deviceHousehold } from './access.js';
import { householdDto, listDto, noteDto, reminderDto, noticeDto } from './dto.js';
import { parcelDto } from './parcels.js';
import { saveItem, deleteItem, saveNote, deleteNote } from './content.js';
import { readHouseholdNotice } from './reminders.js';
export async function householdSpace(userId: string, id: string) {
  const household = await householdMember(userId, id),
    [lists, notes, reminders, notices, parcels] = await Promise.all([
      db.sharedList.findMany({
        where: { householdId: id },
        include: { items: { orderBy: { createdAt: 'asc' } } },
        orderBy: { createdAt: 'asc' },
      }),
      db.householdNote.findMany({
        where: { householdId: id },
        orderBy: [{ pinned: 'desc' }, { createdAt: 'desc' }],
      }),
      db.householdReminder.findMany({ where: { householdId: id }, orderBy: { createdAt: 'desc' } }),
      db.householdNotice.findMany({
        where: { householdId: id, createdAt: { gte: new Date(Date.now() - 30 * 86400000) } },
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
      db.parcelBookmark.findMany({
        where: { householdId: id, ...dataOrigin() },
        orderBy: { createdAt: 'desc' },
        take: 1000,
      }),
    ]);
  await householdMember(userId, id);
  return {
    household: householdDto(household, userId),
    lists: lists.map(listDto),
    notes: notes.map(noteDto),
    reminders: reminders.map(reminderDto),
    notices: notices.map(noticeDto),
    parcels: parcels.map(parcelDto),
    ...dataMeta(),
  };
}
export async function displayHousehold(device: Device) {
  const binding = await deviceHousehold(device);
  if (!binding || !device.ownerId)
    return {
      household: null,
      lists: [],
      notes: [],
      reminders: [],
      notices: [],
      parcels: [],
      ...dataMeta(),
    };
  return householdSpace(device.ownerId, binding.householdId);
}
export async function displayHouseholdAction(device: Device, input: unknown) {
  const action = screenActionSchema.parse(input),
    binding = await deviceHousehold(device);
  if (!binding || !device.ownerId)
    throw new AppError(
      403,
      'DEVICE_HOUSEHOLD_REQUIRED',
      'Attach this device to a shared space first.',
    );
  const userId = device.ownerId,
    householdId = binding.householdId;
  if (action.kind === 'item.create' || action.kind === 'item.update') {
    const body =
      action.kind === 'item.create'
        ? { text: action.text, quantity: action.quantity }
        : {
            text: action.text,
            quantity: action.quantity,
            done: action.done,
            version: action.version,
          };
    const result = await saveItem(
      userId,
      householdId,
      action.listId,
      body,
      action.kind === 'item.update' ? action.itemId : undefined,
    );
    return {
      resource: 'item' as const,
      id: result.item.id,
      version: result.item.version,
      ...dataMeta(),
    };
  }
  if (action.kind === 'item.delete') {
    await deleteItem(userId, householdId, action.listId, action.itemId);
    return { resource: 'item' as const, id: action.itemId, version: null, ...dataMeta() };
  }
  if (action.kind === 'note.create' || action.kind === 'note.update') {
    const body =
      action.kind === 'note.create'
        ? { text: action.text, pinned: action.pinned }
        : { text: action.text, pinned: action.pinned, version: action.version };
    const result = await saveNote(
      userId,
      householdId,
      body,
      action.kind === 'note.update' ? action.noteId : undefined,
    );
    return {
      resource: 'note' as const,
      id: result.note.id,
      version: result.note.version,
      ...dataMeta(),
    };
  }
  if (action.kind === 'note.delete') {
    await deleteNote(userId, householdId, action.noteId);
    return { resource: 'note' as const, id: action.noteId, version: null, ...dataMeta() };
  }
  await readHouseholdNotice(userId, householdId, action.noticeId);
  return { resource: 'notice' as const, id: action.noticeId, version: null, ...dataMeta() };
}
