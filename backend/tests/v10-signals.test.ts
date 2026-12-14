import { it, expect } from 'vitest';
import { nextMeeting } from '../src/services/signals/central-banks.js';
it('does not invent a future meeting from obsolete calendars or a non-policy meeting', () => {
  expect(
    nextMeeting(
      '<dt>17/12/2026</dt><dd>non-monetary policy meeting</dd>',
      'ecb',
      new Date('2026-12-01'),
    ),
  ).toBeNull();
  expect(nextMeeting('Next due: 17 December 2025', 'boe', new Date('2026-12-01'))).toBeNull();
  expect(nextMeeting('Unpublished', 'fed', new Date('2026-12-01'))).toBeNull();
});
