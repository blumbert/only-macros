import { describe, expect, it } from '@jest/globals';

import { averageTotals } from '../storage';

describe('averageTotals', () => {
  it('averages each macro over the days given', () => {
    expect(averageTotals([{ c: 200, p: 100, f: 50 }, { c: 300, p: 150, f: 80 }])).toEqual({ c: 250, p: 125, f: 65 });
  });

  it('has nothing to say with no days', () => {
    expect(averageTotals([])).toBeNull();
  });
});
