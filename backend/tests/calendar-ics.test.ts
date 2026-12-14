import { it, expect } from 'vitest';
import { parseIcs } from '../src/services/calendars/ics.js';
const calendar = (events: string, zone = '') =>
  'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Hommik tests//EN\r\n' +
  zone +
  events +
  'END:VCALENDAR\r\n';
const event = (lines: string) =>
  'BEGIN:VEVENT\r\n' + lines.replaceAll('\n', '\r\n') + '\r\nEND:VEVENT\r\n';
const range = (
  text: string,
  from = '2026-12-01T00:00:00Z',
  to = '2026-12-08T00:00:00Z',
  zone = 'Europe/Tallinn',
) => parseIcs(text, new Date(from), new Date(to), zone);
it('parses timed UTC data, strips HTML, and never exposes executable URLs', async () => {
  const result = await range(
    calendar(
      event(
        'UID:meeting\nDTSTART:20261201T120000Z\nDTEND:20261201T130000Z\nSUMMARY:<b>Koosolek</b>\nDESCRIPTION:<script>secret()</script>Tavaline tekst\nURL:javascript:alert(1)',
      ),
    ),
  );
  expect(result.events).toHaveLength(1);
  expect(result.events[0]).toMatchObject({
    title: 'Koosolek',
    description: 'Tavaline tekst',
    url: null,
    from: '2026-12-01T12:00:00.000Z',
    to: '2026-12-01T13:00:00.000Z',
    dateFrom: null,
    allDay: false,
  });
});
it('retains all-day dates in the viewing timezone, including implicit DTEND', async () => {
  const result = await range(
    calendar(event('UID:day\nDTSTART;VALUE=DATE:20261202\nSUMMARY:Tähtpäev')),
  );
  expect(result.events[0]).toMatchObject({
    allDay: true,
    dateFrom: '2026-12-02',
    dateTo: '2026-12-03',
    from: '2026-12-01T22:00:00.000Z',
    to: '2026-12-02T22:00:00.000Z',
  });
});
it('expands local recurring times across DST without shifting the wall clock', async () => {
  const result = await range(
    calendar(
      event(
        'UID:daily\nDTSTART;TZID=Europe/Tallinn:20270327T090000\nDTEND;TZID=Europe/Tallinn:20270327T100000\nRRULE:FREQ=DAILY;COUNT=3\nSUMMARY:Hommik',
      ),
    ),
    '2027-03-26T00:00:00Z',
    '2027-03-31T00:00:00Z',
  );
  expect(result.events.map((e) => e.from)).toEqual([
    '2027-03-27T07:00:00.000Z',
    '2027-03-28T06:00:00.000Z',
    '2027-03-29T06:00:00.000Z',
  ]);
});
it('applies EXDATE and cancellations without mixing exceptions from another UID', async () => {
  const text = calendar(
    event(
      'UID:daily\nDTSTART:20261201T100000Z\nDTEND:20261201T110000Z\nRRULE:FREQ=DAILY;COUNT=4\nEXDATE:20261202T100000Z\nSUMMARY:Daily',
    ) +
      event(
        'UID:daily\nRECURRENCE-ID:20261203T100000Z\nDTSTART:20261203T100000Z\nDTEND:20261203T110000Z\nSTATUS:CANCELLED',
      ) +
      event(
        'UID:other\nDTSTART:20261201T100000Z\nDTEND:20261201T110000Z\nRRULE:FREQ=DAILY;COUNT=3\nSUMMARY:Other',
      ),
  );
  const result = await range(text);
  expect(result.events.filter((e) => e.uid === 'daily').map((e) => e.from)).toEqual([
    '2026-12-01T10:00:00.000Z',
    '2026-12-04T10:00:00.000Z',
  ]);
  expect(result.events.filter((e) => e.uid === 'other')).toHaveLength(3);
});
it('keeps later occurrences when an early exception moves beyond the requested week', async () => {
  const text = calendar(
    event(
      'UID:move\nDTSTART:20261201T100000Z\nDTEND:20261201T110000Z\nRRULE:FREQ=DAILY;COUNT=4\nSUMMARY:Normal',
    ) +
      event(
        'UID:move\nRECURRENCE-ID:20261202T100000Z\nDTSTART:20261220T100000Z\nDTEND:20261220T110000Z\nSUMMARY:Moved',
      ),
  );
  const result = await range(text);
  expect(result.events.map((e) => e.from)).toEqual([
    '2026-12-01T10:00:00.000Z',
    '2026-12-03T10:00:00.000Z',
    '2026-12-04T10:00:00.000Z',
  ]);
});
it('finds an exception moved back into the requested week from a later recurrence', async () => {
  const text = calendar(
    event(
      'UID:back\nDTSTART:20261201T100000Z\nDTEND:20261201T110000Z\nRRULE:FREQ=DAILY;COUNT=15\nSUMMARY:Normal',
    ) +
      event(
        'UID:back\nRECURRENCE-ID:20261212T100000Z\nDTSTART:20261202T120000Z\nDTEND:20261202T130000Z\nSUMMARY:Moved back',
      ),
  );
  const result = await range(text);
  expect(
    result.events.some((e) => e.title === 'Moved back' && e.from === '2026-12-02T12:00:00.000Z'),
  ).toBe(true);
});
it('retains standalone expanded exceptions when a publisher omits their parent series', async () => {
  const result = await range(
    calendar(
      event(
        'UID:standalone\nRECURRENCE-ID:20261202T100000Z\nDTSTART:20261202T120000Z\nDTEND:20261202T130000Z\nSUMMARY:Exception',
      ),
    ),
  );
  expect(result.events).toHaveLength(1);
});
it('handles folding, escaped values and a UTF-8 BOM', async () => {
  const text =
    '\uFEFF' +
    calendar(
      event(
        'UID:fold\nDTSTART:20261201T100000Z\nDTEND:20261201T110000Z\nSUMMARY:Pikk\n  pealkiri\nLOCATION:Tallinn\\, Eesti',
      ),
    );
  const result = await range(text);
  expect(result.events[0]?.title).toBe('Pikk pealkiri');
  expect(result.events[0]?.location).toBe('Tallinn, Eesti');
});
it('isolates custom timezone definitions and rejects undeclared unknown timezones', async () => {
  const zone =
      'BEGIN:VTIMEZONE\r\nTZID:Hommik/Custom\r\nBEGIN:STANDARD\r\nDTSTART:19700101T000000\r\nTZOFFSETFROM:+0230\r\nTZOFFSETTO:+0230\r\nEND:STANDARD\r\nEND:VTIMEZONE\r\n',
    meeting = event(
      'UID:zone\nDTSTART;TZID=Hommik/Custom:20261201T100000\nDTEND;TZID=Hommik/Custom:20261201T110000\nSUMMARY:Custom',
    );
  expect((await range(calendar(meeting, zone))).events[0]?.from).toBe('2026-12-01T07:30:00.000Z');
  await expect(range(calendar(meeting))).rejects.toMatchObject({
    code: 'CALENDAR_TIMEZONE_UNSUPPORTED',
  });
});
it('rejects invalid input and oversized feeds without unbounded parsing', async () => {
  await expect(range('not a calendar')).rejects.toMatchObject({ code: 'CALENDAR_SOURCE_INVALID' });
  await expect(range('x'.repeat(5000001))).rejects.toMatchObject({ code: 'CALENDAR_TOO_LARGE' });
  await expect(
    range(calendar(event('UID:bad\nDTSTART:20261202T100000Z\nDTEND:20261201T100000Z'))),
  ).rejects.toMatchObject({ code: 'CALENDAR_SOURCE_INVALID' });
});
it('bounds recurrence work and keeps the parser available after a rejected feed', async () => {
  const before = Date.now();
  await expect(
    range(
      calendar(
        event(
          'UID:bomb\nDTSTART:19000101T000000Z\nDURATION:PT1S\nRRULE:FREQ=SECONDLY;COUNT=999999999\nSUMMARY:Bomb',
        ),
      ),
    ),
  ).rejects.toMatchObject({ code: 'CALENDAR_TOO_COMPLEX' });
  expect(Date.now() - before).toBeLessThan(4000);
  expect((await range(calendar(''))).events).toEqual([]);
});
it('caps concurrent parser work and its waiting queue', async () => {
  const settled = await Promise.allSettled(Array.from({ length: 11 }, () => range(calendar(''))));
  expect(settled.filter((r) => r.status === 'fulfilled')).toHaveLength(10);
  const rejected = settled.find((r) => r.status === 'rejected');
  expect(rejected?.status === 'rejected' && rejected.reason.code).toBe('CALENDAR_BUSY');
});
