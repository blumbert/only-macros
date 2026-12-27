import { Ionicons } from '@expo/vector-icons';
import { useRef, useState, type RefObject } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { longDate, toDayPhrase, type DayKey } from '../date';
import { servingsName, type Food } from '../foods';
import { parseMacroInput as parse, sanitizeMacroInput as sanitize } from '../macroInput';
import {
  rowsTotal,
  scaleRows,
  todayRows,
  type Meal,
  type MealItem,
  type Pickable,
  type TodayRow,
} from '../meals';
import { scale } from '../nutrition/parseLabel';
import type { Totals } from '../storage';
import { LINE, lift, type MacroKey, MACROS, NUMBERS, primary, RADIUS, SIZE, SPACE, TEXT, useTheme } from '../theme';
import { BrandTitle } from './AppLogo';
import { SavedFoodBar } from './FoodPicker';
import { MacroField } from './MacroField';
import { TargetsIcon } from './TargetsSheet';
import { TodayItems } from './TodayChanges';

type Draft = Record<MacroKey, string>;

const EMPTY_DRAFT: Draft = { c: '', p: '', f: '' };

/** What's being added, as typed so far. */
type AddState = {
  draft: Draft;
  /**
   * A saved food chosen under the fields. The fields then hold the grams for
   * `servings` of it; typing in a field yourself drops the food.
   */
  picked: { food: Pickable; servings: string } | null;
  /**
   * A picked meal or recipe: what's in it, each amount changeable just for
   * this add. The fields hold their total.
   */
  rows: TodayRow[] | null;
  /** The last real servings, so going "" then "2" still scales the amounts from it. */
  lastServings: number;
};

const EMPTY_ADD: AddState = { draft: EMPTY_DRAFT, picked: null, rows: null, lastServings: 1 };

/** The grams for `servings` of a saved food, as the fields show them. */
const draftFor = (food: Food, servings: number): Draft => {
  const t = scale(food, servings);
  return { c: String(t.c), p: String(t.p), f: String(t.f) };
};

type Props = {
  /** The day it adds to: the one whose cards are showing. */
  day: DayKey;
  today: DayKey;
  foods: Food[];
  meals: { meals: Meal[]; recipes: Meal[]; lookup: Map<string, MealItem> };
  recipeIds: Set<string>;
  /** Runner fueling sets today's targets: its footsteps show in the button. */
  runnerSets: boolean;
  targetsLabel: string;
  onAdd: (values: Totals, name?: string, foodId?: string) => void;
  /** Opens the saved foods; `pick` gets the one chosen. */
  onPickFood: (pick: (food: Pickable) => void) => void;
  onScan: () => void;
  onSearch: () => void;
  onTargets: () => void;
  onMenu: (button: RefObject<View | null>) => void;
};

/**
 * The top of the main screen: its title and buttons, and the fields to add
 * food. It stays put while the days' cards slide under it, and what's typed
 * stays too; only the button's words say which day it goes to.
 */
