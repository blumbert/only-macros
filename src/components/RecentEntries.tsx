import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { confirmDestructive } from '../confirm';
import { formatTime } from '../date';
import { parseServingsName, servingsName } from '../foods';
import { parseMacroInput, sanitizeMacroInput } from '../macroInput';
import { scale } from '../nutrition/parseLabel';
import type { Entry, Totals } from '../storage';
import { formatGrams, MACROS, useTheme, type MacroKey } from '../theme';
import { DoneTextInput } from './DoneTextInput';
import { ServingsInput } from './ServingsInput';

type Props = {
  entries: Entry[];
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

export function RecentEntries({ entries, onSave, onDelete }: Props) {
  const { c } = useTheme();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>({ c: '', p: '', f: '' });
  const [serving, setServing] = useState<Serving | null>(null);

  const sorted = [...entries].sort((a, b) => b.at - a.at);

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
    <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
      <Text style={[styles.eyebrow, { color: c.muted }]}>RECENT ENTRIES</Text>

      {sorted.length === 0 ? (
        <Text style={[styles.empty, { color: c.faint }]}>Nothing logged yet today</Text>
      ) : (
        <View style={styles.list}>
          {sorted.map((entry, i) => (
            <View
              key={entry.id}
              style={[styles.row, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border }]}
            >
              {editingId === entry.id ? (
                <View style={styles.editor}>
                  <View style={styles.editRow}>
                    {MACROS.map((m) => (
                      <View
                        key={m.key}
                        style={[styles.editField, { backgroundColor: c.surfaceAlt, borderColor: c.border }]}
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
                    <Pressable
                      onPress={() => saveEdit(entry.id)}
                      hitSlop={8}
                      accessibilityRole="button"
                      accessibilityLabel="Save entry"
                      style={({ pressed }) => [styles.iconButton, { opacity: pressed ? 0.6 : 1 }]}
                    >
                      <Ionicons name="checkmark-circle" size={24} color={c.macro.p} />
                    </Pressable>
                    <Pressable
                      onPress={cancelEdit}
                      hitSlop={8}
                      accessibilityRole="button"
                      accessibilityLabel="Cancel editing"
                      style={({ pressed }) => [styles.iconButton, { opacity: pressed ? 0.6 : 1 }]}
                    >
                      <Ionicons name="close-circle" size={24} color={c.faint} />
                    </Pressable>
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
                    <View style={styles.rowMain}>
                      <Text style={[styles.time, { color: c.faint }]}>{formatTime(entry.at)}</Text>
                      <View style={styles.chips}>
                        <Text style={[styles.chip, { color: c.macro.c }]}>{formatGrams(entry.c)}C</Text>
                        <Text style={[styles.chip, { color: c.macro.p }]}>{formatGrams(entry.p)}P</Text>
                        <Text style={[styles.chip, { color: c.macro.f }]}>{formatGrams(entry.f)}F</Text>
                      </View>
                    </View>
                    {entry.name ? (
                      <Text style={[styles.name, { color: c.muted }]} numberOfLines={1}>
                        {entry.name}
                      </Text>
                    ) : null}
                  </View>
                  <View style={styles.actions}>
                    <Pressable
                      onPress={() => startEdit(entry)}
                      hitSlop={8}
                      accessibilityRole="button"
                      accessibilityLabel={`Edit ${rowLabel(entry)}`}
                      style={({ pressed }) => [styles.iconButton, { opacity: pressed ? 0.6 : 1 }]}
                    >
                      <Ionicons name="pencil-outline" size={18} color={c.muted} />
                    </Pressable>
                    <Pressable
                      onPress={() => confirmDelete(entry)}
                      hitSlop={8}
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
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth * 2,
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 6,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.1,
  },
  empty: {
    marginTop: 14,
    marginBottom: 10,
    fontSize: 14,
    fontWeight: '500',
  },
  list: { marginTop: 10 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
  },
  rowText: { flexShrink: 1 },
  rowMain: { flexDirection: 'row', alignItems: 'baseline', gap: 12, flexShrink: 1 },
  name: { fontSize: 13, fontWeight: '600', marginTop: 3 },
  time: { fontSize: 12, fontWeight: '600', fontVariant: ['tabular-nums'] },
  chips: { flexDirection: 'row', gap: 10 },
  chip: { fontSize: 14, fontWeight: '700', fontVariant: ['tabular-nums'] },
  actions: { flexDirection: 'row', gap: 4 },
  iconButton: { padding: 4 },
  editor: { flex: 1, gap: 10 },
  servingRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  servingName: { flex: 1, fontSize: 13, fontWeight: '600' },
  editRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  editField: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth * 2,
    paddingHorizontal: 8,
    height: 40,
  },
  editLetter: { fontSize: 11, fontWeight: '800', marginRight: 4 },
  editInput: { flex: 1, fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'], padding: 0 },
});
