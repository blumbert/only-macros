import { Ionicons } from '@expo/vector-icons';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Keyboard,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Food, FoodDraft } from '../foods';
import type { MealsStore, Pickable } from '../meals';
import { pickNote, pickName, pickTotals, startPick, withRow, withServings, type Pick as Ticked } from '../picking';
import type { Totals } from '../storage';
import { inset, LINE, lift, RADIUS, SIZE, SPACE, TEXT, useTheme } from '../theme';
import { PickRow } from './PickRow';
import { FoodForm, FoodRow } from './SavedFoodForm';
import { ServingsInput } from './ServingsInput';
import { KeyboardScrollView } from './KeyboardDone';
import { DoneTextInput } from './DoneTextInput';
import { TodayItems } from './TodayChanges';

/** Search shows once the list is long enough to need it. */
const SEARCH_FROM = 8;

/** Phones narrower than this leave off the word "servings", so the food's name can be read. */
const UNIT_FROM = 360;

/** The quiet button that opens the saved foods. */
export function SavedFoodLink({ onOpen }: { onOpen: () => void }) {
  const { c } = useTheme();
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

/**
 * The small saved-food line under the Calendar's fields to add to a day.
 * Empty, it's the quiet button; with a food picked, it shows the food and how
 * many servings, and the fields above hold the grams for that many.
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
  const { c, isDark } = useTheme();
  const { width } = useWindowDimensions();

  if (!picked) return <SavedFoodLink onOpen={onOpen} />;

  return (
    <View style={styles.pickedRow}>
      <Pressable
        onPress={onOpen}
        hitSlop={{ top: 6, bottom: 6 }}
        accessibilityRole="button"
        accessibilityLabel={`${picked.name}. Pick a different saved food`}
        style={({ pressed }) => [
          styles.pickedName,
          { backgroundColor: c.surface, borderColor: c.border, opacity: pressed ? 0.6 : 1 },
          lift(isDark),
        ]}
      >
        <Ionicons name="bookmark" size={13} color={c.muted} />
        <Text style={[styles.pickedText, { color: c.text }]} numberOfLines={1}>
          {picked.name}
        </Text>
        <Pressable
          onPress={onClear}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Clear saved food"
        >
          <Ionicons name="close-circle" size={17} color={c.faint} />
        </Pressable>
      </Pressable>
      <ServingsInput value={servings} onChange={onServingsChange} compact noUnit={width < UNIT_FROM} />
    </View>
  );
}

/** A ticked food, ready for the log. */
export type Picked = { values: Totals; name: string; foodId: string };

/** Ticking several and adding them all at once, in place of picking one. */
type Several = {
  /** "Add to today" */
  label: string;
  store: Pick<MealsStore, 'meals' | 'recipes' | 'lookup'>;
  onAdd: (picked: Picked[]) => void;
};

type Section = { key: string; heading: string; items: Pickable[]; newLabel: string; onNew?: () => void };

/**
 * Picking a saved food, recipe or meal, each in its own section, A to Z. With
 * `onNewFood`, a food that isn't saved yet can be made here too: it's saved
 * to the foods, then picked. `onNewRecipe` and `onNewMeal` add the same small
 * link beside their sections' labels, or in place of a list that's empty.
 * With `several`, foods are ticked, each with its servings, and one button at
 * the bottom adds them all.
 */
export function FoodPickerSheet({
  visible,
  onClose,
  foods,
  recipes = [],
  meals = [],
  onPick,
  several,
  title = 'Pick a saved food',
  onNewFood,
  onNewRecipe,
  onNewMeal,
}: {
  visible: boolean;
  onClose: () => void;
  foods: Pickable[];
  recipes?: Pickable[];
  meals?: Pickable[];
  onPick?: (food: Pickable) => void;
  several?: Several;
  title?: string;
  onNewFood?: (draft: FoodDraft) => Food | null;
  /** Make a recipe (the picker is left for the recipe editor). */
  onNewRecipe?: () => void;
  /** Make a meal, likewise. */
  onNewMeal?: () => void;
}) {
  const { c, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const [creating, setCreating] = useState(false);
  // In the order they were ticked, which is the order they're added.
  const [ticked, setTicked] = useState<Ticked[]>([]);
  // A second tap while the page slides away doesn't add them again.
  const added = useRef(false);

  // Starts fresh each time it opens. Keyed on `visible` rather than the
  // Modal's onShow, which fires once the slide-in ends (so a quick tap before
  // then was undone) and which react-native-web doesn't reliably fire.
  useEffect(() => {
    if (!visible) return;
    setQuery('');
    setCreating(false);
    setTicked([]);
    added.current = false;
  }, [visible]);

  const change = (id: string, next: (t: Ticked) => Ticked) =>
    setTicked((prev) => prev.map((t) => (t.food.id === id ? next(t) : t)));
  const pick = (food: Pickable) => {
    if (!several) return onPick?.(food);
    setTicked((prev) =>
      prev.some((t) => t.food.id === food.id)
        ? prev.filter((t) => t.food.id !== food.id)
        : [...prev, startPick(food, several.store)],
    );
  };
  const ready: Picked[] = several
    ? ticked
        .map((t) => ({ values: pickTotals(t, several.store.lookup), name: pickName(t), foodId: t.food.id }))
        .filter(({ values }) => values.c + values.p + values.f > 0)
    : [];
  const add = () => {
    if (added.current) return;
    added.current = true;
    several?.onAdd(ready);
  };
  const recipeIds = useMemo(() => new Set(several?.store.recipes.map((m) => m.id)), [several?.store.recipes]);

  const count = foods.length + recipes.length + meals.length;
  const searching = query.trim().length > 0;
  const sections = useMemo(() => {
    const q = query.trim().toLowerCase();
    // A meal or recipe with nothing in it yet has nothing to add.
    const match = (list: Pickable[]) =>
      list.filter((f) => (!f.kind || f.c + f.p + f.f > 0) && (!q || f.name.toLowerCase().includes(q)));
    const all: Section[] = [
      { key: 'meals', heading: 'Meals', items: match(meals), newLabel: 'New meal', onNew: onNewMeal },
      { key: 'recipes', heading: 'Recipes', items: match(recipes), newLabel: 'New recipe', onNew: onNewRecipe },
      {
        key: 'foods',
        heading: 'Foods',
        items: match(foods),
        newLabel: 'New food',
        onNew: onNewFood ? () => setCreating(true) : undefined,
      },
    ];
    // A section with nothing in it still shows when there's a way to add one,
    // unless it's a search.
    return all.filter((s) => s.items.length > 0 || (s.onNew && !q));
  }, [foods, recipes, meals, query, onNewMeal, onNewRecipe, onNewFood]);
  // Headings only once there's more than one kind of thing to tell apart.
  const headed = sections.length > 1 || recipes.length > 0 || meals.length > 0;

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
          contentContainerStyle={[
            styles.scroll,
            { paddingBottom: insets.bottom + 32 + (ready.length > 0 ? BAR_HEIGHT : 0) },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          <View style={styles.content}>
            {creating && onNewFood ? (
              <FoodForm
                onSave={(draft) => {
                  const food = onNewFood(draft);
                  if (!food) return;
                  setCreating(false);
                  // Saved over one that's ticked, it stays ticked, with the new numbers.
                  if (!ticked.some((t) => t.food.id === food.id)) pick(food);
                  else change(food.id, (t) => ({ ...t, food }));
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

                {sections.length === 0 ? (
                  <Text style={[styles.empty, { color: c.muted }]}>
                    {count === 0 ? 'No saved foods yet.' : 'Nothing matches.'}
                  </Text>
                ) : (
                  sections.map((section, index) => (
                    <View key={section.key} style={index > 0 && styles.nextSection}>
                      {headed || section.onNew ? (
                        <View style={styles.sectionHead}>
                          <Text style={[TEXT.label, { color: c.muted }]}>{section.heading}</Text>
                          {section.onNew && !searching && section.items.length > 0 ? (
                            <Pressable
                              onPress={section.onNew}
                              hitSlop={10}
                              accessibilityRole="button"
                              style={({ pressed }) => [styles.newLink, { opacity: pressed ? 0.6 : 1 }]}
                            >
                              <Ionicons name="add" size={16} color={c.text} />
                              <Text style={[styles.newLinkLabel, { color: c.text }]}>{section.newLabel}</Text>
                            </Pressable>
                          ) : null}
                        </View>
                      ) : null}
                      {section.items.length > 0 ? (
                        <View style={[styles.list, inset(c, isDark)]}>
                          {section.items.map((food, i) => {
                            if (several) {
                              const t = ticked.find((p) => p.food.id === food.id);
                              return (
                                <PickRow
                                  key={food.id}
                                  food={
                                    t ? { ...food, ...pickTotals(t, several.store.lookup), note: pickNote(t) } : food
                                  }
                                  ticked={!!t}
                                  servings={t?.servings ?? ''}
                                  amount={t?.amount ?? 1}
                                  first={i === 0}
                                  onToggle={() => pick(food)}
                                  onServings={(value, amount) => change(food.id, (p) => withServings(p, value, amount))}
                                >
                                  {t?.rows ? (
                                    <TodayItems
                                      rows={t.rows}
                                      onChange={(key, amount) => change(food.id, (p) => withRow(p, key, amount))}
                                      lookup={several.store.lookup}
                                      foods={foods}
                                      recipeIds={recipeIds}
                                    />
                                  ) : null}
                                </PickRow>
                              );
                            }
                            return (
                              <Pressable
                                key={food.id}
                                onPress={() => pick(food)}
                                accessibilityRole="button"
                                accessibilityLabel={`Pick ${food.name}`}
                                style={({ pressed }) => [
                                  styles.row,
                                  i > 0 && { borderTopWidth: LINE, borderTopColor: c.border },
                                  { opacity: pressed ? 0.6 : 1 },
                                ]}
                              >
                                <FoodRow food={food} />
                              </Pressable>
                            );
                          })}
                        </View>
                      ) : section.onNew ? (
                        // Nothing saved yet: the link fills the list's place.
                        <Pressable
                          onPress={section.onNew}
                          accessibilityRole="button"
                          style={({ pressed }) => [
                            styles.newRow,
                            inset(c, isDark),
                            { opacity: pressed ? 0.6 : 1 },
                          ]}
                        >
                          <Ionicons name="add" size={18} color={c.text} />
                          <Text style={[TEXT.row, { color: c.text }]}>{section.newLabel}</Text>
                        </Pressable>
                      ) : null}
                    </View>
                  ))
                )}
              </>
            )}
          </View>
        </KeyboardScrollView>

        {several && !creating ? (
          <AddBar visible={ready.length > 0} label={several.label} onPress={add} />
        ) : null}
      </View>
    </Modal>
  );
}

/** The big button at the bottom of the page, there once something's ticked. */
function AddBar({ visible, label, onPress }: { visible: boolean; label: string; onPress: () => void }) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const up = useRef(new Animated.Value(visible ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(up, { toValue: visible ? 1 : 0, duration: 180, useNativeDriver: true }).start();
  }, [visible, up]);
  return (
    <Animated.View
      pointerEvents={visible ? 'box-none' : 'none'}
      aria-hidden={!visible}
      style={[
        styles.bar,
        {
          paddingBottom: Math.max(insets.bottom, 16),
          backgroundColor: c.bg,
          borderTopColor: c.border,
          opacity: up,
          transform: [{ translateY: up.interpolate({ inputRange: [0, 1], outputRange: [BAR_HEIGHT, 0] }) }],
        },
      ]}
    >
      <Pressable
        onPress={() => {
          Keyboard.dismiss();
          onPress();
        }}
        accessibilityRole="button"
        style={({ pressed }) => [styles.barButton, { backgroundColor: c.accent, opacity: pressed ? 0.8 : 1 }]}
      >
        <Ionicons name="add" size={21} color={c.onAccent} />
        <Text style={[TEXT.button, { color: c.onAccent }]}>{label}</Text>
      </Pressable>
    </Animated.View>
  );
}

/** The bar's button and the room over it. */
const BAR_HEIGHT = SIZE.button + 12;

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: 12,
    paddingHorizontal: 16,
    borderTopWidth: LINE,
  },
  barButton: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    height: SIZE.button,
    borderRadius: RADIUS.button,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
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
    // The compact stepper's height and corners, beside it.
    height: 30,
    borderRadius: RADIUS.small,
    borderWidth: LINE,
    paddingHorizontal: 10,
  },
  pickedText: { flex: 1, fontSize: 14, fontWeight: '600' },
  sheet: { flex: 1 },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: LINE,
  },
  sheetTitle: { fontSize: 18, fontWeight: '700' },
  done: { fontSize: 16, fontWeight: '600' },
  scroll: { paddingHorizontal: 16, paddingTop: 12 },
  content: { width: '100%', maxWidth: 560, alignSelf: 'center' },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: SIZE.field,
    borderRadius: RADIUS.field,
    borderWidth: LINE,
    paddingHorizontal: 12,
    marginBottom: SPACE.section,
  },
  searchInput: { flex: 1, fontSize: 16, fontWeight: '500', padding: 0 },
  empty: { ...TEXT.hint, paddingHorizontal: 4 },
  nextSection: { marginTop: SPACE.section },
  // As tall as the link, so the lists stay put when a search hides it.
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 20,
    marginBottom: 8,
    paddingHorizontal: 4,
  },
  newLink: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  newLinkLabel: { ...TEXT.link, lineHeight: 20 },
  list: { borderRadius: RADIUS.card, paddingHorizontal: SPACE.cardX },
  newRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: SIZE.button,
    borderRadius: RADIUS.button,
    paddingHorizontal: SPACE.cardX,
  },
  row: { paddingVertical: 12 },
});