export function AddPanel({
  day,
  today,
  foods,
  meals,
  recipeIds,
  runnerSets,
  targetsLabel,
  onAdd,
  onPickFood,
  onScan,
  onSearch,
  onTargets,
  onMenu,
}: Props) {
  const { c, isDark } = useTheme();
  const menuButton = useRef<View>(null);
  const carbRef = useRef<TextInput>(null);
  const proteinRef = useRef<TextInput>(null);
  const fatRef = useRef<TextInput>(null);
  const refs: Record<MacroKey, RefObject<TextInput | null>> = { c: carbRef, p: proteinRef, f: fatRef };

  const [adding, setAdding] = useState<AddState>(EMPTY_ADD);
  const { draft, picked, rows } = adding;
  const canAdd = parse(draft.c) + parse(draft.p) + parse(draft.f) > 0;
  const addColors = primary(c, canAdd);

  /** These amounts, with the fields holding their total. */
  const withRows = (next: TodayRow[]) => {
    const t = rowsTotal(next, meals.lookup);
    return { rows: next, draft: { c: String(t.c), p: String(t.p), f: String(t.f) } };
  };

  const handleAdd = () => {
    if (!canAdd) return;
    onAdd(
      { c: parse(draft.c), p: parse(draft.p), f: parse(draft.f) },
      picked ? servingsName(picked.food.name, parse(picked.servings)) : undefined,
      picked?.food.id,
    );
    setAdding(EMPTY_ADD);
    Keyboard.dismiss();
  };

  const pickFood = (food: Pickable) => {
    const meal = food.kind ? meals.meals.find((m) => m.id === food.id) : undefined;
    setAdding({
      picked: { food, servings: '1' },
      lastServings: 1,
      ...(meal
        ? withRows(todayRows(meal, 1, meals.recipes, meals.lookup))
        : { rows: null, draft: draftFor(food, 1) }),
    });
  };

  const changeRow = (key: string, amount: string) => {
    if (!rows) return;
    setAdding({ ...adding, ...withRows(rows.map((r) => (r.key === key ? { ...r, amount } : r))) });
  };

  const changeServings = (servings: string) => {
    if (!picked) return;
    const next = { ...adding, picked: { ...picked, servings } };
    const n = parse(servings);
    // Mid-typing ("" or "0.") there's no amount yet; keep the last one showing.
    if (n <= 0) return setAdding(next);
    setAdding({
      ...next,
      lastServings: n,
      ...(rows ? withRows(scaleRows(rows, n / adding.lastServings)) : { draft: draftFor(picked.food, n) }),
    });
  };

  /** Puts the keyboard away first: these all open something over the page. */
  const leaving = (open: () => void) => () => {
    Keyboard.dismiss();
    open();
  };

  const round = ({ pressed }: { pressed: boolean }) => [
    styles.menuButton,
    lift(isDark),
    { backgroundColor: c.surface, borderColor: c.border, opacity: pressed ? 0.6 : 1 },
  ];

  return (
    <>
      <View style={styles.header}>
        {/* The date sits below the title and buttons, so it has the full
            width and stays on one line on a small phone. */}
        <View style={styles.headerRow}>
          <AppTitle />
          {/* Scanning a label, and the targets sheet (Daily Targets and Runner
              fueling), also get their own buttons, so each is one tap from the
              main screen instead of two. */}
          <Pressable
            onPress={leaving(onScan)}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Scan a label"
            style={(state) => [round(state), styles.headerGap]}
          >
            <Ionicons name="scan-outline" size={20} color={c.text} />
          </Pressable>
          <Pressable
            onPress={leaving(onTargets)}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={targetsLabel}
            style={(state) => [round(state), styles.headerGap]}
          >
            {/* The target, with footsteps in it while today's targets are Runner fueling's. */}
            <TargetsIcon color={c.text} runner={runnerSets} />
          </Pressable>
          <Pressable
            ref={menuButton}
            onPress={leaving(() => onMenu(menuButton))}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Menu"
            style={round}
          >
            <Ionicons name="menu" size={22} color={c.text} />
          </Pressable>
        </View>
        <Text style={[styles.subtitle, { color: c.muted }]}>{longDate(today)}</Text>
      </View>

      <View style={styles.fields}>
        {MACROS.map((m, i) => (
          <View key={m.key} style={[styles.field, i < MACROS.length - 1 && styles.fieldGap]}>
            <MacroField
              ref={refs[m.key]}
              letter={m.name}
              name={m.name}
              color={c.macro[m.key]}
              value={draft[m.key]}
              onChangeText={(value) =>
                // Typed by hand, it's no longer a picked food's numbers.
                setAdding((prev) => ({
                  ...EMPTY_ADD,
                  draft: { ...prev.draft, [m.key]: sanitize(value) },
                }))
              }
            />
          </View>
        ))}
      </View>

      <View style={[styles.savedFood, !picked && styles.quickRow]}>
        <SavedFoodBar
          picked={picked?.food ?? null}
          servings={picked?.servings ?? '1'}
          onOpen={leaving(() => onPickFood(pickFood))}
          onServingsChange={changeServings}
          onClear={() => setAdding(EMPTY_ADD)}
        />
        {/* A picked food fills the row with its name and servings, so the
            link steps aside until it's added or cleared. */}
        {!picked ? (
          <Pressable
            onPress={leaving(onSearch)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Smart Search"
            style={({ pressed }) => [styles.searchLink, { opacity: pressed ? 0.6 : 1 }]}
          >
            <Ionicons name="sparkles-outline" size={15} color={c.muted} />
            <Text style={[styles.searchLabel, { color: c.muted }]}>Smart Search</Text>
            <Ionicons name="chevron-forward" size={13} color={c.faint} />
          </Pressable>
        ) : null}
      </View>

      {picked && rows ? (
        <TodayItems
          rows={rows}
          onChange={changeRow}
          lookup={meals.lookup}
          foods={foods}
          recipeIds={recipeIds}
        />
      ) : null}

      <Pressable
        onPress={handleAdd}
        disabled={!canAdd}
        accessibilityRole="button"
        accessibilityLabel={day === today ? 'Add to daily totals' : `Add to ${toDayPhrase(day, today)}`}
        style={({ pressed }) => [
          styles.addButton,
          { backgroundColor: addColors.fill, opacity: pressed ? 0.8 : 1 },
        ]}
      >
        <Ionicons name="add" size={21} color={addColors.ink} />
        <Text style={[styles.addLabel, { color: addColors.ink }]}>Add to {toDayPhrase(day, today)}</Text>
      </Pressable>
    </>
  );
}

/**
 * "Only Macros", with the logo for the M, as big as fits beside the buttons up
 * to TITLE_SIZE. A hidden copy at full size is measured against the room there
 * is, so it's the phone's own font deciding: only a phone too narrow for it
 * gets it smaller.
 */
function AppTitle() {
  const { c } = useTheme();
  const [room, setRoom] = useState(0);
  const [full, setFull] = useState(0);
  const size = fitTitle(room, full);
  return (
    <View style={styles.titleRoom} onLayout={(e) => setRoom(e.nativeEvent.layout.width)}>
      <View
        style={{ opacity: size ? 1 : 0, alignSelf: 'flex-start' }}
        accessible
        accessibilityRole="header"
        accessibilityLabel="Only Macros"
      >
        <BrandTitle size={size || TITLE_SIZE} color={c.text} />
      </View>
      <View
        style={styles.titleMeasure}
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <View onLayout={(e) => setFull(e.nativeEvent.layout.width)}>
          <BrandTitle size={TITLE_SIZE} color="transparent" />
        </View>
      </View>
    </View>
  );
}

/** The main screen title's size wherever it fits. */
const TITLE_SIZE = 34;
/** The least space kept between the title and the first button. */
const TITLE_GAP = 10;

/**
 * The title's size: TITLE_SIZE, or smaller in proportion where `room` (the
 * width beside the buttons) is less than its width at TITLE_SIZE (`full`)
 * plus the gap. 0 until both are measured.
 */
function fitTitle(room: number, full: number): number {
  if (room <= 0 || full <= 0) return 0;
  return Math.max(20, Math.min(TITLE_SIZE, Math.floor((TITLE_SIZE * (room - TITLE_GAP)) / full)));
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 4,
    paddingBottom: 20,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  // All the row's width beside the buttons; clipped so the measuring copy
  // never widens the page.
  titleRoom: { flex: 1, overflow: 'hidden' },
  titleMeasure: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: 1000,
    opacity: 0,
    alignItems: 'flex-start',
  },
  headerGap: { marginRight: 8 },
  subtitle: { fontSize: 15, fontWeight: '500' },
  menuButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: LINE,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  fields: { flexDirection: 'row' },
  field: { flex: 1 },
  fieldGap: { marginRight: SPACE.cards },
  // As tall as a picked food's row, so picking one doesn't move the page.
  savedFood: { marginTop: 12, minHeight: 34 },
  quickRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  // Matches the Saved food button beside it.
  searchLink: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6, paddingHorizontal: 4 },
  searchLabel: { fontSize: 14, fontWeight: '600' },
  addButton: {
    marginTop: 12,
    height: SIZE.button,
    borderRadius: RADIUS.button,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  addLabel: TEXT.button,
});
