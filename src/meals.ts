import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useMemo, useState } from 'react';

import type { Food } from './foods';
import { parseMacroInput } from './macroInput';
import { MAX_NAME, type Totals } from './storage';

/*
 * Meals & Recipes (Premium).
 *
 * A recipe is a dish made from saved foods ("Scrambled eggs": 3 eggs and a
 * quarter cup of milk) that makes some number of servings. It's eaten like a
 * food: it sits with the saved foods, is picked by the serving, and can go
 * into a meal.
 *
 * A meal is what's usually eaten together ("Usual breakfast": scrambled eggs,
 * a cup of yogurt, a cup of fruit), saved foods and recipes alike, added to
 * the day in one go. A meal can't go into a recipe or another meal, so
 * nothing can ever contain itself.
 */

export type MealKind = 'meal' | 'recipe';

/**
 * One thing in a meal or recipe: a saved food (or, in a meal, a recipe) and
 * how many of its servings. The food's name and per-serving macros are copied
 * in when it's saved, so deleting the food later doesn't empty the meal. While
 * the food is still saved, its current numbers are used instead.
 */
export type MealItem = {
  ref: string;
  servings: number;
  name: string;
  c: number;
  p: number;
  f: number;
};

export type Meal = {
  id: string;
  kind: MealKind;
  name: string;
  items: MealItem[];
  /** How many servings a recipe makes. Always 1 for a meal: one serving is the whole meal. */
  makes: number;
  /** Last time it was added to the log. */
  usedAt?: number;
};

export type MealDraft = Pick<Meal, 'kind' | 'name' | 'items' | 'makes'>;

/** A saved food, recipe or meal as the food pickers list it. */
export type Pickable = Food & {
  kind?: MealKind;
  /** Shown in place of "per {serving}". */
  note?: string;
};

/** Everything that can be picked to add to a day, in its three sections. */
export type Pantry = { foods: Pickable[]; recipes: Pickable[]; meals: Pickable[] };

export const EMPTY_PANTRY: Pantry = { foods: [], recipes: [], meals: [] };

export const MAX_ITEMS = 40;
export const MAX_MAKES = 99;

const STORAGE_KEY = 'macrotracker.meals.v1';

let counter = 0;
const newId = (kind: MealKind) =>
  `${kind}-${Date.now().toString(36)}-${(counter++).toString(36)}`;

const num = (v: unknown): number => {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) && n >= 0 ? n : 0;
};

const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/** Grams to one decimal, the way the log keeps them. Halves round up. */
const round1 = (n: number) => Math.round(n * 10 + 1e-6) / 10;

function sanitizeItems(raw: unknown): MealItem[] {
  if (!Array.isArray(raw)) return [];
  const out: MealItem[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const r = item as Record<string, unknown>;
    const ref = typeof r.ref === 'string' ? r.ref : '';
    const servings = num(r.servings);
    if (!ref || servings <= 0) continue;
    out.push({
      ref,
      servings: Math.min(servings, MAX_MAKES),
      name: text(r.name, MAX_NAME) || 'Food',
      c: num(r.c),
      p: num(r.p),
      f: num(r.f),
    });
    if (out.length >= MAX_ITEMS) break;
  }
  return out;
}

/** Anything that isn't recognisably a meal or recipe is dropped rather than crashing the app. */
export function sanitizeMeals(raw: unknown): Meal[] {
  if (!Array.isArray(raw)) return [];
  const out: Meal[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const r = entry as Record<string, unknown>;
    const kind = r.kind === 'meal' || r.kind === 'recipe' ? r.kind : null;
    const name = text(r.name, MAX_NAME);
    if (!kind || !name || typeof r.id !== 'string' || !r.id) continue;
    const makes = kind === 'recipe' ? Math.min(num(r.makes) || 1, MAX_MAKES) : 1;
    const meal: Meal = { id: r.id, kind, name, items: sanitizeItems(r.items), makes };
    if (num(r.usedAt)) meal.usedAt = num(r.usedAt);
    out.push(meal);
  }
  return out;
}

/** Alphabetical, ignoring case and accents. */
export const byName = (a: { name: string }, b: { name: string }) =>
  a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });

/**
 * What one serving of each thing a meal or recipe could hold comes to right
 * now: saved foods, and recipes worked out from their own ingredients.
 */
