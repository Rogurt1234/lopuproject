import { Router } from 'express';
import { z } from 'zod';
import { connectCalendarInput } from '../api/managed-calendars.js';
import { calendarPatch } from '../api/calendar-types.js';
import { config } from '../config.js';
import { requireUser } from '../middleware/auth.js';
import { dataMeta } from '../lib/data.js';
import { calendarNow } from '../lib/time.js';
import { getPreferences } from '../services/preferences.js';
import {
  calendarChanged,
  connectIcs,
  connectionDto,
  deleteCalendar,
  initialCalendarRead,
  ownedCalendar,
  patchCalendar,
  testCalendar,
} from '../services/calendars/manage.js';
import { completeCalendarOAuth, startCalendarOAuth } from '../services/calendars/oauth.js';
import { accountCalendars, mergedAgenda, startsIn15Minutes } from '../services/calendars/agenda.js';

const id = z.string().regex(/^[A-Za-z0-9_-]{1,150}$/);
export const managedCalendarRouter = Router({ caseSensitive: true });

managedCalendarRouter.post('/me/calendars', requireUser, async (req, res) => {
  const input = connectCalendarInput.parse(req.body);
  if (input.source === 'ics') {
    const { source: _source, ...settings } = input;
    res.status(201).json({ kind: 'connected', ...(await connectIcs(req.user!.id, settings)) });
  } else {
    const { source, ...settings } = input;
    res.status(201).json({
      kind: 'authorization',
      ...(await startCalendarOAuth(req.user!.id, req.sessionId!, source, settings)),
    });
  }
});
managedCalendarRouter.get('/me/calendars/:id', requireUser, async (req, res) => {
  const row = await ownedCalendar(req.user!.id, id.parse(req.params.id));
  res.json({ connection: await connectionDto(row), ...dataMeta() });
});
managedCalendarRouter.patch('/me/calendars/:id', requireUser, async (req, res) => {
  res.json(
    await patchCalendar(req.user!.id, id.parse(req.params.id), calendarPatch.parse(req.body)),
  );
});
managedCalendarRouter.delete('/me/calendars/:id', requireUser, async (req, res) => {
  await deleteCalendar(req.user!.id, id.parse(req.params.id));
  res.status(204).end();
});
managedCalendarRouter.post('/me/calendars/:id/test', requireUser, async (req, res) => {
  res.json(await testCalendar(req.user!.id, id.parse(req.params.id)));
});
managedCalendarRouter.get('/me/agenda/next', requireUser, async (req, res) => {
  const ownerId = req.user!.id;
  const prefs = await getPreferences(ownerId);
  const now = calendarNow().setZone(prefs.location.timezone);
  const agenda = await mergedAgenda(
    ownerId,
    {
      days: 1,
      from: now.toISODate()!,
      to: now.plus({ days: 61 }).toISODate()!,
    },
    () => accountCalendars(ownerId),
    false,
    true,
  );
  const event = agenda.items.find((item) => Date.parse(item.to) > now.toMillis()) ?? null;
  res.json({
    event,
    startsWithin15Minutes: startsIn15Minutes(event, now.toMillis()),
    updatedAt: agenda.updatedAt,
    stale: agenda.stale,
  });
});
managedCalendarRouter.get('/me/calendars/oauth/google/callback', requireUser, async (req, res) => {
  const redirect = new URL('/seaded/kalender', config.PUBLIC_APP_URL);
  res.set({ 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' });
  const query = z
    .object({
      code: z.string().min(1).max(4096),
      state: z.string().regex(/^[a-f0-9]{64}$/),
    })
    .safeParse(req.query);
  if (req.query.error || !query.success) {
    redirect.searchParams.set('connection', 'cancelled');
  } else {
    try {
      const { code, state } = query.data;
      const row = await completeCalendarOAuth(req.user!.id, req.sessionId!, 'google', code, state);
      await initialCalendarRead(row);
      await calendarChanged(row);
      redirect.searchParams.set('connection', 'connected');
    } catch {
      redirect.searchParams.set('connection', 'failed');
    }
  }
  res.redirect(302, redirect.href);
});
