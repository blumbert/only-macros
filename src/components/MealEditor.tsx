import { Ionicons } from '@expo/vector-icons';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { confirmDestructive } from '../confirm';
import type { FoodsStore } from '../foods';
import {
  amountText,
  liveItem,
  makesText,
  mealTotals,
  perServing,
  MAX_ITEMS,
  type Meal,
  type MealItem,
  type MealKind,
  type MealsStore,
  type Pickable,
} from '../meals';
import { MAX_NAME } from '../storage';
import {
  inset,
  LINE,
  lift,
  RADIUS,
  SIZE,
  SPACE,
  TEXT,
  useTheme,
} from '../theme';
import { DoneTextInput } from './DoneTextInput';
import { FoodPickerSheet } from './FoodPicker';
import { MacroLine } from './MacroLine';
import { ServingsInput } from './ServingsInput';

/** A line of the editor: the item, and its servings as typed. While that's empty, the servings from before still count. */
type Row = MealItem & { key: string; amount: string };

let rowCounter = 0;
const rowKey = () => `row-${(rowCounter++).toString(36)}`;

const typedAmount = (n: number) => String(Math.round(n * 100) / 100);

const WORDS: Record<MealKind, { title: string; placeholder: string; items: string; add: string; picker: string }> = {
  meal: {
    title: 'Meal',
    placeholder: 'Name',
    items: 'In This Meal',
    add: 'Add a food or recipe',
    picker: 'Add to meal',
  },
  recipe: {
    title: 'Recipe',
    placeholder: 'Name',
    items: 'Ingredients',
    add: 'Add an ingredient',
    picker: 'Add an ingredient',
  },
};

/**
 * Making or changing a meal or recipe: a name, what's in it and how much of
 * each, and for a recipe how many servings it makes. Things come from the
 * saved foods (and, for a meal, recipes), and a food that isn't saved yet can
 * be made right here, which saves it to the foods too. Every change is saved as
 * it's made; a new one from the moment it has a name or something in it.
 */
