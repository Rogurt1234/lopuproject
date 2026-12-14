import { Router } from 'express';
import { z } from 'zod';
import type { Request } from 'express';
import { requireUser } from '../middleware/auth.js';
import { ownedDevice, requireDevice } from '../middleware/device.js';
import { agendaQuery, calendarSettingsSchema } from '../api/calendar-types.js';
import { dataMeta } from '../lib/data.js';
import {
  accountHouseholds,
  createHousehold,
  householdProfile,
  renameHousehold,
  deleteHousehold,
  transferHousehold,
  removeMember,
  linkHouseholdDevice,
  unlinkHouseholdDevice,
  validHouseholdDevice,
} from '../services/households/manage.js';
import {
  createInvite,
  listInvites,
  revokeInvite,
  acceptInvite,
} from '../services/households/invites.js';
import {
  saveList,
  deleteList,
  saveItem,
  deleteItem,
  saveNote,
  deleteNote,
} from '../services/households/content.js';
import {
  saveReminder,
  deleteReminder,
  readHouseholdNotice,
} from '../services/households/reminders.js';
import {
  householdSpace,
  displayHousehold,
  displayHouseholdAction,
} from '../services/households/space.js';
import {
  parcelCarriers,
  accountParcels,
  saveParcel,
  deleteParcel,
} from '../services/households/parcels.js';
import {
  calendarConnections,
  connectIcs,
  patchCalendar,
  deleteCalendar,
  createCalendarEvent,
  connectionDto,
  initialCalendarRead,
  calendarChanged,
  ownedCalendar,
} from '../services/calendars/manage.js';
import { startCalendarOAuth, completeCalendarOAuth } from '../services/calendars/oauth.js';
import { accountCalendars, displayCalendars, mergedAgenda } from '../services/calendars/agenda.js';
const identifier = z.string().min(1).max(150),
  param = (req: Request, key = 'id') => identifier.parse(req.params[key]),
  provider = (req: Request) => z.enum(['google', 'outlook']).parse(req.params.provider);
export const householdRouter = Router({ caseSensitive: true });
for (const path of [
  '/me/calendars',
  '/me/agenda',
  '/me/households',
  '/me/household-invites',
  '/me/parcels',
  '/households',
])
  householdRouter.use(path, requireUser);
