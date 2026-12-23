import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { confirmDestructive } from '../confirm';
import { formatTime, longDate, type DayKey } from '../date';
import { servingsName, type Food } from '../foods';
import type { Pantry } from '../meals';
import { parseMacroInput, sanitizeMacroInput } from '../macroInput';
import { scale } from '../nutrition/parseLabel';
import { calories, sumDay, type Entry, type Totals } from '../storage';
import {
  formatGrams,
  formatNumber,
  inset,
  LINE,
  type MacroKey,
  MACROS,
  NUMBERS,
  primary,
  RADIUS,
  SIZE,
  SPACE,
  TEXT,
  useTheme,
} from '../theme';
import { FoodPickerSheet, SavedFoodBar } from './FoodPicker';
import { DoneTextInput } from './DoneTextInput';
import { GramValue } from './TargetsNumbers';

type Props = {
  day: DayKey;
  entries: Entry[];
  /** Future days can be looked at, but not logged against. */
  editable: boolean;
  onAdd: (values: Totals, name?: string) => void;
  onDelete: (id: string) => void;
  onSetTotals: (values: Totals) => void;
  /** Saved foods, recipes and meals, to add one to this day. */
  pantry: Pantry;
  onFoodUsed: (id: string) => void;
};

type Draft = Record<MacroKey, string>;

const EMPTY_DRAFT: Draft = { c: '', p: '', f: '' };

const toDraft = (t: Totals): Draft => ({
  c: t.c ? String(t.c) : '',
  p: t.p ? String(t.p) : '',
  f: t.f ? String(t.f) : '',
});

const readDraft = (d: Draft): Totals => ({
  c: parseMacroInput(d.c),
  p: parseMacroInput(d.p),
  f: parseMacroInput(d.f),
});

const describe = (t: Totals) => `${formatGrams(t.c)}C ${formatGrams(t.p)}P ${formatGrams(t.f)}F`;

/** The grams for `servings` of a saved food, as the fields show them. */
const draftFor = (food: Food, servings: number): Draft => toDraft(scale(food, servings));

