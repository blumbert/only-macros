import type { Food } from '../foods';
import { asPickable, perServingLookup, type Meal } from '../meals';

/*
 * The breakfast the Meals & Recipes pictures show (Premium page, locked page,
 * What's new). Ordinary USDA numbers per serving, worked out with the app's own
 * meal maths, so what the pictures add up to is what the app would say.
 */

export const EXAMPLE_FOODS: Food[] = [
  { id: 'ex-egg', name: 'Egg', c: 0.4, p: 6.3, f: 4.8, serving: '1 large' },
  { id: 'ex-milk', name: '2% milk', c: 12, p: 8, f: 4.8, serving: '1 cup' },
  { id: 'ex-yogurt', name: 'Greek yogurt', c: 9, p: 20, f: 4, serving: '1 cup (227g)' },
  { id: 'ex-berries', name: 'Blueberries', c: 21, p: 1.1, f: 0.5, serving: '1 cup' },
  { id: 'ex-butter', name: 'Butter', c: 0, p: 0.1, f: 11.5, serving: '1 tbsp' },
];

const item = (food: Food, servings: number) => ({
  ref: food.id,
  servings,
  name: food.name,
  c: food.c,
  p: food.p,
  f: food.f,
});

const [egg, milk, yogurt, berries, butter] = EXAMPLE_FOODS;

export const EXAMPLE_RECIPE: Meal = {
  id: 'ex-scrambled',
  kind: 'recipe',
  name: 'Scrambled eggs',
  makes: 1,
  items: [item(egg, 3), item(milk, 0.125), item(butter, 1)],
};

const recipeLookup = perServingLookup(EXAMPLE_FOODS, [EXAMPLE_RECIPE]);
const scrambled = recipeLookup.get(EXAMPLE_RECIPE.id)!;

export const EXAMPLE_MEAL: Meal = {
  id: 'ex-breakfast',
  kind: 'meal',
  name: 'Usual breakfast',
  makes: 1,
  items: [
    { ...scrambled, servings: 1 },
    item(yogurt, 1),
    item(berries, 1),
  ],
};

export const EXAMPLE_LOOKUP = perServingLookup(EXAMPLE_FOODS, [EXAMPLE_RECIPE, EXAMPLE_MEAL]);

export const EXAMPLE_MEAL_PICKABLE = asPickable(EXAMPLE_MEAL, EXAMPLE_LOOKUP);
export const EXAMPLE_RECIPE_PICKABLE = asPickable(EXAMPLE_RECIPE, EXAMPLE_LOOKUP);