export function perServingLookup(foods: Food[], meals: Meal[]): Map<string, MealItem> {
  const lookup = new Map<string, MealItem>();
  for (const f of foods) lookup.set(f.id, { ref: f.id, servings: 1, name: f.name, c: f.c, p: f.p, f: f.f });
  for (const m of meals) {
    if (m.kind !== 'recipe') continue;
    // A recipe is made of saved foods only, so the foods above are all it needs.
    const per = perServing(m, lookup);
    lookup.set(m.id, { ref: m.id, servings: 1, name: m.name, ...per });
  }
  return lookup;
}

/** An item with its food's current name and numbers, or as saved if the food is gone. */
export function liveItem(item: MealItem, lookup: Map<string, MealItem>): MealItem {
  const now = lookup.get(item.ref);
  return now ? { ...now, servings: item.servings } : item;
}

/**
 * What's in a meal or recipe, for changing it just this once ("2 eggs today").
 * In a meal, a recipe that's a single serving (how you make your eggs) opens
 * up into its ingredients, scaled by how much of it there is; a batch recipe
 * stays a number of servings. The same thing twice becomes one line.
 */
export function itemsForOnce(meal: Meal, recipes: Meal[], lookup: Map<string, MealItem>): MealItem[] {
  const byId = new Map(recipes.map((r) => [r.id, r]));
  const out: MealItem[] = [];
  const put = (raw: MealItem) => {
    const item = liveItem(raw, lookup);
    const same = out.find((o) => o.ref === item.ref);
    if (same) same.servings = Math.round((same.servings + item.servings) * 1000) / 1000;
    else out.push({ ...item });
  };
  for (const item of meal.items) {
    const recipe = meal.kind === 'meal' ? byId.get(item.ref) : undefined;
    if (recipe && recipe.makes === 1) {
      for (const sub of recipe.items) put({ ...sub, servings: sub.servings * item.servings });
    } else {
      put(item);
    }
  }
  return out;
}

/** Everything in it, added up: the whole recipe, or the whole meal. */
export function mealTotals(meal: Pick<Meal, 'items'>, lookup: Map<string, MealItem>): Totals {
  let c = 0;
  let p = 0;
  let f = 0;
  for (const raw of meal.items) {
    const item = liveItem(raw, lookup);
    c += item.c * item.servings;
    p += item.p * item.servings;
    f += item.f * item.servings;
  }
  return { c: round1(c), p: round1(p), f: round1(f) };
}

/** One serving: a recipe's total over the servings it makes, or a whole meal. */
export function perServing(meal: Pick<Meal, 'items' | 'makes'>, lookup: Map<string, MealItem>): Totals {
  const t = mealTotals(meal, lookup);
  const makes = meal.makes > 0 ? meal.makes : 1;
  return { c: round1(t.c / makes), p: round1(t.p / makes), f: round1(t.f / makes) };
}

/** "4 servings", "1 serving". */
export function makesText(makes: number): string {
  const n = Math.round(makes * 100) / 100;
  return `${n} ${n === 1 ? 'serving' : 'servings'}`;
}

/** "3 items", "1 item". */
export function itemsText(count: number): string {
  return `${count} ${count === 1 ? 'item' : 'items'}`;
}

/** Fractions a kitchen uses, so a quarter cup reads "¼ cup", not "0.25 cup". */
const FRACTIONS: [number, string][] = [
  [1 / 8, '⅛'],
  [1 / 4, '¼'],
  [1 / 3, '⅓'],
  [1 / 2, '½'],
  [2 / 3, '⅔'],
  [3 / 4, '¾'],
];

/** 0.25 → "¼", 1.5 → "1½", 3 → "3", 1.2 → "1.2". */
export function quantityText(n: number): string {
  const whole = Math.floor(n + 1e-9);
  const part = n - whole;
  if (part < 0.01) return String(whole);
  const near = FRACTIONS.find(([v]) => Math.abs(part - v) < 0.01);
  if (near) return whole ? `${whole}${near[1]}` : near[1];
  return String(Math.round(n * 100) / 100);
}

