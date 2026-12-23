import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { FoodsStore } from '../foods';
import type { MealKind, MealsStore, Pickable } from '../meals';
import { inset, LINE, RADIUS, SIZE, SPACE, TEXT, useTheme } from '../theme';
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
  /** Re-read the subscription after a purchase or restore. */
  onChanged: () => void;
  /** Open straight on a new one of these, rather than the list. */
  startNew?: MealKind | null;
};

const TABS: { value: MealKind; label: string }[] = [
  { value: 'meal', label: 'Meals' },
  { value: 'recipe', label: 'Recipes' },
];


/**
 * Meals & Recipes (Premium): the meals and recipes, a tab each, each opening
 * the editor in place of the list, like Saved foods. Meals are added to a
 * day from the home screen's Saved food picker, where their amounts can be
 * changed first.
 */
export function MealsSheet({ visible, onClose, locked, foods, meals, onChanged, startNew }: Props) {
  const { c, isDark } = useTheme();
  const [tab, setTab] = useState<MealKind>('meal');
  const [editing, setEditing] = useState<{ id: string | null } | null>(null);

  // Opens on the list each time, on whichever tab was open last, or on a new
  // one when asked.
  useEffect(() => {
    if (!visible) return;
    if (startNew) setTab(startNew);
    setEditing(startNew ? { id: null } : null);
  }, [visible, startNew]);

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

          {list.length === 0 ? null : (
            <View style={[styles.list, inset(c, isDark)]}>
              {list.map((item, i) => (
                <View
                  key={item.id}
                  style={[
                    styles.row,
                    i > 0 && { borderTopWidth: LINE, borderTopColor: c.border },
                  ]}
                >
                  <Pressable
                    onPress={() => setEditing({ id: item.id })}
                    accessibilityRole="button"
                    accessibilityLabel={`Edit ${item.name}`}
                    style={({ pressed }) => [styles.rowMain, { opacity: pressed ? 0.6 : 1 }]}
                  >
                    <FoodRow food={item} />
                    <Ionicons name="chevron-forward" size={16} color={c.faint} style={styles.chevron} />
                  </Pressable>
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
      <Text style={[styles.lockedEyebrow, { color: c.muted }]}>Premium</Text>
      <Text style={[styles.lockedHeadline, { color: c.text }]}>Your usual meals,{'\n'}in one tap.</Text>

      <Text style={[styles.lockedSection, { color: c.muted }]}>A Meal</Text>
      <MealShot style={styles.lockedShot} />
      <Text style={[styles.lockedSection, { color: c.muted }]}>A Recipe in It</Text>
      <RecipeShot style={styles.lockedShot} />

      <View style={styles.alsoRow}>
        <Ionicons name="star-outline" size={15} color={c.muted} style={styles.alsoIcon} />
        <Text style={[styles.alsoText, { color: c.muted }]}>
          Plus Smart Search, Daily Targets and Runner fueling.
        </Text>
      </View>

      <PremiumOffer visible={visible} premium={false} managementUrl={null} onChanged={onChanged} />
    </>
  );
}

const styles = StyleSheet.create({
  addButton: {
    height: SIZE.button,
    marginTop: SPACE.cards,
    borderRadius: RADIUS.button,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  addLabel: { ...TEXT.button },
  list: {
    marginTop: SPACE.cards,
    borderRadius: RADIUS.card,
    borderWidth: LINE,
    paddingHorizontal: SPACE.cardX,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12 },
  // The icon has empty room on its right: this puts its tip at the divider's end.
  chevron: { marginRight: -4 },
  lockedEyebrow: { ...TEXT.label, marginTop: 4, paddingHorizontal: 4 },
  lockedHeadline: { fontSize: 24, fontWeight: '700', letterSpacing: -0.4, marginTop: 4, paddingHorizontal: 4 },
  lockedSection: { ...TEXT.label, marginTop: SPACE.section, paddingHorizontal: 4 },
  // Flat, like every other card on a page.
  lockedShot: { borderWidth: 0 },
  alsoRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: SPACE.section, paddingHorizontal: 4 },
  // Level with the middle of the first line of text.
  alsoIcon: { marginTop: 1 },
  alsoText: { ...TEXT.hint, flex: 1 },
});
