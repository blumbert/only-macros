import { describe, expect, it } from '@jest/globals';

import { parseServingsName, servingsName } from '../foods';

describe('parseServingsName', () => {
  it('reads back what servingsName wrote', () => {
    for (const n of [1, 2, 0.5, 1.5, 2.25, 10]) {
      expect(parseServingsName(servingsName('Clif Bar', n))).toEqual({ name: 'Clif Bar', servings: n });
    }
  });

  it('treats a plain name as one serving', () => {
    expect(parseServingsName("Trader Joe's Maple Leaf Cookie")).toEqual({
      name: "Trader Joe's Maple Leaf Cookie",
      servings: 1,
    });
    expect(parseServingsName('Starburst (2 pieces)')).toEqual({ name: 'Starburst (2 pieces)', servings: 1 });
  });

  it('only counts a ×N at the very end', () => {
    expect(parseServingsName('×2 burger')).toEqual({ name: '×2 burger', servings: 1 });
    expect(parseServingsName('Burger ×0')).toEqual({ name: 'Burger ×0', servings: 1 });
    expect(parseServingsName('Burger ×2 extra')).toEqual({ name: 'Burger ×2 extra', servings: 1 });
  });
});
