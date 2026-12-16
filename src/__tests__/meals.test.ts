import { describe, expect, it } from '@jest/globals';

import { sortFoods, type Food } from '../foods';
import {
  amountText,
  asPickable,
  buildPantry,
  cleanDraft,
  makesText,
  mealTotals,
  perServing,
  perServingLookup,
  quantityText,
  sanitizeMeals,
  type Meal,
} from '../meals';

const egg: Food = { id: 'egg', name: 'Egg', c: 0.4, p: 6.3, f: 4.8, serving: '1 large' };
const milk: Food = { id: 'milk', name: '2% milk', c: 12, p: 8, f: 4.8, serving: '1 cup' };
const yogurt: Food = { id: 'yogurt', name: 'Greek yogurt', c: 9, p: 20, f: 4 };
const syrup: Food = { id: 'syrup', name: 'maple syrup', c: 13.4, p: 0, f: 0 };
const foods = [egg, milk, yogurt, syrup];

const item = (food: Food, servings: number) => ({ ref: food.id, servings, name: food.name, c: food.c, p: food.p, f: food.f });

const scrambled: Meal = {
  id: 'recipe-1',
  kind: 'recipe',
  name: 'Scrambled eggs',
  makes: 2,
  items: [item(egg, 6), item(milk, 0.5)],
};

const breakfast: Meal = {
  id: 'meal-1',
  kind: 'meal',
  name: 'Usual breakfast',
  makes: 1,
  items: [{ ref: scrambled.id, servings: 1, name: 'Scrambled eggs', c: 0, p: 0, f: 0 }, item(yogurt, 1)],
};

describe('recipes', () => {
  const lookup = perServingLookup(foods, [scrambled]);

  it('adds up the whole recipe', () => {
    // 6 eggs (2.4C 37.8P 28.8F) and half a cup of milk (6C 4P 2.4F).
    expect(mealTotals(scrambled, lookup)).toEqual({ c: 8.4, p: 41.8, f: 31.2 });
  });

  it('splits it over the servings it makes', () => {
    expect(perServing(scrambled, lookup)).toEqual({ c: 4.2, p: 20.9, f: 15.6 });
  });

  it('is picked by the serving, saying what it makes', () => {
    const pick = asPickable(scrambled, lookup);
    expect(pick).toMatchObject({ id: 'recipe-1', name: 'Scrambled eggs', c: 4.2, p: 20.9, f: 15.6, kind: 'recipe' });
    expect(pick.note).toBe('per serving · makes 2');
  });

  it('follows its foods when they change', () => {
    const bigger = { ...egg, p: 7 };
    expect(perServing(scrambled, perServingLookup([bigger, milk], [scrambled])).p).toBe(23);
  });

  it('keeps a deleted food’s numbers as they were saved', () => {
    expect(mealTotals(scrambled, perServingLookup([milk], [scrambled]))).toEqual(mealTotals(scrambled, lookup));
  });

  it('says how many servings', () => {
    expect(makesText(1)).toBe('Makes 1 serving');
    expect(makesText(4)).toBe('Makes 4 servings');
  });
});

describe('meals', () => {
  const lookup = perServingLookup(foods, [scrambled, breakfast]);

  it('count a recipe in them by its serving', () => {
    // One serving of scrambled eggs and a cup of yogurt.
    expect(mealTotals(breakfast, lookup)).toEqual({ c: 13.2, p: 40.9, f: 19.6 });
  });

  it('are one serving: the whole meal', () => {
    expect(perServing(breakfast, lookup)).toEqual(mealTotals(breakfast, lookup));
    expect(asPickable(breakfast, lookup).note).toBe('2 items');
  });
});

describe('the pantry', () => {
  it('puts foods, recipes and meals each in A to Z order', () => {
    const pantry = buildPantry(foods, [breakfast, scrambled]);
    expect(pantry.foods.map((f) => f.name)).toEqual(['2% milk', 'Egg', 'Greek yogurt', 'maple syrup']);
    expect(pantry.recipes.map((r) => r.id)).toEqual(['recipe-1']);
    expect(pantry.meals.map((m) => m.id)).toEqual(['meal-1']);
  });
});

