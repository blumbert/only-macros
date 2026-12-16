import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { DayKey } from '../date';
import type { FoodsStore } from '../foods';
import { buzzSuccess } from '../haptics';
import type { MealKind, MealsStore, Pickable } from '../meals';
import type { Totals } from '../storage';
import { useTheme } from '../theme';
import { MealShot, RecipeShot } from './FeatureShots';
import { MealEditor } from './MealEditor';
import { PremiumOffer } from './PremiumOffer';
import { FoodRow } from './SavedFoodForm';
import { Segmented } from './Segmented';
import { Sheet } from './Sheet';

type Props = {
  visible: boolean;
  onClose: () => void;
  /** Not subscribed: the page shows what it does, and the plans. */
  locked: boolean;
  foods: FoodsStore;
  meals: MealsStore;
  today: DayKey;
  onAdd: (day: DayKey, values: Totals, name?: string) => void;
  /** Re-read the subscription after a purchase or restore. */
  onChanged: () => void;
};

const TABS: { value: MealKind; label: string }[] = [
  { value: 'meal', label: 'Meals' },
  { value: 'recipe', label: 'Recipes' },
];

const INTRO: Record<MealKind, string> = {
  meal: 'Foods and recipes you often have together, like your usual breakfast. Tap + to add a whole meal to today, or pick it under Saved food on the main screen.',
  recipe: 'Dishes you make from your saved foods, worked out per serving. They’re with your saved foods too, and can go into meals.',
};

/** How long a meal's + shows its tick after adding it. */
const ADDED_MS = 1800;

/**
 * Meals & Recipes (Premium): the meals and recipes, a tab each, each opening
 * the editor in place of the list, like Saved foods. A meal's + adds it to
 * today in one go.
 */
export function MealsSheet({ visible, onClose, locked, foods, meals, today, onAdd, onChanged }: Props) {
  const { c } = useTheme();
  const [tab, setTab] = useState<MealKind>('meal');
  const [editing, setEditing] = useState<{ id: string | null } | null>(null);
  const [added, setAdded] = useState<string | null>(null);
  const addedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Opens on the list each time, on whichever tab was open last.
  useEffect(() => {
    if (visible) setEditing(null);
  }, [visible]);
  useEffect(() => () => {
    if (addedTimer.current) clearTimeout(addedTimer.current);
  }, []);

  if (locked) {
    return (
      <Sheet visible={visible} onClose={onClose} title="Meals & Recipes" closeLabel="Close">
        <LockedMeals visible={visible} onChanged={onChanged} />
      </Sheet>
    );
  }

  const list: Pickable[] = tab === 'meal' ? meals.pantry.meals : meals.pantry.recipes;
  const editingMeal = editing?.id ? meals.meals.find((m) => m.id === editing.id) : undefined;
  const noun = tab === 'meal' ? 'meal' : 'recipe';

  const addToToday = (meal: Pickable) => {
    onAdd(today, { c: meal.c, p: meal.p, f: meal.f }, meal.name);
    meals.markUsed(meal.id);
    buzzSuccess();
    setAdded(meal.id);
    if (addedTimer.current) clearTimeout(addedTimer.current);
    addedTimer.current = setTimeout(() => setAdded(null), ADDED_MS);
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Meals & Recipes"
      contentKey={editing ? `edit-${editing.id ?? 'new'}` : tab}
    >
      {editing ? (
        <MealEditor
          key={editing.id ?? `new-${tab}`}
          kind={editingMeal?.kind ?? tab}
          meal={editingMeal}
          foods={foods}
          meals={meals}
          onDone={() => setEditing(null)}
        />
      ) : (
        <>
          <Segmented options={TABS} value={tab} onChange={setTab} accessibilityLabel="Meals or recipes" />
          <Text style={[styles.intro, { color: c.muted }]}>{INTRO[tab]}</Text>

          <Pressable
            onPress={() => setEditing({ id: null })}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.addButton,
              { backgroundColor: c.accent, opacity: pressed ? 0.75 : 1 },
            ]}
          >
            <Ionicons name="add" size={22} color={c.onAccent} />
            <Text style={[styles.addLabel, { color: c.onAccent }]}>New {noun}</Text>
          </Pressable>

          {list.length === 0 ? (
            <Text style={[styles.empty, { color: c.faint }]}>
              {tab === 'meal'
                ? 'No meals yet. Make one from your saved foods and recipes, and next time it’s one tap.'
                : 'No recipes yet. Make one from your saved foods, and say how many servings it makes.'}
            </Text>
          ) : (
            <View style={[styles.list, { backgroundColor: c.surface, borderColor: c.border }]}>
              {list.map((item, i) => (
                <View
                  key={item.id}
                  style={[
                    styles.row,
                    i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border },
                  ]}
                >
                  <Pressable
                    onPress={() => setEditing({ id: item.id })}
                    accessibilityRole="button"
                    accessibilityLabel={`Edit ${item.name}`}
                    style={({ pressed }) => [styles.rowMain, { opacity: pressed ? 0.6 : 1 }]}
                  >
                    <FoodRow food={item} />
                    {tab === 'recipe' ? (
                      <Ionicons name="chevron-forward" size={16} color={c.faint} />
                    ) : null}
                  </Pressable>
                  {tab === 'meal' ? (
                    <Pressable
                      onPress={() => addToToday(item)}
                      hitSlop={8}
                      accessibilityRole="button"
                      accessibilityLabel={added === item.id ? `${item.name} added to today` : `Add ${item.name} to today`}
                      style={({ pressed }) => [
                        styles.quickAdd,
                        {
                          backgroundColor: added === item.id ? c.surfaceAlt : c.accent,
                          opacity: pressed ? 0.7 : 1,
                        },
                      ]}
                    >
                      <Ionicons
                        name={added === item.id ? 'checkmark' : 'add'}
                        size={20}
                        color={added === item.id ? c.macro.p : c.onAccent}
                      />
                    </Pressable>
                  ) : null}
                </View>
              ))}
            </View>
          )}
        </>
      )}
    </Sheet>
  );
}

