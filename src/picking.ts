import { servingsName } from './foods';
import {
  amountText,
  rowsTotal,
  scaleRows,
  todayRows,
  type Meal,
  type MealItem,
  type Pickable,
  type TodayRow,
} from './meals';
import { scale } from './nutrition/parseLabel';
import type { Totals } from './storage';

/** A saved food, recipe or meal ticked in the picker, and how much of it. */
export type Pick = {
  food: Pickable;
  /** As typed, so "1." can be on its way to "1.5". */
  servings: string;
  /** What counts: the servings typed, or the ones from before while the field is empty. */
  amount: number;
  /** A meal's or recipe's contents, each amount changeable just for this add. */
  rows: TodayRow[] | null;
};

type Kept = { meals: Meal[]; recipes: Meal[]; lookup: Map<string, MealItem> };

export function startPick(food: Pickable, { meals, recipes, lookup }: Kept): Pick {
  const meal = food.kind ? meals.find((m) => m.id === food.id) : undefined;
  return { food, servings: '1', amount: 1, rows: meal ? todayRows(meal, 1, recipes, lookup) : null };
}

export function withServings(pick: Pick, servings: string, amount: number): Pick {
  if (amount === pick.amount) return { ...pick, servings };
  return { ...pick, servings, amount, rows: pick.rows && scaleRows(pick.rows, amount / pick.amount) };
}

export function withRow(pick: Pick, key: string, amount: string): Pick {
  return { ...pick, rows: pick.rows && pick.rows.map((r) => (r.key === key ? { ...r, amount } : r)) };
}

export function pickTotals(pick: Pick, lookup: Map<string, MealItem>): Totals {
  return pick.rows ? rowsTotal(pick.rows, lookup) : scale(pick.food, pick.amount);
}

/** Its name in the log: "Clif Bar ×1.5", or just "Clif Bar" for one. */
export const pickName = (pick: Pick) => servingsName(pick.food.name, pick.amount);

/**
 * The line beside its numbers: how much that is in the food's own words
 * ("1½ bars"), or how many things are in a meal. Otherwise the servings under
 * it already say.
 */
export function pickNote({ food, amount }: Pick): string | undefined {
  if (food.kind === 'meal') return food.note;
  return food.serving ? amountText(amount, food.serving) : undefined;
}
