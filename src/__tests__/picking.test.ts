import type { Food } from '../foods';
import { asPickable, perServingLookup, type Meal } from '../meals';
import { pickNote, pickName, pickTotals, startPick, withRow, withServings } from '../picking';

const egg: Food = { id: 'egg', name: 'Egg', c: 0.4, p: 6.3, f: 4.8, serving: '1 large' };
const toast: Food = { id: 'toast', name: 'Toast', c: 15, p: 3, f: 1 };
const breakfast: Meal = {
  id: 'breakfast',
  kind: 'meal',
  name: 'Breakfast',
  makes: 1,
  items: [
    { ref: 'egg', servings: 2, name: 'Egg', c: 0.4, p: 6.3, f: 4.8 },
    { ref: 'toast', servings: 1, name: 'Toast', c: 15, p: 3, f: 1 },
  ],
};
const lookup = perServingLookup([egg, toast], [breakfast]);
const kept = { meals: [breakfast], recipes: [], lookup };

describe('ticking a saved food', () => {
  it('starts at one serving', () => {
    const pick = startPick(egg, kept);
    expect(pickTotals(pick, lookup)).toEqual({ c: 0.4, p: 6.3, f: 4.8 });
    expect(pickName(pick)).toBe('Egg');
    expect(pickNote(pick)).toBe('1 large');
  });

  it('counts the servings', () => {
    const pick = withServings(startPick(egg, kept), '3', 3);
    expect(pickTotals(pick, lookup)).toEqual({ c: 1.2, p: 18.9, f: 14.4 });
    expect(pickName(pick)).toBe('Egg ×3');
    expect(pickNote(pick)).toBe('3 large');
  });

  it('keeps the last real amount while the field is empty', () => {
    const pick = withServings(withServings(startPick(egg, kept), '3', 3), '', 3);
    expect(pick.servings).toBe('');
    expect(pickName(pick)).toBe('Egg ×3');
    expect(pickTotals(pick, lookup).p).toBe(18.9);
  });
});

describe('ticking a food with no serving size', () => {
  it('leaves the amount to the servings', () => {
    expect(pickNote(startPick(toast, kept))).toBeUndefined();
  });
});

describe('ticking a meal', () => {
  const meal = asPickable(breakfast, lookup);

  it("adds up what's in it", () => {
    expect(pickTotals(startPick(meal, kept), lookup)).toEqual({ c: 15.8, p: 15.6, f: 10.6 });
  });

  it('scales everything in it, through an empty field too', () => {
    const pick = withServings(withServings(startPick(meal, kept), '', 1), '2', 2);
    expect(pick.rows!.map((r) => r.amount)).toEqual(['4', '2']);
    expect(pickTotals(pick, lookup)).toEqual({ c: 31.6, p: 31.2, f: 21.2 });
  });

  it('can have one thing changed or left out', () => {
    const pick = startPick(meal, kept);
    expect(pickTotals(withRow(pick, pick.rows![1].key, '0'), lookup)).toEqual({ c: 0.8, p: 12.6, f: 9.6 });
  });
});
