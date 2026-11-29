import { describe, expect, it, jest } from '@jest/globals';

jest.mock('react-native-purchases', () => ({ __esModule: true, default: {}, LOG_LEVEL: {}, PACKAGE_TYPE: {} }));

import { cheapestPerMonth, type Plan } from '../purchases';

const plan = (id: string, perMonth: number | null, perMonthString: string | null): Plan => ({
  id,
  title: id,
  priceString: '',
  period: null,
  recommended: false,
  perMonth,
  perMonthString,
});

describe('cheapestPerMonth', () => {
  it('picks the plan that comes to the least each month, as the store wrote it', () => {
    expect(cheapestPerMonth([plan('monthly', 3.99, '$3.99'), plan('yearly', 2.4991, '$2.50')])).toBe('$2.50');
    expect(cheapestPerMonth([plan('yearly', 2.4991, '2,50 €'), plan('monthly', 3.99, '3,99 €')])).toBe('2,50 €');
  });

  it('skips plans the store gave no monthly price for', () => {
    expect(cheapestPerMonth([plan('lifetime', null, null), plan('monthly', 3.99, '$3.99')])).toBe('$3.99');
  });

  it('gives nothing when there are no prices to show', () => {
    expect(cheapestPerMonth([])).toBeNull();
    expect(cheapestPerMonth([plan('lifetime', null, null)])).toBeNull();
  });
});