/** Units that take an s when there's more than one. Anything else ("tbsp", "large", "g") stays as it is. */
const COUNTABLE = new Set([
  'cup', 'slice', 'scoop', 'bar', 'piece', 'serving', 'can', 'bottle', 'packet', 'pack', 'stick', 'link',
  'patty', 'tortilla', 'cookie', 'egg', 'bowl', 'glass', 'handful', 'wrap', 'bagel', 'muffin', 'pouch',
]);

/** A leading amount: "1", "2.5", "1/2", "1 1/2". */
const LEADING = /^(\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:\.\d+)?)(\s*)(.*)$/;

const readQuantity = (q: string): number => {
  const mixed = /^(\d+)\s+(\d+)\/(\d+)$/.exec(q);
  if (mixed) return Number(mixed[1]) + Number(mixed[2]) / Number(mixed[3]);
  const frac = /^(\d+)\/(\d+)$/.exec(q);
  if (frac) return Number(frac[1]) / Number(frac[2]);
  return Number(q);
};

/**
 * How much `servings` of something is, in its own serving's words: 3 of
 * "1 large" is "3 large", a quarter of "1 cup (227g)" is "¼ cup (57g)", 3 of
 * "100g cooked" is "300g cooked". Without a serving size it's counted in
 * servings.
 */
export function amountText(servings: number, serving?: string): string {
  const fallback = `${quantityText(servings)} ${servings > 1 + 1e-9 ? 'servings' : 'serving'}`;
  const m = serving ? LEADING.exec(serving.trim()) : null;
  if (!m) return fallback;
  const per = readQuantity(m[1]);
  if (!(per > 0)) return fallback;
  const total = per * servings;
  let rest = m[3];
  // Grams or millilitres in brackets scale too: "(227g)" for a cup, "(57g)" for a quarter.
  rest = rest.replace(/\((\d+(?:\.\d+)?)\s*(g|ml|oz)\)/gi, (_, n: string, unit: string) => {
    const scaled = Number(n) * servings;
    return `(${unit.toLowerCase() === 'oz' ? Math.round(scaled * 10) / 10 : Math.round(scaled)}${unit})`;
  });
  // "2 cups", but "2 tbsp" and "3 large".
  const word = /^([a-z]+)(.*)$/i.exec(rest);
  if (word && total > 1 + 1e-9 && COUNTABLE.has(word[1].toLowerCase())) rest = `${word[1]}s${word[2]}`;
  return `${quantityText(total)}${m[2]}${rest}`;
}

/** A recipe or meal as a pickable food: macros per serving, with a line saying what it is. */
export function asPickable(meal: Meal, lookup: Map<string, MealItem>): Pickable {
  const per = perServing(meal, lookup);
  return {
    id: meal.id,
    name: meal.name,
    ...per,
    ...(meal.usedAt ? { usedAt: meal.usedAt } : {}),
    kind: meal.kind,
    note:
      meal.kind === 'recipe'
        ? meal.makes === 1
          ? '1 serving'
          : `per serving · ${makesText(meal.makes)}`
        : itemsText(meal.items.length),
  };
}

/** Saved foods, recipes and meals, each alphabetical, for the pickers. */
export function buildPantry(foods: Food[], meals: Meal[]): Pantry {
  const lookup = perServingLookup(foods, meals);
  const sorted = [...meals].sort(byName);
  return {
    foods: [...foods].sort(byName),
    recipes: sorted.filter((m) => m.kind === 'recipe').map((m) => asPickable(m, lookup)),
    meals: sorted.filter((m) => m.kind === 'meal').map((m) => asPickable(m, lookup)),
  };
}

/**
 * Ready to store: a trimmed name, sensible amounts, and each item's name and
 * macros copied from what it is now. Recipes keep to saved foods, and meals to
 * saved foods and recipes.
 */
export function cleanDraft(draft: MealDraft, lookup: Map<string, MealItem>, recipeIds: Set<string>): MealDraft {
  const items: MealItem[] = [];
  for (const raw of draft.items) {
    if (!(raw.servings > 0)) continue;
    if (draft.kind === 'recipe' && recipeIds.has(raw.ref)) continue;
    const item = liveItem(raw, lookup);
    items.push({ ...item, servings: Math.min(raw.servings, MAX_MAKES) });
    if (items.length >= MAX_ITEMS) break;
  }
  return {
    kind: draft.kind,
    name: draft.name.trim().slice(0, MAX_NAME),
    items,
    makes: draft.kind === 'recipe' ? Math.min(Math.max(num(draft.makes), 0) || 1, MAX_MAKES) : 1,
  };
}