export function MealEditor({
  kind,
  meal,
  foods,
  meals,
  onDone,
}: {
  kind: MealKind;
  meal?: Meal;
  foods: FoodsStore;
  meals: MealsStore;
  /** Back to the list, or deleted. */
  onDone: () => void;
}) {
  const { c, isDark } = useTheme();
  const words = WORDS[kind];
  const [name, setName] = useState(meal?.name ?? '');
  const [makes, setMakes] = useState(meal ? typedAmount(meal.makes) : '1');
  const [rows, setRows] = useState<Row[]>(() =>
    (meal?.items ?? []).map((item) => ({ ...item, key: rowKey(), amount: typedAmount(item.servings) })),
  );
  const [pickerOpen, setPickerOpen] = useState(false);

  // Serving sizes of the saved foods, to say what one serving of each is.
  const servingOf = useMemo(() => {
    const map = new Map<string, string>();
    for (const f of foods.foods) if (f.serving) map.set(f.id, f.serving);
    return map;
  }, [foods.foods]);
  const recipeIds = useMemo(() => new Set(meals.recipes.map((r) => r.id)), [meals.recipes]);

  // While the field is empty, the number from before stands.
  const [makesNumber, setMakesNumber] = useState(meal?.makes ?? 1);
  const changeMakes = (value: string, amount: number) => {
    setMakes(value);
    setMakesNumber(amount);
  };
  const changeAmount = (key: string, amount: string, servings: number) =>
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, amount, servings } : r)));
  const total = mealTotals({ items: rows }, meals.lookup);
  const each = perServing({ items: rows, makes: makesNumber }, meals.lookup);

  // The name to save: with the field emptied, the one it had before that, or "New Meal".
  const [lastName, setLastName] = useState(meal?.name ?? `New ${words.title}`);
  const nameBefore = useRef(lastName);
  const changeName = (value: string) => {
    setName(value);
    setLastName(value.trim() || nameBefore.current);
  };

  // A new one gets its id the first time it's saved.
  const [id, setId] = useState<string | null>(meal?.id ?? null);
  const started = id !== null || !!name.trim() || rows.length > 0;
  const { saveMeal } = meals;
  const save = useRef(saveMeal);
  save.current = saveMeal;
  const opened = useRef(true);
  useEffect(() => {
    // Opening it isn't a change.
    if (opened.current) {
      opened.current = false;
      return;
    }
    if (!started) return;
    const items = rows.map(({ key: _key, amount: _amount, ...item }) => item);
    setId(save.current({ kind, name: lastName, items, makes: kind === 'recipe' ? makesNumber : 1 }, id ?? undefined));
    // Its own id coming back isn't a change to save again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, lastName, rows, makesNumber, started]);

  const add = (picked: Pickable) => {
    setPickerOpen(false);
    setRows((prev) => {
      // Picked again: one more serving of it, rather than a second line.
      const existing = prev.find((r) => r.ref === picked.id);
      if (existing) {
        return prev.map((r) =>
          r === existing ? { ...r, servings: r.servings + 1, amount: typedAmount(r.servings + 1) } : r,
        );
      }
      if (prev.length >= MAX_ITEMS) return prev;
      return [
        ...prev,
        { key: rowKey(), ref: picked.id, servings: 1, amount: '1', name: picked.name, c: picked.c, p: picked.p, f: picked.f },
      ];
    });
  };

  const remove = () => {
    if (!id) return;
    const inMeals =
      kind === 'recipe' ? meals.mealsOnly.filter((m) => m.items.some((i) => i.ref === id)).length : 0;
    confirmDestructive({
      title: `Delete ${lastName}?`,
      message:
        inMeals > 0
          ? `${inMeals === 1 ? 'A meal uses' : `${inMeals} meals use`} it. They keep its macros.`
          : undefined,
      confirmLabel: 'Delete',
      onConfirm: () => {
        meals.removeMeal(id);
        onDone();
      },
    });
  };

  return (
    <>
      <Pressable onPress={onDone} hitSlop={10} accessibilityRole="button" style={styles.back}>
        <Ionicons name="chevron-back" size={18} color={c.muted} />
        <Text style={[styles.backLabel, { color: c.muted }]}>Back</Text>
      </Pressable>
      <View style={[styles.card, inset(c, isDark)]}>
        <Text style={[styles.eyebrow, styles.sectionLabel, { color: c.muted }]}>
          {meal ? `Edit ${words.title}` : `New ${words.title}`}
        </Text>
        <DoneTextInput
          value={name}
          onFocus={() => {
            nameBefore.current = lastName;
          }}
          onChangeText={changeName}
          placeholder={id ? lastName : words.placeholder}
          placeholderTextColor={c.faint}
          selectionColor={c.text}
          maxLength={MAX_NAME}
          returnKeyType="done"
          accessibilityLabel={`${words.title} name`}
          style={[styles.input, { color: c.text, backgroundColor: c.surface, borderColor: c.border }]}
        />

        {kind === 'recipe' ? (
          <>
            <Text style={[styles.eyebrow, styles.sectionLabel, styles.spaced, { color: c.muted }]}>Servings</Text>
            <ServingsInput value={makes} onChange={changeMakes} counts={makesNumber} noUnit />
          </>
        ) : null}

        <Text style={[styles.eyebrow, styles.sectionLabel, styles.spaced, { color: c.muted }]}>{words.items}</Text>
        {rows.length === 0 ? null : (
          <View>
            {rows.map((row, i) => {
              const live = liveItem(row, meals.lookup);
              const amount = live.servings;
              // What that many servings comes to in the food's own words ("¼ cup",
              // "3 large"). A recipe, or a food with no serving size, is counted
              // in servings.
              const serving = amountText(amount, servingOf.get(row.ref));
              return (
                <View
                  key={row.key}
                  style={[styles.item, i === 0 ? styles.itemFirst : { borderTopWidth: LINE, borderTopColor: c.border }]}
                >
                  <View style={styles.itemTop}>
                    <Text style={[styles.itemName, { color: c.text }]} numberOfLines={1}>
                      {live.name}
                    </Text>
                    <Pressable
                      onPress={() => setRows((prev) => prev.filter((r) => r.key !== row.key))}
                      hitSlop={10}
                      accessibilityRole="button"
                      accessibilityLabel={`Remove ${live.name}`}
                      style={styles.remove}
                    >
                      <Ionicons name="close-circle" size={20} color={c.faint} />
                    </Pressable>
                  </View>
                  <MacroLine totals={{ c: live.c * amount, p: live.p * amount, f: live.f * amount }} small />
                  {/* The stepper on the left and what it comes to on the right, the same on every row. */}
                  <View style={styles.itemBottom}>
                    <ServingsInput
                      value={row.amount}
                      onChange={(value, amount) => changeAmount(row.key, value, amount)}
                      counts={row.servings}
                      compact
                      noUnit
                    />
                    <Text style={[styles.itemServing, { color: c.muted }]} numberOfLines={1}>
                      {recipeIds.has(row.ref) ? `Recipe · ${serving}` : serving}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
        )}

        <Pressable
          onPress={() => setPickerOpen(true)}
          disabled={rows.length >= MAX_ITEMS}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.addItem,
            rows.length === 0 && { marginTop: 0 },
            { backgroundColor: c.surface, borderColor: c.border, opacity: rows.length >= MAX_ITEMS ? 0.35 : pressed ? 0.6 : 1 },
            lift(isDark),
          ]}
        >
          <Ionicons name="add" size={18} color={c.text} />
          <Text style={[styles.addItemLabel, { color: c.text }]}>{words.add}</Text>
        </Pressable>

        {rows.length > 0 ? (
          <View style={[styles.totals, { borderTopColor: c.border }]}>
            <View style={styles.totalRow}>
              <Text style={[styles.eyebrow, { color: c.muted }]}>
                {kind === 'recipe' ? 'Whole Recipe' : 'Whole Meal'}
              </Text>
              <MacroLine totals={total} />
            </View>
            {/* Making one serving, the whole recipe is the serving: no second line saying so. */}
            {kind === 'recipe' && makesNumber !== 1 ? (
              <View style={[styles.totalRow, styles.totalGap]}>
                <Text style={[styles.eyebrow, { color: c.muted }]}>
                  Per Serving · {makesText(makesNumber)}
                </Text>
                <MacroLine totals={each} />
              </View>
            ) : null}
          </View>
        ) : null}

        {id ? (
          <Pressable onPress={remove} hitSlop={8} accessibilityRole="button" style={styles.deleteButton}>
            <Ionicons name="trash-outline" size={18} color={c.muted} />
            <Text style={[styles.deleteLabel, { color: c.muted }]}>Delete</Text>
          </Pressable>
        ) : null}

        <FoodPickerSheet
          visible={pickerOpen}
          onClose={() => setPickerOpen(false)}
          title={words.picker}
          foods={meals.pantry.foods}
          // A recipe is made of foods; a meal can have recipes in it too.
          recipes={kind === 'meal' ? meals.pantry.recipes : []}
          onPick={add}
          onNewFood={(draft) => foods.saveFood(draft)}
        />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  back: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 2, paddingVertical: 4, marginBottom: 8 },
  backLabel: TEXT.link,
  card: {
    borderRadius: RADIUS.card,
    borderWidth: LINE,
    paddingHorizontal: SPACE.cardX,
    paddingVertical: SPACE.cardY,
  },
  eyebrow: { ...TEXT.label },
  sectionLabel: { marginBottom: 8 },
  spaced: { marginTop: 16 },
  input: {
    height: SIZE.field,
    borderRadius: RADIUS.field,
    borderWidth: LINE,
    paddingHorizontal: 12,
    fontSize: TEXT.row.fontSize,
    fontWeight: '600',
  },
  // Lines only between the items: the label above and the button below set them off.
  item: { paddingVertical: 12 },
  // As near its label as a field is.
  itemFirst: { paddingTop: 0 },
  itemTop: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 2 },
  itemName: { ...TEXT.row, flex: 1 },
  // The icon has empty room on its right: this puts its edge at the divider's end.
  remove: { marginRight: -2 },
  itemServing: { ...TEXT.hint, flex: 1, textAlign: 'right' },
  itemBottom: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  addItem: {
    marginTop: 4,
    height: SIZE.field,
    borderRadius: RADIUS.field,
    borderWidth: LINE,
    borderStyle: 'dashed',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  addItemLabel: { ...TEXT.link },
  // Inside the card's well: set off by a line, not a box of its own.
  totals: { marginTop: 16, paddingTop: 14, borderTopWidth: LINE },
  totalRow: { gap: 4 },
  totalGap: { marginTop: 12 },
  // The icon has empty room on its left: this puts the can at the card's text edge.
  deleteButton: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', height: SIZE.small, marginTop: 16, marginLeft: -2 },
  deleteLabel: { ...TEXT.link },
});
