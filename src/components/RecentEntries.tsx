import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { confirmDestructive } from '../confirm';
import { formatTime } from '../date';
import { parseServingsName, servingsName } from '../foods';
import { parseMacroInput, sanitizeMacroInput } from '../macroInput';
import { scale } from '../nutrition/parseLabel';
import type { Entry, Totals } from '../storage';
import { formatGrams, inset, LINE, type MacroKey, MACROS, NUMBERS, RADIUS, SIZE, SPACE, TEXT, useTheme } from '../theme';
import { DoneTextInput } from './DoneTextInput';
import { ServingsInput } from './ServingsInput';

type Props = {
  entries: Entry[];
  /** An earlier day's, rather than today's. */
  past?: boolean;
  onSave: (id: string, values: Totals & { name?: string }) => void;
  onDelete: (id: string) => void;
};

type Draft = Record<MacroKey, string>;

/**
 * A named entry is some number of servings of a food ("Clif Bar ×2"), so its
 * editor can change that number. `per` is one serving, taken from the entry
 * itself rather than the saved food, so it still works after the food is
 * edited, renamed or deleted, and keeps any fix made to the entry by hand.
 */
type Serving = { name: string; servings: string; per: Totals };

const toDraft = (e: Totals): Draft => ({
  c: e.c ? String(e.c) : '',
  p: e.p ? String(e.p) : '',
  f: e.f ? String(e.f) : '',
});

const servingFor = (entry: Entry): Serving | null => {
  if (!entry.name) return null;
  const { name, servings } = parseServingsName(entry.name);
  return {
    name,
    servings: String(servings),
    per: { c: entry.c / servings, p: entry.p / servings, f: entry.f / servings },
  };
};

/**
 * Names one row for VoiceOver and automation, e.g. "Granola bar, 3:15 PM" or
 * "12:45 PM entry". The time keeps two entries of the same food apart.
 */
const rowLabel = (entry: Entry) => (entry.name ? `${entry.name}, ${formatTime(entry.at)}` : `${formatTime(entry.at)} entry`);