/**
 * Meals & Recipes for someone not subscribed: what it does, with the example
 * breakfast drawn like the real page, and the plans underneath.
 */
function LockedMeals({ visible, onChanged }: { visible: boolean; onChanged: () => void }) {
  const { c } = useTheme();
  return (
    <>
      <Text style={[styles.lockedEyebrow, { color: c.muted }]}>PREMIUM</Text>
      <Text style={[styles.lockedHeadline, { color: c.text }]}>Your usual meals,{'\n'}in one tap.</Text>
      <Text style={[styles.lockedIntro, { color: c.muted }]}>
        Save what you often eat together, like your usual breakfast, from your saved foods, and add
        the whole meal to your day at once. Make recipes too, worked out per serving.
      </Text>

      <Text style={[styles.lockedSection, { color: c.muted }]}>A MEAL</Text>
      <MealShot />
      <Text style={[styles.lockedSection, { color: c.muted }]}>A RECIPE IN IT</Text>
      <RecipeShot />

      <View style={styles.alsoRow}>
        <Ionicons name="star-outline" size={15} color={c.muted} />
        <Text style={[styles.alsoText, { color: c.muted }]}>
          Premium also includes Smart Search, Daily Targets and Runner fueling.
        </Text>
      </View>

      <PremiumOffer visible={visible} premium={false} managementUrl={null} onChanged={onChanged} />
    </>
  );
}

const styles = StyleSheet.create({
  intro: { fontSize: 13, fontWeight: '500', lineHeight: 18, marginTop: 10, marginBottom: 14, paddingHorizontal: 4 },
  addButton: {
    height: 50,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  addLabel: { fontSize: 16, fontWeight: '700' },
  empty: { marginTop: 18, fontSize: 14, fontWeight: '500', lineHeight: 20, paddingHorizontal: 4 },
  list: {
    marginTop: 14,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth * 2,
    paddingHorizontal: 16,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12 },
  quickAdd: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  lockedEyebrow: { fontSize: 10, fontWeight: '700', letterSpacing: 1, marginTop: 4, paddingHorizontal: 4 },
  lockedHeadline: { fontSize: 24, fontWeight: '800', letterSpacing: -0.4, marginTop: 4, paddingHorizontal: 4 },
  lockedIntro: { fontSize: 14, fontWeight: '500', lineHeight: 20, marginTop: 8, paddingHorizontal: 4 },
  lockedSection: { fontSize: 10, fontWeight: '700', letterSpacing: 1, marginTop: 18, paddingHorizontal: 4 },
  alsoRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 18, paddingHorizontal: 4 },
  alsoText: { flex: 1, fontSize: 13, fontWeight: '500', lineHeight: 18 },
});