export function DayCard({
  day,
  entries,
  editable,
  onAdd,
  onDelete,
  onSetTotals,
  pantry,
  onFoodUsed,
}: Props) {
  const { c, isDark } = useTheme();
  const [editing, setEditing] = useState(false);
  const [totalDraft, setTotalDraft] = useState<Draft>(EMPTY_DRAFT);
  const [addDraft, setAddDraft] = useState<Draft>(EMPTY_DRAFT);
  // A saved food chosen for the add row, as on the main screen: the fields
  // hold the grams for `servings` of it, and typing in them drops the food.
  const [picked, setPicked] = useState<{ food: Food; servings: string } | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);

  const totals = sumDay(entries);
  const kcal = calories(totals);
  const logged = entries.length > 0;

  // Moving to another day closes the editor rather than carrying a half-typed
  // draft over to a day it was never meant for.
  useEffect(() => {
    setEditing(false);
    setAddDraft(EMPTY_DRAFT);
    setPicked(null);
  }, [day]);

  const openEditor = () => {
    setTotalDraft(toDraft(totals));
    setAddDraft(EMPTY_DRAFT);
    setPicked(null);
    setEditing(true);
  };

  const sorted = [...entries].sort((a, b) => b.at - a.at);

  const pickFood = (food: Food) => {
    setPickerOpen(false);
    setPicked({ food, servings: '1' });
    setAddDraft(draftFor(food, 1));
  };

  const changeServings = (servings: string) => {
    if (!picked) return;
    setPicked({ ...picked, servings });
    const n = parseMacroInput(servings);
    // Mid-typing ("" or "0.") there's no amount yet; keep the last one showing.
    if (n > 0) setAddDraft(draftFor(picked.food, n));
  };

  const handleAdd = () => {
    const values = readDraft(addDraft);
    if (values.c + values.p + values.f <= 0) return;
    if (picked) {
      onAdd(values, servingsName(picked.food.name, parseMacroInput(picked.servings)));
      onFoodUsed(picked.food.id);
      setPicked(null);
    } else {
      onAdd(values);
    }
    setAddDraft(EMPTY_DRAFT);
    // The total field is a draft, so it doesn't follow the log on its own.
    setTotalDraft(
      toDraft({ c: totals.c + values.c, p: totals.p + values.p, f: totals.f + values.f }),
    );
  };

  const handleDelete = (entry: Entry) => {
    confirmDestructive({
      title: 'Delete entry?',
      message: `${describe(entry)} at ${formatTime(entry.at)}`,
      confirmLabel: 'Delete',
      onConfirm: () => {
        onDelete(entry.id);
        setTotalDraft(
          toDraft({ c: totals.c - entry.c, p: totals.p - entry.p, f: totals.f - entry.f }),
        );
      },
    });
  };

  const handleSetTotals = () => {
    const values = readDraft(totalDraft);
    const empty = values.c + values.p + values.f <= 0;

    const apply = () => {
      onSetTotals(values);
      setTotalDraft(empty ? EMPTY_DRAFT : toDraft(values));
    };

    // A hand-typed total collapses the day into one figure, so anything that
    // would throw away individual rows asks first.
    if (entries.length > 1 || (empty && logged)) {
      confirmDestructive({
        title: empty ? 'Clear this day?' : 'Replace the entries?',
        message: empty
          ? `This removes ${entries.length === 1 ? 'the entry' : `all ${entries.length} entries`} for ${longDate(day)}.`
          : `${entries.length} entries become a single total of ${describe(values)}.`,
        confirmLabel: empty ? 'Clear' : 'Replace',
        onConfirm: apply,
      });
      return;
    }
    apply();
  };

  const draftTotals = readDraft(totalDraft);
  const totalChanged =
    draftTotals.c !== totals.c || draftTotals.p !== totals.p || draftTotals.f !== totals.f;
  const draftAdd = readDraft(addDraft);
  const canAdd = draftAdd.c + draftAdd.p + draftAdd.f > 0;

  return (
    <View style={[styles.card, inset(c, isDark)]}>
      <View style={styles.header}>
        <Text style={[styles.date, { color: c.text }]}>{longDate(day)}</Text>
        {editable ? (
          <Pressable
            onPress={() => (editing ? setEditing(false) : openEditor())}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={editing ? 'Finish editing this day' : 'Edit this day'}
            style={({ pressed }) => [styles.headerButton, { opacity: pressed ? 0.6 : 1 }]}
          >
            {editing ? (
              <Text style={[styles.done, { color: c.text }]}>Done</Text>
            ) : (
              <Ionicons name="create-outline" size={20} color={c.muted} />
            )}
          </Pressable>
        ) : null}
      </View>

      {editing ? (
        <>
          <Text style={[styles.sectionLabel, { color: c.muted }]}>Daily Total</Text>
          <MacroRow
            draft={totalDraft}
            onChange={setTotalDraft}
            labelPrefix="Total"
            action={
              <IconAction
                icon="checkmark"
                disabled={!totalChanged}
                label="Save daily total"
                onPress={handleSetTotals}
              />
            }
          />
          <Text style={[styles.hint, { color: c.muted }]}>
            Saving a total by hand replaces this day&apos;s entries.
          </Text>

          <View style={[styles.divider, { backgroundColor: c.border }]} />

          <Text style={[styles.sectionLabel, { color: c.muted }]}>
            Add to This Day
          </Text>
          <MacroRow
            draft={addDraft}
            onChange={(next) => {
              setAddDraft(next);
              // Typed by hand, it's no longer that food's numbers.
              if (picked) setPicked(null);
            }}
            labelPrefix="Add"
            action={
              <IconAction
                icon="add"
                disabled={!canAdd}
                label="Add these macros to this day"
                onPress={handleAdd}
              />
            }
          />
          <View style={[styles.savedFood, !picked && styles.savedFoodLink]}>
            <SavedFoodBar
              picked={picked?.food ?? null}
              servings={picked?.servings ?? '1'}
              onOpen={() => setPickerOpen(true)}
              onServingsChange={changeServings}
              onClear={() => {
                setPicked(null);
                setAddDraft(EMPTY_DRAFT);
              }}
            />
          </View>
          <FoodPickerSheet
            visible={pickerOpen}
            onClose={() => setPickerOpen(false)}
            foods={pantry.foods}
            recipes={pantry.recipes}
            meals={pantry.meals}
            onPick={pickFood}
          />

          <View style={[styles.divider, { backgroundColor: c.border }]} />

          <Text style={[styles.sectionLabel, { color: c.muted }]}>Entries</Text>
          {sorted.length === 0 ? (
            <Text style={[styles.noEntries, { color: c.muted }]}>Nothing logged</Text>
          ) : (
            sorted.map((entry, i) => (
              <View
                key={entry.id}
                style={[
                  styles.entryRow,
                  i === 0 && styles.entryFirst,
                  i === sorted.length - 1 && styles.entryLast,
                  i > 0 && { borderTopWidth: LINE, borderTopColor: c.border },
                ]}
              >
                <View style={styles.entryText}>
                  <View style={styles.entryChips}>
                    {MACROS.map((m) => (
                      <Text key={m.key} style={[styles.entryChip, { color: c.macro[m.key] }]}>
                        {formatGrams(entry[m.key])}
                        {m.letter}
                      </Text>
                    ))}
                  </View>
                  <View style={styles.entryDetail}>
                    <Text style={[styles.entryTime, { color: c.muted }]}>{formatTime(entry.at)}</Text>
                    {entry.name ? (
                      <Text style={[styles.entryName, { color: c.muted }]} numberOfLines={1}>
                        {entry.name}
                      </Text>
                    ) : null}
                  </View>
                </View>
                <Pressable
                  onPress={() => handleDelete(entry)}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel={`Delete entry ${describe(entry)}`}
                  style={({ pressed }) => [styles.iconButton, { opacity: pressed ? 0.6 : 1 }]}
                >
                  <Ionicons name="trash-outline" size={18} color={c.muted} />
                </Pressable>
              </View>
            ))
          )}
        </>
      ) : logged ? (
        <>
          <View style={styles.readRow}>
            {MACROS.map((m) => (
              <View key={m.key} style={styles.readCol}>
                <Text style={[styles.readLetter, { color: c.macro[m.key] }]}>{m.name}</Text>
                <GramValue value={formatGrams(totals[m.key])} size={24} />
              </View>
            ))}
          </View>
          <View style={[styles.divider, { backgroundColor: c.border }]} />
          <View style={styles.calorieRow}>
            <Text style={[styles.calorieLabel, { color: c.muted }]}>Calories</Text>
            <Text style={[styles.kcal, { color: c.text }]}>
              {formatNumber(kcal)}
              <Text style={[styles.unit, { color: c.faint }]}> kcal</Text>
            </Text>
          </View>
        </>
      ) : (
        <Text style={[styles.empty, { color: c.muted }]}>Nothing logged</Text>
      )}
    </View>
  );
}