export function RecentEntries({ entries, past, onSave, onDelete }: Props) {
  const { c, isDark } = useTheme();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>({ c: '', p: '', f: '' });
  const [serving, setServing] = useState<Serving | null>(null);

  // Newest first. Ones added to an earlier day share a time, so the last added leads.
  const sorted = [...entries].reverse().sort((a, b) => b.at - a.at);

  const startEdit = (entry: Entry) => {
    setEditingId(entry.id);
    setDraft(toDraft(entry));
    setServing(servingFor(entry));
  };

  const cancelEdit = () => setEditingId(null);

  const changeServings = (servings: string) => {
    if (!serving) return;
    setServing({ ...serving, servings });
    const n = parseMacroInput(servings);
    // Mid-typing ("" or "0.") there's no amount yet; keep the last one showing.
    if (n > 0) setDraft(toDraft(scale(serving.per, n)));
  };

  const saveEdit = (id: string) => {
    const values = {
      c: parseMacroInput(draft.c),
      p: parseMacroInput(draft.p),
      f: parseMacroInput(draft.f),
    };
    if (values.c + values.p + values.f <= 0) return;
    const n = serving ? parseMacroInput(serving.servings) : 0;
    onSave(id, serving && n > 0 ? { ...values, name: servingsName(serving.name, n) } : values);
    setEditingId(null);
  };

  const confirmDelete = (entry: Entry) => {
    if (editingId === entry.id) setEditingId(null);
    confirmDestructive({
      title: 'Delete entry?',
      message: `${formatGrams(entry.c)}C ${formatGrams(entry.p)}P ${formatGrams(entry.f)}F at ${formatTime(entry.at)}`,
      confirmLabel: 'Delete',
      onConfirm: () => onDelete(entry.id),
    });
  };

  return (
    <View style={[styles.card, inset(c, isDark)]}>
      <Text style={[styles.eyebrow, { color: c.muted }]}>{past ? 'Entries' : 'Recent Entries'}</Text>

      {sorted.length === 0 ? (
        <Text style={[styles.empty, { color: c.muted }]}>{past ? 'Nothing logged' : 'Nothing logged yet today'}</Text>
      ) : (
        <View style={styles.list}>
          {sorted.map((entry, i) => (
            <View
              key={entry.id}
              style={[styles.row, i > 0 && { borderTopWidth: LINE, borderTopColor: c.border }]}
            >
              {editingId === entry.id ? (
                <View style={styles.editor}>
                  <View style={styles.editRow}>
                    {MACROS.map((m) => (
                      <View
                        key={m.key}
                        style={[styles.editField, { backgroundColor: c.surface, borderColor: c.border }]}
                      >
                        <Text style={[styles.editLetter, { color: c.macro[m.key] }]}>{m.letter}</Text>
                        <DoneTextInput
                          value={draft[m.key]}
                          onChangeText={(value) =>
                            setDraft((prev) => ({ ...prev, [m.key]: sanitizeMacroInput(value) }))
                          }
                          keyboardType="decimal-pad"
                          inputMode="decimal"
                          placeholder="0"
                          placeholderTextColor={c.faint}
                          selectionColor={c.macro[m.key]}
                          maxLength={6}
                          returnKeyType="done"
                          accessibilityLabel={`Edit ${m.name} in grams`}
                          style={[styles.editInput, { color: c.text }]}
                        />
                      </View>
                    ))}
                    <View style={[styles.actions, styles.editActions]}>
                      <Pressable
                        onPress={() => saveEdit(entry.id)}
                        hitSlop={2}
                        accessibilityRole="button"
                        accessibilityLabel="Save entry"
                        style={({ pressed }) => [styles.iconButton, { opacity: pressed ? 0.6 : 1 }]}
                      >
                        <Ionicons name="checkmark-circle" size={24} color={c.accent} />
                      </Pressable>
                      <Pressable
                        onPress={cancelEdit}
                        hitSlop={2}
                        accessibilityRole="button"
                        accessibilityLabel="Cancel editing"
                        style={({ pressed }) => [styles.iconButton, { opacity: pressed ? 0.6 : 1 }]}
                      >
                        <Ionicons name="close-circle" size={24} color={c.muted} />
                      </Pressable>
                    </View>
                  </View>
                  {serving ? (
                    <View style={styles.servingRow}>
                      <Text style={[styles.servingName, { color: c.muted }]} numberOfLines={1}>
                        {serving.name}
                      </Text>
                      <ServingsInput value={serving.servings} onChange={changeServings} compact />
                    </View>
                  ) : null}
                </View>
              ) : (
                <>
                  <View style={styles.rowText}>
                    <View style={styles.chips}>
                      <Text style={[styles.chip, styles.column, { color: c.macro.c }]}>{formatGrams(entry.c)}C</Text>
                      <Text style={[styles.chip, styles.column, { color: c.macro.p }]}>{formatGrams(entry.p)}P</Text>
                      <Text style={[styles.chip, { color: c.macro.f }]}>{formatGrams(entry.f)}F</Text>
                    </View>
                    {/* The time leads its own line, named or not, so every row is the same height. */}
                    <View style={styles.detail}>
                      <Text style={[styles.time, { color: c.muted }]}>{formatTime(entry.at)}</Text>
                      {entry.name ? (
                        <Text style={[styles.name, { color: c.muted }]} numberOfLines={1}>
                          {entry.name}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                  <View style={styles.actions}>
                    <Pressable
                      onPress={() => startEdit(entry)}
                      hitSlop={2}
                      accessibilityRole="button"
                      accessibilityLabel={`Edit ${rowLabel(entry)}`}
                      style={({ pressed }) => [styles.iconButton, { opacity: pressed ? 0.6 : 1 }]}
                    >
                      <Ionicons name="pencil-outline" size={18} color={c.muted} />
                    </Pressable>
                    <Pressable
                      onPress={() => confirmDelete(entry)}
                      hitSlop={2}
                      accessibilityRole="button"
                      accessibilityLabel={`Delete ${rowLabel(entry)}`}
                      style={({ pressed }) => [styles.iconButton, { opacity: pressed ? 0.6 : 1 }]}
                    >
                      <Ionicons name="trash-outline" size={18} color={c.muted} />
                    </Pressable>
                  </View>
                </>
              )}
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: RADIUS.card,
    borderWidth: LINE,
    paddingHorizontal: SPACE.cardX,
    paddingTop: SPACE.cardY,
    // The last row brings the rest of the room under it.
    paddingBottom: SPACE.cardY - 12,
  },
  eyebrow: { fontSize: 15, fontWeight: '600', letterSpacing: -0.2 },
  empty: {
    marginTop: 10,
    marginBottom: 12,
    fontSize: 15,
    fontWeight: '500',
  },
  list: { marginTop: 4 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 12,
  },
  rowText: { flex: 1, gap: 2 },
  chips: { flexDirection: 'row', gap: 8 },
  chip: { fontSize: 16, fontWeight: '600', lineHeight: 20, fontVariant: ['tabular-nums'], fontFamily: NUMBERS },
  /** Wide enough for "125.5C", so protein and fat line up down the list too. */
  column: { minWidth: 52 },
  detail: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  time: { ...TEXT.hint, fontVariant: ['tabular-nums'], fontFamily: NUMBERS },
  name: { ...TEXT.hint, flexShrink: 1 },
  // Pulled right by the room around the last icon, so the icon itself ends on the row's edge.
  actions: { flexDirection: 'row', gap: 4, marginRight: -11 },
  editActions: { marginRight: -8 },
  iconButton: { width: 36, height: SIZE.small, alignItems: 'center', justifyContent: 'center' },
  editor: { flex: 1, gap: 10 },
  servingRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  servingName: { ...TEXT.label, flex: 1 },
  editRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  editField: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADIUS.field,
    borderWidth: LINE,
    paddingLeft: 8,
    paddingRight: 4,
    height: SIZE.small,
  },
  editLetter: { fontSize: 11, fontWeight: '600', marginRight: 4 },
  editInput: { flex: 1, minWidth: 0, fontSize: 15, fontWeight: '600', fontVariant: ['tabular-nums'], fontFamily: NUMBERS, padding: 0 },
});