householdRouter.get('/me/calendars/connections', async (req, res) =>
  res.json(await calendarConnections(req.user!.id)),
);
householdRouter.post('/me/calendars/ics', async (req, res) =>
  res.status(201).json(await connectIcs(req.user!.id, req.body)),
);
householdRouter.post('/me/calendars/oauth/:provider/start', async (req, res) =>
  res.json(
    await startCalendarOAuth(
      req.user!.id,
      req.sessionId!,
      provider(req),
      calendarSettingsSchema.parse(req.body),
    ),
  ),
);
householdRouter.post('/me/calendars/oauth/:provider/complete', async (req, res) => {
  const row = await completeCalendarOAuth(
    req.user!.id,
    req.sessionId!,
    provider(req),
    String(req.body.code),
    String(req.body.state),
  );
  await initialCalendarRead(row);
  await calendarChanged(row);
  res.json({
    connection: await connectionDto(await ownedCalendar(req.user!.id, row.id)),
    ...dataMeta(),
  });
});
householdRouter.patch('/me/calendars/connections/:id', async (req, res) =>
  res.json(await patchCalendar(req.user!.id, param(req), req.body)),
);
householdRouter.delete('/me/calendars/connections/:id', async (req, res) => {
  await deleteCalendar(req.user!.id, param(req));
  res.sendStatus(204);
});
householdRouter.get('/me/agenda', async (req, res) =>
  res.json(
    await mergedAgenda(req.user!.id, agendaQuery.parse(req.query), () =>
      accountCalendars(req.user!.id),
    ),
  ),
);
householdRouter.post('/me/calendars/connections/:id/events', async (req, res) =>
  res.status(201).json(await createCalendarEvent(req.user!.id, param(req), req.body)),
);
householdRouter.get('/me/households', async (req, res) =>
  res.json(await accountHouseholds(req.user!.id)),
);
householdRouter.post('/me/households', async (req, res) =>
  res.status(201).json(await createHousehold(req.user!.id, req.body)),
);
householdRouter.get('/households/:id', async (req, res) =>
  res.json(await householdProfile(req.user!.id, param(req))),
);
householdRouter.patch('/households/:id', async (req, res) =>
  res.json(await renameHousehold(req.user!.id, param(req), req.body)),
);
householdRouter.delete('/households/:id', async (req, res) => {
  await deleteHousehold(req.user!.id, param(req));
  res.sendStatus(204);
});
householdRouter.post('/households/:id/transfer', async (req, res) =>
  res.json(await transferHousehold(req.user!.id, param(req), identifier.parse(req.body.userId))),
);
householdRouter.get('/households/:id/invites', async (req, res) =>
  res.json(await listInvites(req.user!.id, param(req))),
);
householdRouter.post('/households/:id/invites', async (req, res) =>
  res.status(202).json(await createInvite(req.user!.id, param(req), String(req.body.email))),
);
householdRouter.delete('/households/:id/invites/:inviteId', async (req, res) => {
  await revokeInvite(req.user!.id, param(req), param(req, 'inviteId'));
  res.sendStatus(204);
});
householdRouter.post('/me/household-invites/accept', async (req, res) =>
  res.json(await acceptInvite(req.user!.id, String(req.body.token))),
);
householdRouter.delete('/households/:id/members/:userId', async (req, res) => {
  await removeMember(req.user!.id, param(req), param(req, 'userId'));
  res.sendStatus(204);
});
householdRouter.put('/households/:id/devices/:deviceId', async (req, res) =>
  res.json(await linkHouseholdDevice(req.user!.id, param(req), param(req, 'deviceId'))),
);
householdRouter.delete('/households/:id/devices/:deviceId', async (req, res) => {
  await unlinkHouseholdDevice(req.user!.id, param(req), param(req, 'deviceId'));
  res.sendStatus(204);
});
householdRouter.get('/households/:id/space', async (req, res) =>
  res.json(await householdSpace(req.user!.id, param(req))),
);
householdRouter.post('/households/:id/lists', async (req, res) =>
  res.status(201).json(await saveList(req.user!.id, param(req), req.body)),
);
householdRouter.patch('/households/:id/lists/:listId', async (req, res) =>
  res.json(await saveList(req.user!.id, param(req), req.body, param(req, 'listId'))),
);
householdRouter.delete('/households/:id/lists/:listId', async (req, res) => {
  await deleteList(req.user!.id, param(req), param(req, 'listId'));
  res.sendStatus(204);
});
householdRouter.post('/households/:id/lists/:listId/items', async (req, res) =>
  res.status(201).json(await saveItem(req.user!.id, param(req), param(req, 'listId'), req.body)),
);
householdRouter.patch('/households/:id/lists/:listId/items/:itemId', async (req, res) =>
  res.json(
    await saveItem(req.user!.id, param(req), param(req, 'listId'), req.body, param(req, 'itemId')),
  ),
);
householdRouter.delete('/households/:id/lists/:listId/items/:itemId', async (req, res) => {
  await deleteItem(req.user!.id, param(req), param(req, 'listId'), param(req, 'itemId'));
  res.sendStatus(204);
});
householdRouter.post('/households/:id/notes', async (req, res) =>
  res.status(201).json(await saveNote(req.user!.id, param(req), req.body)),
);
householdRouter.patch('/households/:id/notes/:noteId', async (req, res) =>
  res.json(await saveNote(req.user!.id, param(req), req.body, param(req, 'noteId'))),
);
householdRouter.delete('/households/:id/notes/:noteId', async (req, res) => {
  await deleteNote(req.user!.id, param(req), param(req, 'noteId'));
  res.sendStatus(204);
});
householdRouter.post('/households/:id/reminders', async (req, res) =>
  res.status(201).json(await saveReminder(req.user!.id, param(req), req.body)),
);
householdRouter.patch('/households/:id/reminders/:reminderId', async (req, res) =>
  res.json(await saveReminder(req.user!.id, param(req), req.body, param(req, 'reminderId'))),
);
householdRouter.delete('/households/:id/reminders/:reminderId', async (req, res) => {
  await deleteReminder(req.user!.id, param(req), param(req, 'reminderId'));
  res.sendStatus(204);
});
householdRouter.post('/households/:id/notices/:noticeId/read', async (req, res) => {
  await readHouseholdNotice(req.user!.id, param(req), param(req, 'noticeId'));
  res.sendStatus(204);
});
householdRouter.get('/parcels/carriers', (_req, res) =>
  res.json({ carriers: parcelCarriers, ...dataMeta() }),
);
householdRouter.get('/me/parcels', async (req, res) =>
  res.json(await accountParcels(req.user!.id)),
);
householdRouter.post('/me/parcels', async (req, res) =>
  res.status(201).json(await saveParcel(req.user!.id, req.body)),
);
householdRouter.delete('/me/parcels/:id', async (req, res) => {
  await deleteParcel(req.user!.id, param(req));
  res.sendStatus(204);
});
householdRouter.get('/devices/:id/household', requireDevice, async (req, res) =>
  res.json(await displayHousehold(await ownedDevice(req, param(req)))),
);
householdRouter.get('/devices/:id/agenda', requireDevice, async (req, res) => {
  const device = await ownedDevice(req, param(req)),
    userId = validHouseholdDevice(device);
  res.json(
    await mergedAgenda(userId, agendaQuery.parse(req.query), () => displayCalendars(device), true),
  );
});
householdRouter.post('/devices/:id/household/actions', requireDevice, async (req, res) =>
  res.json(await displayHouseholdAction(await ownedDevice(req, param(req)), req.body)),
);