async function load(): Promise<Meal[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    return raw ? sanitizeMeals(JSON.parse(raw)) : [];
  } catch {
    return [];
  }
}

async function save(meals: Meal[]): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(meals));
  } catch {
    // Same as the log: storage failing shouldn't take the app down.
  }
}

/**
 * Meals and recipes, persisted. Like saved foods, this never gates rendering:
 * anything changed before storage comes back is kept.
 */
export function useMeals(foods: Food[]) {
  const [meals, setMeals] = useState<Meal[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let alive = true;
    load().then((stored) => {
      if (!alive) return;
      setMeals((current) => {
        const ids = new Set(current.map((m) => m.id));
        return [...current, ...stored.filter((m) => !ids.has(m.id))];
      });
      setHydrated(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (hydrated) void save(meals);
  }, [meals, hydrated]);

  const lookup = useMemo(() => perServingLookup(foods, meals), [foods, meals]);

  /** Save a new one, or replace the one with `id`. Returns its id, or null if there was nothing to save. */
  const saveMeal = useCallback(
    (draft: MealDraft, id?: string): string | null => {
      const recipeIds = new Set(meals.filter((m) => m.kind === 'recipe').map((m) => m.id));
      const values = cleanDraft(draft, lookup, recipeIds);
      if (!values.name || !values.items.length) return null;
      const saveId = id ?? newId(values.kind);
      setMeals((prev) => {
        const existing = prev.find((m) => m.id === saveId);
        if (!existing) return [...prev, { id: saveId, ...values }];
        return prev.map((m) =>
          m.id === saveId ? { id: m.id, ...(m.usedAt ? { usedAt: m.usedAt } : {}), ...values } : m,
        );
      });
      return saveId;
    },
    [meals, lookup],
  );

  const removeMeal = useCallback((id: string) => {
    setMeals((prev) => prev.filter((m) => m.id !== id));
  }, []);

  const markUsed = useCallback((id: string) => {
    setMeals((prev) => (prev.some((m) => m.id === id) ? prev.map((m) => (m.id === id ? { ...m, usedAt: Date.now() } : m)) : prev));
  }, []);

  const sorted = useMemo(() => [...meals].sort(byName), [meals]);
  const pantry = useMemo(() => buildPantry(foods, meals), [foods, meals]);

  return {
    meals: sorted,
    recipes: useMemo(() => sorted.filter((m) => m.kind === 'recipe'), [sorted]),
    mealsOnly: useMemo(() => sorted.filter((m) => m.kind === 'meal'), [sorted]),
    lookup,
    pantry,
    hydrated,
    saveMeal,
    removeMeal,
    markUsed,
  };
}

export type MealsStore = ReturnType<typeof useMeals>;

let todayCounter = 0;
const typedAmountOf = (n: number) => String(Math.round(n * 1000) / 1000);
/** A line of a picked meal or recipe: the item, and its amount as typed. */
export type TodayRow = MealItem & { key: string; amount: string };

/**
 * What's in a picked meal or recipe, as much of each as `servings` of it
 * comes to. Changed here, it's changed just for today.
 */
export function todayRows(meal: Meal, servings: number, recipes: Meal[], lookup: Map<string, MealItem>): TodayRow[] {
  const scale = servings / (meal.makes || 1);
  return itemsForOnce(meal, recipes, lookup).map((item) => ({
    ...item,
    key: `t${++todayCounter}`,
    amount: typedAmountOf(item.servings * scale),
  }));
}

/** Every amount times `ratio`: more or fewer servings of the whole thing. */
export function scaleRows(rows: TodayRow[], ratio: number): TodayRow[] {
  return rows.map((r) => ({ ...r, amount: typedAmountOf(parseMacroInput(r.amount) * ratio) }));
}

export function rowsTotal(rows: TodayRow[], lookup: Map<string, MealItem>): Totals {
  const items = rows.map((r) => ({ ...r, servings: parseMacroInput(r.amount) })).filter((i) => i.servings > 0);
  return mealTotals({ items }, lookup);
}

