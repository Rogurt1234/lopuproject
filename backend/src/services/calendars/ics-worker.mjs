import { parentPort, workerData } from 'node:worker_threads';
import { createHash } from 'node:crypto';
import ICAL from 'ical.js';
import { DateTime } from 'luxon';
const fail = (code) => Object.assign(new Error(code), { code });
function parse() {
  const { text, from, to, timezone } = workerData;
  if (
    typeof text !== 'string' ||
    Buffer.byteLength(text) > 1000000 ||
    !DateTime.now().setZone(timezone).isValid
  )
    throw fail('CALENDAR_SOURCE_INVALID');
  const root = new ICAL.Component(ICAL.parse(text.replace(/^\uFEFF/, '')));
  if (root.name !== 'vcalendar') throw fail('CALENDAR_SOURCE_INVALID');
  const zones = root.getAllSubcomponents('vtimezone');
  if (zones.length > 32) throw fail('CALENDAR_TOO_COMPLEX');
  const custom = new Set();
  for (const zone of zones) {
    const id = zone.getFirstPropertyValue('tzid');
    if (typeof id !== 'string' || id.length > 200) throw fail('CALENDAR_SOURCE_INVALID');
    custom.add(id);
    ICAL.TimezoneService.register(zone);
  }
  const components = root.getAllSubcomponents('vevent');
  if (components.length > 5000) throw fail('CALENDAR_TOO_COMPLEX');
  const bases = new Map(),
    exceptions = new Map();
  for (const component of components) {
    const uid = component.getFirstPropertyValue('uid');
    if (typeof uid !== 'string' || !uid || uid.length > 1024) throw fail('CALENDAR_SOURCE_INVALID');
    if (component.hasProperty('recurrence-id')) {
      const list = exceptions.get(uid) ?? [];
      list.push(component);
      exceptions.set(uid, list);
      continue;
    }
    const previous = bases.get(uid);
    if (
      !previous ||
      Number(component.getFirstPropertyValue('sequence') ?? 0) >=
        Number(previous.getFirstPropertyValue('sequence') ?? 0)
    )
      bases.set(uid, component);
  }
  const fields = (time) => {
    time.toString();
    return {
      year: time.year,
      month: time.month,
      day: time.day,
      hour: time.isDate ? 0 : time.hour,
      minute: time.isDate ? 0 : time.minute,
      second: time.isDate ? 0 : time.second,
    };
  };
  const stamp = (time, component, end = false) => {
    const tzid =
      component.getFirstProperty(end ? 'dtend' : 'dtstart')?.getParameter('tzid') ??
      component.getFirstProperty('dtstart')?.getParameter('tzid');
    if (!time.isDate && (time.zone === ICAL.Timezone.utcTimezone || custom.has(tzid)))
      return time.toUnixTime() * 1000;
    const zone = time.isDate ? timezone : (tzid ?? timezone);
    const local = DateTime.fromObject(fields(time), { zone });
    if (!local.isValid) throw fail('CALENDAR_TIMEZONE_UNSUPPORTED');
    return Math.min(...local.getPossibleOffsets().map((t) => +t));
  };
  let iterations = 0,
    truncated = false;
  const events = [];
  const candidates = [
    ...bases,
    ...[...exceptions]
      .filter(([uid]) => !bases.has(uid))
      .flatMap(([uid, list]) => list.map((component) => [uid, component])),
  ];
  for (const [uid, component] of candidates) {
    if (component.getFirstPropertyValue('status') === 'CANCELLED') continue;
    const related = component.hasProperty('recurrence-id') ? [] : (exceptions.get(uid) ?? []);
    const event = new ICAL.Event(component, { exceptions: related }),
      iterator = event.isRecurring() ? event.iterator() : null;
    if (!event.startDate) throw fail('CALENDAR_SOURCE_INVALID');
    let movedBack = 0;
    for (const exception of related) {
      const e = new ICAL.Event(exception, { exceptions: [] });
      movedBack = Math.max(
        movedBack,
        stamp(e.recurrenceId, component) - stamp(e.startDate, exception),
      );
    }
    let occurrence;
    do {
      if (++iterations > 100000) throw fail('CALENDAR_TOO_COMPLEX');
      occurrence = iterator ? iterator.next() : event.startDate;
      if (!occurrence) break;
      if (stamp(occurrence, component) >= to + movedBack) break;
      const details = event.getOccurrenceDetails(occurrence),
        item = details.item,
        comp = item.component;
      if (comp.getFirstPropertyValue('status') === 'CANCELLED') continue;
      const begin = stamp(details.startDate, comp),
        end = stamp(details.endDate, comp, true);
      if (!Number.isFinite(begin) || !Number.isFinite(end) || end < begin)
        throw fail('CALENDAR_SOURCE_INVALID');
      if (begin >= to) continue;
      if (end > from || (begin === end && begin >= from)) {
        if (events.length >= 1000) {
          truncated = true;
          break;
        }
        const allDay = details.startDate.isDate,
          dateFrom = allDay ? details.startDate.toString() : null,
          dateTo = allDay ? details.endDate.toString() : null;
        events.push({
          uid,
          externalId: createHash('sha256')
            .update(uid + ':' + occurrence.toString())
            .digest('hex'),
          title: String(item.summary ?? '').slice(0, 200),
          description:
            typeof item.description === 'string' ? item.description.slice(0, 8000) : null,
          from: new Date(begin).toISOString(),
          to: new Date(end).toISOString(),
          allDay,
          dateFrom,
          dateTo,
          location: typeof item.location === 'string' ? item.location.slice(0, 500) : null,
          url:
            typeof comp.getFirstPropertyValue('url') === 'string'
              ? comp.getFirstPropertyValue('url').slice(0, 4096)
              : null,
        });
      }
    } while (iterator);
    if (truncated) break;
  }
  return { events, truncated };
}
try {
  parentPort.postMessage({ ok: true, ...parse() });
} catch (error) {
  parentPort.postMessage({
    ok: false,
    code: /^CALENDAR_[A-Z_]+$/.test(error?.code) ? error.code : 'CALENDAR_SOURCE_INVALID',
  });
}
