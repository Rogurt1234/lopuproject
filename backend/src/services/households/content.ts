import { z } from 'zod';
import { AppError } from '../../lib/errors.js';
import { dataMeta } from '../../lib/data.js';
import {
  listInput,
  listPatch,
  itemInput,
  itemPatch,
  noteInput,
  notePatch,
} from '../../api/household-types.js';
import { householdWrite } from './access.js';
import { listDto, itemDto, noteDto } from './dto.js';
import { householdChanged } from './stream.js';
const missing = () => new AppError(404, 'HOUSEHOLD_CONTENT_NOT_FOUND', 'Shared content not found.');
const conflict = () =>
  new AppError(409, 'VERSION_CONFLICT', 'This entry changed; reload it before retrying.');
export async function saveList(
  userId: string,
  householdId: string,
  input: z.input<typeof listInput> | z.input<typeof listPatch>,
  id?: string,
) {
  const row = await householdWrite(userId, householdId, false, async (tx) => {
    if (!id) {
      const body = listInput.parse(input);
      if ((await tx.sharedList.count({ where: { householdId } })) >= 10)
        throw new AppError(409, 'HOUSEHOLD_LIMIT', 'A shared space supports ten lists.');
      return tx.sharedList.create({
        data: { ...body, householdId, authorId: userId },
        include: { items: true },
      });
    }
    const body = listPatch.parse(input);
    if (!(await tx.sharedList.findFirst({ where: { id, householdId } }))) throw missing();
    if (
      !(
        await tx.sharedList.updateMany({
          where: { id, householdId, version: body.version },
          data: { name: body.name, version: { increment: 1 } },
        })
      ).count
    )
      throw conflict();
    return tx.sharedList.findUniqueOrThrow({
      where: { id },
      include: { items: { orderBy: { createdAt: 'asc' } } },
    });
  });
  await householdChanged(householdId, 'list', row.id);
  return { list: listDto(row), ...dataMeta() };
}
export async function deleteList(userId: string, householdId: string, id: string) {
  await householdWrite(userId, householdId, false, async (tx) => {
    if (!(await tx.sharedList.deleteMany({ where: { id, householdId } })).count) throw missing();
  });
  await householdChanged(householdId, 'list', id);
}
export async function saveItem(
  userId: string,
  householdId: string,
  listId: string,
  input: z.input<typeof itemInput> | z.input<typeof itemPatch>,
  id?: string,
) {
  const row = await householdWrite(userId, householdId, false, async (tx) => {
    if (!(await tx.sharedList.findFirst({ where: { id: listId, householdId } }))) throw missing();
    if (!id) {
      const body = itemInput.parse(input);
      if ((await tx.sharedItem.count({ where: { listId } })) >= 100)
        throw new AppError(409, 'HOUSEHOLD_LIMIT', 'A list supports 100 items.');
      return tx.sharedItem.create({ data: { ...body, listId, authorId: userId } });
    }
    const { version, ...body } = itemPatch.parse(input);
    if (!(await tx.sharedItem.findFirst({ where: { id, listId } }))) throw missing();
    if (
      !(
        await tx.sharedItem.updateMany({
          where: { id, listId, version },
          data: { ...body, version: { increment: 1 } },
        })
      ).count
    )
      throw conflict();
    return tx.sharedItem.findUniqueOrThrow({ where: { id } });
  });
  await householdChanged(householdId, 'item', row.id);
  return { item: itemDto(row), ...dataMeta() };
}
export async function deleteItem(userId: string, householdId: string, listId: string, id: string) {
  await householdWrite(userId, householdId, false, async (tx) => {
    if (!(await tx.sharedItem.deleteMany({ where: { id, listId, list: { householdId } } })).count)
      throw missing();
  });
  await householdChanged(householdId, 'item', id);
}
export async function saveNote(
  userId: string,
  householdId: string,
  input: z.input<typeof noteInput> | z.input<typeof notePatch>,
  id?: string,
) {
  const row = await householdWrite(userId, householdId, false, async (tx) => {
    if (!id) {
      const body = noteInput.parse(input);
      if ((await tx.householdNote.count({ where: { householdId } })) >= 50)
        throw new AppError(409, 'HOUSEHOLD_LIMIT', 'A shared space supports 50 notes.');
      return tx.householdNote.create({ data: { ...body, householdId, authorId: userId } });
    }
    const { version, ...body } = notePatch.parse(input);
    if (!(await tx.householdNote.findFirst({ where: { id, householdId } }))) throw missing();
    if (
      !(
        await tx.householdNote.updateMany({
          where: { id, householdId, version },
          data: { ...body, version: { increment: 1 } },
        })
      ).count
    )
      throw conflict();
    return tx.householdNote.findUniqueOrThrow({ where: { id } });
  });
  await householdChanged(householdId, 'note', row.id);
  return { note: noteDto(row), ...dataMeta() };
}
export async function deleteNote(userId: string, householdId: string, id: string) {
  await householdWrite(userId, householdId, false, async (tx) => {
    if (!(await tx.householdNote.deleteMany({ where: { id, householdId } })).count) throw missing();
  });
  await householdChanged(householdId, 'note', id);
}