describe('saved foods', () => {
  it('are alphabetical, whatever was used last and whatever the case', () => {
    const used = [{ ...yogurt, usedAt: 9 }, { ...syrup, usedAt: 5 }, egg, milk];
    expect(sortFoods(used).map((f) => f.name)).toEqual(['2% milk', 'Egg', 'Greek yogurt', 'maple syrup']);
  });
});

describe('saving', () => {
  const lookup = perServingLookup(foods, [scrambled]);
  const recipeIds = new Set([scrambled.id]);

  it('copies in what each item is now, and drops empty amounts', () => {
    const draft = cleanDraft(
      { kind: 'meal', name: '  Lunch  ', makes: 3, items: [{ ...item(yogurt, 2), c: 0 }, item(egg, 0)] },
      lookup,
      recipeIds,
    );
    expect(draft).toEqual({ kind: 'meal', name: 'Lunch', makes: 1, items: [item(yogurt, 2)] });
  });

  it('keeps recipes out of recipes, so nothing can contain itself', () => {
    const draft = cleanDraft(
      { kind: 'recipe', name: 'Double eggs', makes: 1, items: [{ ...breakfast.items[0], ref: scrambled.id }, item(egg, 1)] },
      lookup,
      recipeIds,
    );
    expect(draft.items.map((i) => i.ref)).toEqual(['egg']);
  });
});

describe('reading stored meals', () => {
  it('keeps what it recognises and drops the rest', () => {
    const stored = sanitizeMeals([
      scrambled,
      breakfast,
      { id: 'x', kind: 'snack', name: 'Nope', items: [] },
      { id: '', kind: 'meal', name: 'No id', items: [] },
      { id: 'y', kind: 'meal', name: '   ', items: [] },
      { id: 'z', kind: 'recipe', name: 'No makes', items: [{ ref: 'egg', servings: -1 }, { ref: 'milk', servings: 1 }] },
      'junk',
    ]);
    expect(stored.map((m) => m.id)).toEqual(['recipe-1', 'meal-1', 'z']);
    expect(stored[2].makes).toBe(1);
    expect(stored[2].items.map((i) => i.ref)).toEqual(['milk']);
  });

  it('reads nothing from something that isn’t a list', () => {
    expect(sanitizeMeals(null)).toEqual([]);
    expect(sanitizeMeals({})).toEqual([]);
  });
});

describe('amounts, in each food’s own words', () => {
  it('multiplies the serving size', () => {
    expect(amountText(3, '1 large')).toBe('3 large');
    expect(amountText(3, '100g cooked')).toBe('300g cooked');
    expect(amountText(1.5, '2 tbsp (32g)')).toBe('3 tbsp (48g)');
  });

  it('writes kitchen fractions', () => {
    expect(amountText(0.25, '1 cup')).toBe('¼ cup');
    expect(amountText(0.25, '1 cup (227g)')).toBe('¼ cup (57g)');
    expect(amountText(1.5, '1 cup')).toBe('1½ cups');
    expect(amountText(1, '1/2 cup dry (40g)')).toBe('½ cup dry (40g)');
    expect(amountText(2, '1/2 cup dry (40g)')).toBe('1 cup dry (80g)');
  });

  it('only adds an s to units that take one', () => {
    expect(amountText(2, '1 cup')).toBe('2 cups');
    expect(amountText(2, '1 bar (68g)')).toBe('2 bars (136g)');
    expect(amountText(2, '1 tbsp')).toBe('2 tbsp');
    expect(amountText(2, '1 medium')).toBe('2 medium');
  });

  it('counts in servings when there’s no serving size to go by', () => {
    expect(amountText(1)).toBe('1 serving');
    expect(amountText(2)).toBe('2 servings');
    expect(amountText(0.5, 'a handful')).toBe('½ serving');
  });

  it('writes odd amounts as decimals', () => {
    expect(quantityText(1.2)).toBe('1.2');
    expect(quantityText(0.75)).toBe('¾');
    expect(quantityText(2)).toBe('2');
  });
});
