import { describe, expect, it } from '@jest/globals';

import type { Food } from '../foods';
import { perServingLookup, rowsTotal, scaleRows, todayRows, type Meal } from '../meals';

const egg: Food = { id: 'egg', name: 'Egg', c: 0.4, p: 6.3, f: 4.8, serving: '1 large' };
const milk: Food = { id: 'milk', name: '2% milk', c: 12, p: 8, f: 4.8, serving: '1 cup' };
const yogurt: Food = { id: 'yogurt', name: 'Greek yogurt', c: 9, p: 20, f: 4 };
const item = (food: Food, servings: number) => ({ ref: food.id, servings, name: food.name, c: food.c, p: food.p, f: food.f });

const eggs: Meal = { id: 'r1', kind: 'recipe', name: 'Scrambled eggs', makes: 1, items: [item(egg, 3), item(milk, 0.125)] };
const batch: Meal = { id: 'r2', kind: 'recipe', name: 'Egg bake', makes: 4, items: [item(egg, 8)] };
const breakfast: Meal = {
  id: 'm1',
  kind: 'meal',
  name: 'Usual breakfast',
  makes: 1,
  items: [{ ref: 'r1', servings: 1, name: 'Scrambled eggs', c: 0, p: 0, f: 0 }, item(yogurt, 1), { ref: 'r2', servings: 1, name: 'Egg bake', c: 0, p: 0, f: 0 }],
};
const all = [eggs, batch, breakfast];
const lookup = perServingLookup([egg, milk, yogurt], all);

describe('changing a meal for today', () => {
  it('opens a one-serving recipe in a meal up into its ingredients', () => {
    const rows = todayRows(breakfast, 1, [eggs, batch], lookup);
    expect(rows.map((r) => [r.ref, r.amount])).toEqual([
      ['egg', '3'],
      ['milk', '0.125'],
      ['yogurt', '1'],
      ['r2', '1'],
    ]);
  });

  it('2 eggs instead of 3: the total drops by one egg', () => {
    const rows = todayRows(breakfast, 1, [eggs, batch], lookup);
    const before = rowsTotal(rows, lookup);
    const after = rowsTotal(rows.map((r) => (r.ref === 'egg' ? { ...r, amount: '2' } : r)), lookup);
    expect(Math.round((before.p - after.p) * 10) / 10).toBe(6.3);
  });

  it('an amount of 0 leaves it out', () => {
    const rows = todayRows(eggs, 1, [], lookup);
    const t = rowsTotal(rows.map((r) => (r.ref === 'milk' ? { ...r, amount: '0' } : r)), lookup);
    expect(t).toEqual({ c: 1.2, p: 18.9, f: 14.4 });
  });

  it('a serving of a batch recipe is its share of each ingredient', () => {
    expect(todayRows(batch, 1, [], lookup).map((r) => r.amount)).toEqual(['2']);
  });

  it('more servings scale every amount', () => {
    const rows = scaleRows(todayRows(eggs, 1, [], lookup), 2);
    expect(rows.map((r) => r.amount)).toEqual(['6', '0.25']);
  });
});
