import { describe, expect, it } from 'vitest';
import { checkLink } from './CalendarConnect';

describe('pasted calendar link', () => {
  it('needs https or webcal', () => {
    expect(checkLink('http://example.com/cal.ics').kind).toBe('scheme');
    expect(checkLink('webcal://example.com/cal.ics').kind).toBe('looks-right');
  });

  it("recognises a Google calendar web page that is not its iCal address", () => {
    expect(checkLink('https://calendar.google.com/calendar/u/0/r').kind).toBe('webpage');
    expect(checkLink('https://calendar.google.com/calendar/embed?src=abc').kind).toBe('webpage');
  });

  it('accepts the secret iCal address and leaves other links to the test', () => {
    expect(checkLink(' https://calendar.google.com/calendar/ical/a%40gmail.com/private-123/basic.ics ').kind).toBe('looks-right');
    expect(checkLink('https://example.com/feed').kind).toBe('unknown');
    expect(checkLink('   ').kind).toBe('empty');
  });
});
