import { describe, expect, it } from '@jest/globals';

import { addDays, dayTitle, daysBefore, toDayPhrase } from '../date';

// A Sunday.
const today = '2026-12-27';

describe('a day’s name on the main screen', () => {
  it('today, yesterday, the weekday, then the date', () => {
    expect([0, 1, 2, 6, 7, 30].map((n) => dayTitle(addDays(today, -n), today))).toEqual([
      'Today',
      'Yesterday',
      'Friday',
      'Monday',
      'Dec 20',
      'Nov 27',
    ]);
  });

  it('reads right after "Add to"', () => {
    expect([0, 1, 2, 7].map((n) => toDayPhrase(addDays(today, -n), today))).toEqual([
      'today',
      'yesterday',
      'Friday',
      'Dec 20',
    ]);
  });

  it('adds the year close to a year back', () => {
    expect(dayTitle('2025-12-31', '2026-01-10')).toBe('Dec 31');
    expect(dayTitle('2025-12-28', today)).toBe('Dec 28, 2025');
  });

  it('counts days across the clock changes and the new year', () => {
    expect(daysBefore('2026-03-07', '2026-03-09')).toBe(2);
    expect(daysBefore('2026-10-31', '2026-11-02')).toBe(2);
    expect(daysBefore('2026-12-31', '2027-01-01')).toBe(1);
    expect(daysBefore(today, today)).toBe(0);
  });
});
