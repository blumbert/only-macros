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
import { formatGrams, formatNumber, MACROS, useTheme } from '../theme';
import { DoneTextInput } from './DoneTextInput';
import { FoodPickerSheet } from './FoodPicker';
import { ServingsInput } from './ServingsInput';

/** A line of the editor: the item, and its servings as typed. */
type Row = MealItem & { key: string; amount: string };

let rowCounter = 0;
const rowKey = () => `row-${(rowCounter++).toString(36)}`;

const typedAmount = (n: number) => String(Math.round(n * 100) / 100);

const WORDS: Record<MealKind, { noun: string; placeholder: string; items: string; add: string; picker: string; empty: string }> = {
  meal: {
    noun: 'meal',
    placeholder: 'Name, e.g. Usual breakfast',
    items: 'IN THIS MEAL',
    add: 'Add a food or recipe',
    picker: 'Add to meal',
    empty: 'Add the foods and recipes you usually have together, and how much of each.',
  },
  recipe: {
    noun: 'recipe',
    placeholder: 'Name, e.g. Scrambled eggs',
    items: 'INGREDIENTS',
    add: 'Add an ingredient',
    picker: 'Add an ingredient',
    empty: 'Add what goes into it from your saved foods, and how much of each.',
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
  const { c } = useTheme();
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
          ? `It’s in ${inMeals === 1 ? 'a meal' : `${inMeals} meals`}, which keep its numbers as they are now. Entries already in your log stay as they are too.`
          : 'Entries already in your log stay as they are.',
      confirmLabel: 'Delete',
      onConfirm: () => {
        meals.removeMeal(meal.id);
        onDone();
      },
    });
  };

  return (
    <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
      <Text style={[styles.eyebrow, styles.sectionLabel, { color: c.muted }]}>
        {meal ? `EDIT ${words.noun.toUpperCase()}` : `NEW ${words.noun.toUpperCase()}`}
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
        style={[styles.input, { color: c.text, backgroundColor: c.surfaceAlt, borderColor: c.border }]}
      />

      {kind === 'recipe' ? (
        <>
          <Text style={[styles.eyebrow, styles.sectionLabel, styles.spaced, { color: c.muted }]}>MAKES</Text>
          <ServingsInput value={makes} onChange={setMakes} />
        </>
      ) : null}

      <Text style={[styles.eyebrow, styles.sectionLabel, styles.spaced, { color: c.muted }]}>{words.items}</Text>
      {rows.length === 0 ? (
        <Text style={[styles.hint, { color: c.faint }]}>{words.empty}</Text>
      ) : (
        <View style={[styles.items, { borderColor: c.border }]}>
          {rows.map((row, i) => {
            const live = liveItem({ ...row, servings: parseMacroInput(row.amount) }, meals.lookup);
            const amount = live.servings;
            // What that many servings comes to in the food's own words ("¼ cup",
            // "3 large"). A recipe, or a food with no serving size, is counted
            // in servings by the stepper alone.
            const serving = recipeIds.has(row.ref)
              ? 'Recipe'
              : amount > 0 && servingOf.get(row.ref)
                ? amountText(amount, servingOf.get(row.ref))
                : null;
            return (
              <View
                key={row.key}
                style={[styles.item, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border }]}
              >
                <View style={styles.itemTop}>
                  <View style={styles.flex}>
                    <Text style={[styles.itemName, { color: c.text }]} numberOfLines={1}>
                      {live.name}
                    </Text>
                    {serving ? (
                      <Text style={[styles.itemServing, { color: c.faint }]} numberOfLines={1}>
                        {serving}
                      </Text>
                    ) : null}
                  </View>
                  <Pressable
                    onPress={() => setRows((prev) => prev.filter((r) => r.key !== row.key))}
                    hitSlop={10}
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${live.name}`}
                  >
                    <Ionicons name="close-circle" size={20} color={c.faint} />
                  </Pressable>
                </View>
                <View style={styles.itemBottom}>
                  <ServingsInput
                    value={row.amount}
                    onChange={(value) =>
                      setRows((prev) => prev.map((r) => (r.key === row.key ? { ...r, amount: value } : r)))
                    }
                    compact
                  />
                  <MacroLine
                    totals={{ c: live.c * amount, p: live.p * amount, f: live.f * amount }}
                    small
                  />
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
          { borderColor: c.border, opacity: rows.length >= MAX_ITEMS ? 0.35 : pressed ? 0.6 : 1 },
        ]}
      >
        <Ionicons name="add" size={18} color={c.text} />
        <Text style={[styles.addItemLabel, { color: c.text }]}>{words.add}</Text>
      </Pressable>

      {counted.length > 0 ? (
        <View style={[styles.totals, { backgroundColor: c.surfaceAlt }]}>
          <View style={styles.totalRow}>
            <Text style={[styles.eyebrow, { color: c.muted }]}>
              {kind === 'recipe' ? 'WHOLE RECIPE' : 'WHOLE MEAL'}
            </Text>
            <MacroLine totals={total} />
          </View>
          {/* Making one serving, the whole recipe is the serving: no second line saying so. */}
          {kind === 'recipe' && makesNumber > 0 && makesNumber !== 1 ? (
            <View style={[styles.totalRow, styles.totalGap]}>
              <Text style={[styles.eyebrow, { color: c.muted }]}>
                PER SERVING · {makesText(makesNumber).toUpperCase()}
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
            style={({ pressed }) => [styles.secondary, { borderColor: c.border, opacity: pressed ? 0.6 : 1 }]}
          >
            <Text style={[styles.secondaryLabel, { color: c.text }]}>Cancel</Text>
          </Pressable>
          <Pressable
            onPress={save}
            disabled={!canSave}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.primary,
              { backgroundColor: c.accent, opacity: !canSave ? 0.3 : pressed ? 0.75 : 1 },
            ]}
          >
            <Text style={[styles.primaryLabel, { color: c.onAccent }]}>Save</Text>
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
  const size = small ? styles.lineSmall : styles.line;
  return (
    <View style={styles.lineRow}>
      {MACROS.map((m) => (
        <Text key={m.key} style={[size, { color: c.macro[m.key] }]}>
          {formatGrams(Math.round(totals[m.key] * 10) / 10)}
          {m.letter}
        </Text>
      ))}
      <Text style={[size, styles.kcal, { color: c.muted }]}>{formatNumber(calories(totals))} kcal</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: {
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth * 2,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  eyebrow: { fontSize: 10, fontWeight: '700', letterSpacing: 1 },
  sectionLabel: { marginBottom: 8 },
  spaced: { marginTop: 16 },
  hint: { fontSize: 13, fontWeight: '500', lineHeight: 18 },
  input: {
    height: 46,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth * 2,
    paddingHorizontal: 12,
    fontSize: 16,
    fontWeight: '600',
  },
  items: { borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth },
  item: { paddingVertical: 10 },
  itemTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  itemName: { fontSize: 15, fontWeight: '700' },
  itemServing: { fontSize: 12, fontWeight: '500', marginTop: 1 },
  itemBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 8,
  },
  addItem: {
    marginTop: 12,
    height: 44,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderStyle: 'dashed',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  addItemLabel: { fontSize: 15, fontWeight: '600' },
  totals: { marginTop: 14, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 10 },
  totalRow: { gap: 4 },
  totalGap: { marginTop: 10 },
  lineRow: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 10 },
  line: { fontSize: 15, fontWeight: '800', fontVariant: ['tabular-nums'] },
  lineSmall: { fontSize: 13, fontWeight: '700', fontVariant: ['tabular-nums'] },
  kcal: { fontWeight: '600' },
  formActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 18,
  },
  formButtons: { flexDirection: 'row', gap: 8 },
  deleteButton: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  deleteLabel: { fontSize: 14, fontWeight: '600' },
  secondary: {
    height: 40,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth * 2,
    justifyContent: 'center',
  },
  secondaryLabel: { fontSize: 15, fontWeight: '600' },
  primary: { height: 40, paddingHorizontal: 20, borderRadius: 12, justifyContent: 'center' },
  primaryLabel: { fontSize: 15, fontWeight: '700' },
});
