import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { confirmDestructive } from '../confirm';
import type { FoodsStore } from '../foods';
import type { MealsStore } from '../meals';
import { inset, LINE, RADIUS, SIZE, SPACE, TEXT, useTheme } from '../theme';
import { KeyboardScrollView } from './KeyboardDone';
import { MealEditor } from './MealEditor';
import { FoodForm, FoodRow } from './SavedFoodForm';

type Props = {
  visible: boolean;
  onClose: () => void;
  foods: FoodsStore;
  meals: MealsStore;
  /** Recipes are Premium: without it they're listed, but can't be made or changed. */
  recipesUnlocked: boolean;
};

/** Which food or recipe a form is open for: a new one (id null), an existing one, or none. */
type Editing = { kind: 'food' | 'recipe'; id: string | null } | null;

/**
 * The saved foods, A to Z, and under them the recipes (Premium), which are
 * picked like foods. A recipe opens the same editor as in Meals & Recipes.
 */
export function FoodsSheet({ visible, onClose, foods, meals, recipesUnlocked }: Props) {
  const { c, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const [editing, setEditing] = useState<Editing>(null);

  const editingFood =
    editing?.kind === 'food' && editing.id ? foods.foods.find((f) => f.id === editing.id) : undefined;
  const editingRecipe =
    editing?.kind === 'recipe' && editing.id ? meals.recipes.find((r) => r.id === editing.id) : undefined;
  const recipes = meals.pantry.recipes;
  const showRecipes = recipesUnlocked || recipes.length > 0;

  /** How many recipes and meals have this food in them. */
  const usedIn = (id: string) => meals.meals.filter((m) => m.items.some((i) => i.ref === id)).length;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onShow={() => setEditing(null)}
      onRequestClose={onClose}
    >
      <View
        style={[
          styles.sheet,
          { backgroundColor: c.bg, paddingTop: Platform.OS === 'android' ? insets.top : 0 },
        ]}
      >
        <View style={[styles.sheetHeader, { borderBottomColor: c.border }]}>
          <Text style={[styles.sheetTitle, { color: c.text }]}>Saved foods</Text>
          <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button">
            <Text style={[styles.done, { color: c.text }]}>Done</Text>
          </Pressable>
        </View>

        <View style={styles.flex}>
          <KeyboardScrollView
            contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 32 }]}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="interactive"
          >
            <View style={styles.content}>
              {editing?.kind === 'recipe' ? (
                <MealEditor
                  // A fresh form per recipe, so one's half-typed edit never carries over.
                  key={editing.id ?? 'new-recipe'}
                  kind="recipe"
                  meal={editingRecipe}
                  foods={foods}
                  meals={meals}
                  onDone={() => setEditing(null)}
                />
              ) : editing?.kind === 'food' ? (
                <FoodForm
                  // A fresh form per food, so one food's half-typed edit never
                  // carries over to another.
                  key={editing.id ?? 'new'}
                  food={editingFood}
                  onSave={(draft) => {
                    foods.saveFood(draft, editing.id ?? undefined);
                    setEditing(null);
                  }}
                  onCancel={() => setEditing(null)}
                  onDelete={
                    editingFood
                      ? () => {
                          const n = usedIn(editingFood.id);
                          confirmDestructive({
                            title: `Delete ${editingFood.name}?`,
                            message:
                              n > 0
                                ? `${n === 1 ? 'A recipe or meal uses' : `${n} recipes and meals use`} it. They keep its macros.`
                                : undefined,
                            confirmLabel: 'Delete',
                            onConfirm: () => {
                              foods.removeFood(editingFood.id);
                              setEditing(null);
                            },
                          });
                        }
                      : undefined
                  }
                />
              ) : (
                <Pressable
                  onPress={() => setEditing({ kind: 'food', id: null })}
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.addButton,
                    { backgroundColor: c.accent, opacity: pressed ? 0.75 : 1 },
                  ]}
                >
                  <Ionicons name="add" size={22} color={c.onAccent} />
                  <Text style={[styles.addLabel, { color: c.onAccent }]}>Add a food</Text>
                </Pressable>
              )}

              {foods.foods.length === 0 ? (
                editing ? null : (
                  <Text style={[styles.empty, { color: c.muted }]}>
                    No saved foods yet.
                  </Text>
                )
              ) : (
                <View style={[styles.list, inset(c, isDark)]}>
                  {foods.foods.map((food, i) => (
                    <Pressable
                      key={food.id}
                      onPress={() => setEditing({ kind: 'food', id: food.id })}
                      accessibilityRole="button"
                      accessibilityLabel={`Edit ${food.name}`}
                      style={({ pressed }) => [
                        styles.row,
                        i > 0 && { borderTopWidth: LINE, borderTopColor: c.border },
                        { opacity: pressed ? 0.6 : 1 },
                        editing?.id === food.id && { opacity: 0.4 },
                      ]}
                    >
                      <FoodRow food={food} />
                      <Ionicons name="chevron-forward" size={16} color={c.faint} style={styles.chevron} />
                    </Pressable>
                  ))}
                </View>
              )}

              {showRecipes ? (
                <>
                  <View style={styles.recipesHead}>
                    <View style={styles.recipesTitle}>
                      <Text style={[styles.eyebrow, { color: c.muted }]}>Recipes</Text>
                      <Ionicons name="star" size={10} color={c.macro.p} />
                    </View>
                    {recipesUnlocked && editing?.kind !== 'recipe' ? (
                      <Pressable
                        onPress={() => setEditing({ kind: 'recipe', id: null })}
                        hitSlop={10}
                        accessibilityRole="button"
                        style={({ pressed }) => [styles.newRecipe, { opacity: pressed ? 0.6 : 1 }]}
                      >
                        <Ionicons name="add" size={16} color={c.text} />
                        <Text style={[styles.newRecipeLabel, { color: c.text }]}>New recipe</Text>
                      </Pressable>
                    ) : null}
                  </View>

                  {recipes.length === 0 ? null : (
                    <View style={[styles.list, styles.recipesList, inset(c, isDark)]}>
                      {recipes.map((recipe, i) => (
                        <Pressable
                          key={recipe.id}
                          onPress={() => setEditing({ kind: 'recipe', id: recipe.id })}
                          disabled={!recipesUnlocked}
                          accessibilityRole="button"
                          accessibilityLabel={`Edit ${recipe.name}`}
                          style={({ pressed }) => [
                            styles.row,
                            i > 0 && { borderTopWidth: LINE, borderTopColor: c.border },
                            { opacity: pressed ? 0.6 : 1 },
                            editing?.id === recipe.id && { opacity: 0.4 },
                          ]}
                        >
                          <FoodRow food={recipe} />
                          {recipesUnlocked ? (
                            <Ionicons name="chevron-forward" size={16} color={c.faint} style={styles.chevron} />
                          ) : null}
                        </Pressable>
                      ))}
                    </View>
                  )}
                  {!recipesUnlocked ? (
                    <Text style={[styles.recipesHint, { color: c.muted }]}>
                      Editing recipes is Premium.
                    </Text>
                  ) : null}
                </>
              ) : null}
            </View>
          </KeyboardScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1 },
  flex: { flex: 1 },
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
  addButton: {
    height: SIZE.button,
    borderRadius: RADIUS.button,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  addLabel: { ...TEXT.button },
  empty: { ...TEXT.hint, marginTop: SPACE.section, textAlign: 'center' },
  list: {
    marginTop: SPACE.cards,
    borderRadius: RADIUS.card,
    paddingHorizontal: SPACE.cardX,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12 },
  // The icon has empty room on its right: this puts its tip at the divider's end.
  chevron: { marginRight: -4 },
  eyebrow: { ...TEXT.label },
  recipesHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: SPACE.section,
    // The New recipe button's height, so the list stays put when it goes.
    minHeight: 20,
    paddingHorizontal: 4,
  },
  recipesTitle: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  newRecipe: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  newRecipeLabel: { ...TEXT.link, lineHeight: 20 },
  recipesList: { marginTop: 8 },
  recipesHint: { ...TEXT.hint, marginTop: 8, paddingHorizontal: 4 },
});
