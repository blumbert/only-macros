import { Ionicons } from '@expo/vector-icons';
import { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Food, FoodDraft } from '../foods';
import type { Pickable } from '../meals';
import { useTheme } from '../theme';
import { FoodForm, FoodRow } from './SavedFoodForm';
import { ServingsInput } from './ServingsInput';
import { KeyboardScrollView } from './KeyboardDone';
import { DoneTextInput } from './DoneTextInput';

/** Search shows once the list is long enough to need it. */
const SEARCH_FROM = 8;

/**
 * The small saved-food line under the main screen's macro fields. Empty, it's
 * a single quiet button; with a food picked, it shows the food and how many
 * servings, and the fields above hold the grams for that many.
 */
export function SavedFoodBar({
  picked,
  servings,
  onOpen,
  onServingsChange,
  onClear,
}: {
  picked: Food | null;
  servings: string;
  onOpen: () => void;
  onServingsChange: (value: string) => void;
  onClear: () => void;
}) {
  const { c } = useTheme();

  if (!picked) {
    return (
      <Pressable
        onPress={onOpen}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel="Pick a saved food"
        style={({ pressed }) => [styles.pickButton, { opacity: pressed ? 0.6 : 1 }]}
      >
        <Ionicons name="bookmark-outline" size={15} color={c.muted} />
        <Text style={[styles.pickLabel, { color: c.muted }]}>Saved food</Text>
        <Ionicons name="chevron-down" size={13} color={c.faint} />
      </Pressable>
    );
  }

  return (
    <View style={styles.pickedRow}>
      <Pressable
        onPress={onOpen}
        accessibilityRole="button"
        accessibilityLabel={`${picked.name}. Pick a different saved food`}
        style={({ pressed }) => [
          styles.pickedName,
          { backgroundColor: c.surface, borderColor: c.border, opacity: pressed ? 0.6 : 1 },
        ]}
      >
        <Ionicons name="bookmark" size={13} color={c.muted} />
        <Text style={[styles.pickedText, { color: c.text }]} numberOfLines={1}>
          {picked.name}
        </Text>
        <Pressable
          onPress={onClear}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Clear saved food"
        >
          <Ionicons name="close-circle" size={17} color={c.faint} />
        </Pressable>
      </Pressable>
      <ServingsInput value={servings} onChange={onServingsChange} compact />
    </View>
  );
}

type Section = { key: string; heading: string; items: Pickable[] };

/**
 * Picking a saved food, recipe or meal, each in its own section, A to Z. With
 * `onNewFood`, a food that isn't saved yet can be made here too: it's saved
 * to the foods, then picked. With `onNewRecipe`, there's a button for that too;
 * both sit under the list.
 */
