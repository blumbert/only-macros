import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { confirmDestructive } from '../confirm';
import type { FoodsStore } from '../foods';
import { parseMacroInput } from '../macroInput';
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
import { calories, MAX_NAME, type Totals } from '../storage';
import {
  formatGrams,
  formatNumber,
  inset,
  LINE,
  lift,
  MACROS,
  NUMBERS,
  primary,
  RADIUS,
  SIZE,
  SPACE,
  TEXT,
  useTheme,
} from '../theme';
import { DoneTextInput } from './DoneTextInput';
import { FoodPickerSheet } from './FoodPicker';
import { ServingsInput } from './ServingsInput';

/** A line of the editor: the item, and its servings as typed. */
type Row = MealItem & { key: string; amount: string };

let rowCounter = 0;
const rowKey = () => `row-${(rowCounter++).toString(36)}`;

const typedAmount = (n: number) => String(Math.round(n * 100) / 100);

const WORDS: Record<MealKind, { noun: string; placeholder: string; items: string; add: string; picker: string }> = {
  meal: {
    noun: 'meal',
    placeholder: 'Name',
    items: 'In This Meal',
    add: 'Add a food or recipe',
    picker: 'Add to meal',
  },
  recipe: {
    noun: 'recipe',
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
 * be made right here, which saves it to the foods too.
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
  /** Saved, deleted or cancelled. */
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

  const items: MealItem[] = rows.map((r) => ({ ...r, servings: parseMacroInput(r.amount) }));
  const counted = items.filter((i) => i.servings > 0);
  const makesNumber = parseMacroInput(makes);
  const total = mealTotals({ items: counted }, meals.lookup);
  const each = perServing({ items: counted, makes: makesNumber || 1 }, meals.lookup);
  const canSave = !!name.trim() && counted.length > 0 && (kind === 'meal' || makesNumber > 0);

  const add = (picked: Pickable) => {
    setPickerOpen(false);
    setRows((prev) => {
      // Picked again: one more serving of it, rather than a second line.
      const existing = prev.find((r) => r.ref === picked.id);
      if (existing) {
        return prev.map((r) =>
          r === existing ? { ...r, amount: typedAmount(parseMacroInput(r.amount) + 1) } : r,
        );
      }
      if (prev.length >= MAX_ITEMS) return prev;
      return [
        ...prev,
        { key: rowKey(), ref: picked.id, servings: 1, amount: '1', name: picked.name, c: picked.c, p: picked.p, f: picked.f },
      ];
    });
  };

  const save = () => {
    if (!canSave) return;
    meals.saveMeal({ kind, name, items: counted, makes: kind === 'recipe' ? makesNumber : 1 }, meal?.id);
    onDone();
  };

  const remove = () => {
    if (!meal) return;
    const inMeals =
      kind === 'recipe' ? meals.mealsOnly.filter((m) => m.items.some((i) => i.ref === meal.id)).length : 0;
    confirmDestructive({
      title: `Delete ${meal.name}?`,
      message:
        inMeals > 0
          ? `${inMeals === 1 ? 'A meal uses' : `${inMeals} meals use`} it. They keep its macros.`
          : undefined,
      confirmLabel: 'Delete',
      onConfirm: () => {
        meals.removeMeal(meal.id);
        onDone();
      },
    });
  };

  return (
    <View style={[styles.card, inset(c, isDark)]}>
      <Text style={[styles.eyebrow, styles.sectionLabel, { color: c.muted }]}>
        {meal ? `Edit ${words.noun === 'meal' ? 'Meal' : 'Recipe'}` : `New ${words.noun === 'meal' ? 'Meal' : 'Recipe'}`}
      </Text>
      <DoneTextInput
        value={name}
        onChangeText={setName}
        placeholder={words.placeholder}
        placeholderTextColor={c.faint}
        selectionColor={c.text}
        maxLength={MAX_NAME}
        returnKeyType="done"
        accessibilityLabel={`${words.noun === 'meal' ? 'Meal' : 'Recipe'} name`}
        style={[styles.input, { color: c.text, backgroundColor: c.surface, borderColor: c.border }]}
      />

      {kind === 'recipe' ? (
        <>
          <Text style={[styles.eyebrow, styles.sectionLabel, styles.spaced, { color: c.muted }]}>Servings</Text>
          <ServingsInput value={makes} onChange={setMakes} noUnit />
        </>
      ) : null}

      <Text style={[styles.eyebrow, styles.sectionLabel, styles.spaced, { color: c.muted }]}>{words.items}</Text>
      {rows.length === 0 ? null : (
        <View>
          {rows.map((row, i) => {
            const live = liveItem({ ...row, servings: parseMacroInput(row.amount) }, meals.lookup);
            const amount = live.servings;
            // What that many servings comes to in the food's own words ("¼ cup",
            // "3 large"). A recipe, or a food with no serving size, is counted
            // in servings.
            const serving = amount > 0 ? amountText(amount, servingOf.get(row.ref)) : null;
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
                    onChange={(value) =>
                      setRows((prev) => prev.map((r) => (r.key === row.key ? { ...r, amount: value } : r)))
                    }
                    compact
                    noUnit
                  />
                  <Text style={[styles.itemServing, { color: c.muted }]} numberOfLines={1}>
                    {recipeIds.has(row.ref) ? (serving ? `Recipe · ${serving}` : 'Recipe') : serving}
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

      {counted.length > 0 ? (
        <View style={[styles.totals, { borderTopColor: c.border }]}>
          <View style={styles.totalRow}>
            <Text style={[styles.eyebrow, { color: c.muted }]}>
              {kind === 'recipe' ? 'Whole Recipe' : 'Whole Meal'}
            </Text>
            <MacroLine totals={total} />
          </View>
          {/* Making one serving, the whole recipe is the serving: no second line saying so. */}
          {kind === 'recipe' && makesNumber > 0 && makesNumber !== 1 ? (
            <View style={[styles.totalRow, styles.totalGap]}>
              <Text style={[styles.eyebrow, { color: c.muted }]}>
                Per Serving · {makesText(makesNumber)}
              </Text>
              <MacroLine totals={each} />
            </View>
          ) : null}
        </View>
      ) : null}

      <View style={styles.formActions}>
        {meal ? (
          <Pressable onPress={remove} hitSlop={8} accessibilityRole="button" style={styles.deleteButton}>
            <Ionicons name="trash-outline" size={18} color={c.muted} />
            <Text style={[styles.deleteLabel, { color: c.muted }]}>Delete</Text>
          </Pressable>
        ) : (
          <View />
        )}
        <View style={styles.formButtons}>
          <Pressable
            onPress={onDone}
            hitSlop={8}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.secondary,
              { backgroundColor: c.surface, borderColor: c.border, opacity: pressed ? 0.6 : 1 },
              lift(isDark),
            ]}
          >
            <Text style={[styles.secondaryLabel, { color: c.text }]}>Cancel</Text>
          </Pressable>
          <Pressable
            onPress={save}
            disabled={!canSave}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.primary,
              { backgroundColor: primary(c, canSave).fill, opacity: pressed ? 0.8 : 1 },
            ]}
          >
            <Text style={[styles.primaryLabel, { color: primary(c, canSave).ink }]}>Save</Text>
          </Pressable>
        </View>
      </View>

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
  );
}

/** "47.2C 42P 20.8F · 560 kcal", in the macros' colours. */
export function MacroLine({ totals, small }: { totals: Totals; small?: boolean }) {
  const { c } = useTheme();
  return (
    <View style={styles.lineRow}>
      {MACROS.map((m) => (
        <Text key={m.key} style={[small ? styles.lineSmall : [styles.line, styles.lineMacro], { color: c.macro[m.key] }]}>
          {formatGrams(Math.round(totals[m.key] * 10) / 10)}
          {m.letter}
        </Text>
      ))}
      <Text style={[styles.kcal, !small && styles.kcalEnd, { color: c.muted }]}>
        {formatNumber(calories(totals))} kcal
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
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
  lineRow: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 10 },
  line: { fontSize: 18, fontWeight: '700', fontVariant: ['tabular-nums'], fontFamily: NUMBERS },
  // As wide as most amounts, so a recipe's two totals line up in columns.
  lineMacro: { minWidth: 52 },
  lineSmall: { fontSize: 13, fontWeight: '600', fontVariant: ['tabular-nums'], fontFamily: NUMBERS },
  // The calories stay the quieter part of a total.
  kcal: { fontSize: 13, fontWeight: '600', fontVariant: ['tabular-nums'], fontFamily: NUMBERS },
  kcalEnd: { marginLeft: 'auto' },
  formActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 16,
  },
  formButtons: { flexDirection: 'row', gap: 8 },
  // The icon has empty room on its left: this puts the can at the card's text edge.
  deleteButton: { flexDirection: 'row', alignItems: 'center', gap: 4, height: SIZE.small, marginLeft: -2 },
  deleteLabel: { ...TEXT.link },
  secondary: {
    height: SIZE.small,
    minWidth: 84,
    paddingHorizontal: 16,
    borderRadius: RADIUS.field,
    borderWidth: LINE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryLabel: { ...TEXT.link },
  primary: {
    height: SIZE.small,
    minWidth: 84,
    paddingHorizontal: 16,
    borderRadius: RADIUS.field,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryLabel: { ...TEXT.link },
});