function MacroRow({
  draft,
  onChange,
  labelPrefix,
  action,
}: {
  draft: Draft;
  onChange: (next: Draft) => void;
  labelPrefix: string;
  action: React.ReactNode;
}) {
  const { c } = useTheme();
  return (
    <View style={styles.macroRow}>
      {MACROS.map((m) => (
        <View
          key={m.key}
          style={[styles.field, { backgroundColor: c.surface, borderColor: c.border }]}
        >
          <Text style={[styles.fieldLetter, { color: c.macro[m.key] }]}>{m.letter}</Text>
          <DoneTextInput
            value={draft[m.key]}
            onChangeText={(value) => onChange({ ...draft, [m.key]: sanitizeMacroInput(value) })}
            keyboardType="decimal-pad"
            inputMode="decimal"
            placeholder="0"
            placeholderTextColor={c.faint}
            selectionColor={c.macro[m.key]}
            maxLength={6}
            returnKeyType="done"
            accessibilityLabel={`${labelPrefix} ${m.name} in grams`}
            style={[styles.fieldInput, { color: c.text }]}
          />
        </View>
      ))}
      {action}
    </View>
  );
}

function IconAction({
  icon,
  disabled,
  label,
  onPress,
}: {
  icon: 'checkmark' | 'add';
  disabled: boolean;
  label: string;
  onPress: () => void;
}) {
  const { c } = useTheme();
  const { fill, ink } = primary(c, !disabled);
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.actionButton,
        { backgroundColor: fill, opacity: pressed ? 0.6 : 1 },
      ]}
    >
      <Ionicons name={icon} size={20} color={ink} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    // The day cells above carry a sliver of their own room.
    marginTop: SPACE.cards - 2,
    borderRadius: RADIUS.card,
    borderWidth: LINE,
    paddingHorizontal: SPACE.cardX,
    paddingVertical: SPACE.cardY,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 24,
  },
  headerButton: { paddingLeft: 12 },
  date: { ...TEXT.row, flexShrink: 1 },
  done: { ...TEXT.link },
  sectionLabel: { ...TEXT.label, marginTop: 14, marginBottom: 8 },
  readRow: { flexDirection: 'row', marginTop: 12 },
  readCol: { flex: 1, alignItems: 'center' },
  readLetter: { fontSize: 14, fontWeight: '700', letterSpacing: 0, marginBottom: 2 },
  unit: { fontSize: 14, fontWeight: '500' },
  calorieLabel: { fontSize: 15, fontWeight: '500' },
  divider: { height: LINE, marginTop: 14 },
  calorieRow: {
    marginTop: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  kcal: { fontSize: 20, fontWeight: '600', fontVariant: ['tabular-nums'], fontFamily: NUMBERS },
  empty: { ...TEXT.hint, marginTop: 8 },
  noEntries: { ...TEXT.hint },
  macroRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  field: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADIUS.field,
    borderWidth: LINE,
    paddingHorizontal: 8,
    height: SIZE.field,
  },
  fieldLetter: { fontSize: 11, fontWeight: '600', marginRight: 4 },
  fieldInput: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    fontFamily: NUMBERS,
    padding: 0,
  },
  hint: { ...TEXT.hint, marginTop: 8 },
  savedFood: { marginTop: 8 },
  // The plain link has padding of its own; pull its icon to the card's edge.
  savedFoodLink: { marginLeft: -6 },
  // Its padding hangs past the edge, so the icon itself lines up with it.
  iconButton: { padding: 4, marginRight: -4 },
  actionButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  entryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    gap: 12,
  },
  // The label above and the card's edge below already leave the room.
  entryFirst: { paddingTop: 2 },
  entryLast: { paddingBottom: 0 },
  // The same row as Recent Entries on the main screen.
  entryText: { flex: 1, gap: 2 },
  entryChips: { flexDirection: 'row', gap: 8 },
  entryChip: { minWidth: 52, fontSize: 16, fontWeight: '600', lineHeight: 20, fontVariant: ['tabular-nums'], fontFamily: NUMBERS },
  entryDetail: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  entryTime: { ...TEXT.hint, fontVariant: ['tabular-nums'], fontFamily: NUMBERS },
  entryName: { ...TEXT.hint, flexShrink: 1 },
});