export function FoodPickerSheet({
  visible,
  onClose,
  foods,
  recipes = [],
  meals = [],
  onPick,
  title = 'Pick a saved food',
  onNewFood,
  onNewRecipe,
}: {
  visible: boolean;
  onClose: () => void;
  foods: Pickable[];
  recipes?: Pickable[];
  meals?: Pickable[];
  onPick: (food: Pickable) => void;
  title?: string;
  onNewFood?: (draft: FoodDraft) => Food | null;
  /** Make a recipe (the picker is left for the recipe editor). */
  onNewRecipe?: () => void;
}) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const [creating, setCreating] = useState(false);

  // Starts fresh each time it opens. Keyed on `visible` rather than the
  // Modal's onShow, which fires once the slide-in ends (so a quick tap before
  // then was undone) and which react-native-web doesn't reliably fire.
  useEffect(() => {
    if (!visible) return;
    setQuery('');
    setCreating(false);
  }, [visible]);

  const count = foods.length + recipes.length + meals.length;
  const sections = useMemo(() => {
    const q = query.trim().toLowerCase();
    const match = (list: Pickable[]) => (q ? list.filter((f) => f.name.toLowerCase().includes(q)) : list);
    const all: Section[] = [
      { key: 'meals', heading: 'MEALS', items: match(meals) },
      { key: 'foods', heading: 'FOODS', items: match(foods) },
      { key: 'recipes', heading: 'RECIPES', items: match(recipes) },
    ];
    return all.filter((s) => s.items.length > 0);
  }, [foods, recipes, meals, query]);
  // Headings only once there's more than one kind of thing to tell apart.
  const headed = recipes.length > 0 || meals.length > 0;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View
        style={[
          styles.sheet,
          { backgroundColor: c.bg, paddingTop: Platform.OS === 'android' ? insets.top : 0 },
        ]}
      >
        <View style={[styles.sheetHeader, { borderBottomColor: c.border }]}>
          <Text style={[styles.sheetTitle, { color: c.text }]}>{title}</Text>
          <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button">
            <Text style={[styles.done, { color: c.text }]}>Cancel</Text>
          </Pressable>
        </View>

        <KeyboardScrollView
          contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 32 }]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          <View style={styles.content}>
            {creating && onNewFood ? (
              <FoodForm
                onSave={(draft) => {
                  const food = onNewFood(draft);
                  if (food) onPick(food);
                }}
                onCancel={() => setCreating(false)}
              />
            ) : (
              <>

                {count >= SEARCH_FROM ? (
                  <View style={[styles.search, { backgroundColor: c.surface, borderColor: c.border }]}>
                    <Ionicons name="search" size={16} color={c.faint} />
                    <DoneTextInput
                      value={query}
                      onChangeText={setQuery}
                      placeholder="Search"
                      placeholderTextColor={c.faint}
                      selectionColor={c.text}
                      autoCorrect={false}
                      returnKeyType="search"
                      accessibilityLabel="Search saved foods"
                      style={[styles.searchInput, { color: c.text }]}
                    />
                  </View>
                ) : null}

                {count === 0 ? (
                  <Text style={[styles.empty, { color: c.faint }]}>
                    No saved foods yet.
                  </Text>
                ) : sections.length === 0 ? (
                  <Text style={[styles.empty, { color: c.faint }]}>Nothing matches.</Text>
                ) : (
                  sections.map((section) => (
                    <View key={section.key} style={styles.section}>
                      {headed ? (
                        <Text style={[styles.heading, { color: c.muted }]}>{section.heading}</Text>
                      ) : null}
                      <View style={[styles.list, { backgroundColor: c.surface, borderColor: c.border }]}>
                        {section.items.map((food, i) => (
                          <Pressable
                            key={food.id}
                            onPress={() => onPick(food)}
                            accessibilityRole="button"
                            accessibilityLabel={`Pick ${food.name}`}
                            style={({ pressed }) => [
                              styles.row,
                              i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border },
                              { opacity: pressed ? 0.6 : 1 },
                            ]}
                          >
                            <FoodRow food={food} />
                          </Pressable>
                        ))}
                      </View>
                    </View>
                  ))
                )}

                {onNewFood || onNewRecipe ? (
                  <View style={styles.newRow}>
                    {onNewFood ? (
                      <Pressable
                        onPress={() => setCreating(true)}
                        accessibilityRole="button"
                        style={({ pressed }) => [
                          styles.newFood,
                          { borderColor: c.border, opacity: pressed ? 0.6 : 1 },
                        ]}
                      >
                        <Ionicons name="add" size={18} color={c.text} />
                        <Text style={[styles.newFoodLabel, { color: c.text }]}>New food</Text>
                      </Pressable>
                    ) : null}
                    {onNewRecipe ? (
                      <Pressable
                        onPress={onNewRecipe}
                        accessibilityRole="button"
                        style={({ pressed }) => [
                          styles.newFood,
                          { borderColor: c.border, opacity: pressed ? 0.6 : 1 },
                        ]}
                      >
                        <Ionicons name="add" size={18} color={c.text} />
                        <Text style={[styles.newFoodLabel, { color: c.text }]}>New recipe</Text>
                      </Pressable>
                    ) : null}
                  </View>
                ) : null}
              </>
            )}
          </View>
        </KeyboardScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  pickButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  pickLabel: { fontSize: 14, fontWeight: '600' },
  pickedRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  pickedName: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 34,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth * 2,
    paddingHorizontal: 10,
  },
  pickedText: { flex: 1, fontSize: 14, fontWeight: '700' },
  sheet: { flex: 1 },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  sheetTitle: { fontSize: 18, fontWeight: '700' },
  done: { fontSize: 16, fontWeight: '600' },
  scroll: { paddingHorizontal: 16, paddingTop: 12 },
  content: { width: '100%', maxWidth: 560, alignSelf: 'center' },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 44,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth * 2,
    paddingHorizontal: 12,
    marginBottom: 14,
  },
  searchInput: { flex: 1, fontSize: 16, fontWeight: '500', padding: 0 },
  empty: { marginTop: 8, fontSize: 14, fontWeight: '500', lineHeight: 20, paddingHorizontal: 4 },
  section: { marginBottom: 14 },
  heading: { fontSize: 10, fontWeight: '700', letterSpacing: 1, marginBottom: 8, paddingHorizontal: 4 },
  list: { borderRadius: 20, borderWidth: StyleSheet.hairlineWidth * 2, paddingHorizontal: 16 },
  newRow: { flexDirection: 'row', gap: 10, marginTop: 4, marginBottom: 14 },
  newFood: {
    flex: 1,
    height: 44,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderStyle: 'dashed',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  newFoodLabel: { fontSize: 15, fontWeight: '600' },
  row: { paddingVertical: 12 },
});
