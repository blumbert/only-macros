import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Food, FoodDraft } from '../foods';
import { parseMacroInput } from '../macroInput';
import type { Pickable } from '../meals';
import type { LabelReading } from '../nutrition/parseLabel';
import { canScanLabels, useLabelScan, type ScanSource } from '../nutrition/useLabelScan';
import { calories, MAX_NAME } from '../storage';
import {
  formatGrams,
  formatNumber,
  inset,
  LINE,
  lift,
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
import { DoneTextInput } from './DoneTextInput';
import { LabelCamera } from './LabelCamera';
import { EMPTY_MACRO_DRAFT, MacroInputs, toMacroDraft, type MacroDraft } from './MacroInputs';
import { ScanButtons } from './ScanButtons';

/**
 * Name, serving and macros of one saved food, recipe or meal. Shared by Saved
 * foods, Meals & Recipes and the pickers.
 */
export function FoodRow({ food }: { food: Pickable }) {
  const { c } = useTheme();
  return (
    <View style={styles.rowMain}>
      <View style={styles.rowTop}>
        <Text style={[styles.foodName, { color: c.text }]} numberOfLines={1}>
          {food.name}
        </Text>
        <Text style={[styles.foodKcal, { color: c.muted }]} numberOfLines={1}>
          {formatNumber(calories(food))} kcal
        </Text>
      </View>
      <View style={styles.rowBottom}>
        {MACROS.map((m) => (
          <Text key={m.key} style={[styles.chip, { color: c.macro[m.key] }]}>
            {formatGrams(food[m.key])}
            {m.letter}
          </Text>
        ))}
        {food.note || food.serving ? (
          <Text style={[styles.serving, { color: c.muted }]} numberOfLines={1}>
            {food.note ?? `per ${food.serving}`}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

/** A saved food's name, macros per serving and serving size, typed or read from a label. */
export function FoodForm({
  food,
  onSave,
  onCancel,
  onDelete,
  hint,
}: {
  food?: Food;
  onSave: (draft: FoodDraft) => void;
  onCancel: () => void;
  onDelete?: () => void;
  /** A line under the heading, e.g. that it's saved to your foods too. */
  hint?: string;
}) {
  const { c, isDark } = useTheme();
  const { state, requestCamera, read, scanLibrary } = useLabelScan();
  const [cameraOpen, setCameraOpen] = useState(false);
  const [name, setName] = useState(food?.name ?? '');
  const [draft, setDraft] = useState<MacroDraft>(food ? toMacroDraft(food) : EMPTY_MACRO_DRAFT);
  const [serving, setServing] = useState(food?.serving ?? '');
  const [missing, setMissing] = useState<MacroKey[]>([]);

  const fill = (reading: LabelReading | null) => {
    if (!reading) return;
    setDraft({
      c: reading.c !== undefined ? String(reading.c) : '',
      p: reading.p !== undefined ? String(reading.p) : '',
      f: reading.f !== undefined ? String(reading.f) : '',
    });
    setMissing((['c', 'p', 'f'] as MacroKey[]).filter((k) => reading[k] === undefined));
    if (reading.servingSize) setServing(reading.servingSize);
  };

  const handleScan = async (source: ScanSource) => {
    if (source === 'library') {
      fill(await scanLibrary());
      return;
    }
    if (await requestCamera()) setCameraOpen(true);
  };

  const values = {
    c: parseMacroInput(draft.c),
    p: parseMacroInput(draft.p),
    f: parseMacroInput(draft.f),
  };
  const canSave = !!name.trim() && values.c + values.p + values.f > 0;

  return (
    <View style={[styles.card, inset(c, isDark)]}>
      <Text style={[styles.eyebrow, styles.sectionLabel, { color: c.muted }]}>
        {food ? 'Edit Food' : 'New Food'}
      </Text>
      {hint ? <Text style={[styles.hint, { color: c.muted }]}>{hint}</Text> : null}
      <DoneTextInput
        value={name}
        onChangeText={setName}
        placeholder="Name"
        placeholderTextColor={c.faint}
        selectionColor={c.text}
        maxLength={MAX_NAME}
        autoFocus={!food && !canScanLabels}
        returnKeyType="done"
        accessibilityLabel="Food name"
        style={[styles.input, { color: c.text, backgroundColor: c.surface, borderColor: c.border }]}
      />

      <Text style={[styles.eyebrow, styles.sectionLabel, styles.spaced, { color: c.muted }]}>
        Per Serving
      </Text>
      <MacroInputs draft={draft} onChange={setDraft} labelPrefix="Per serving" missing={missing} />
      <DoneTextInput
        value={serving}
        onChangeText={setServing}
        placeholder="Serving size (optional), e.g. 1 bar"
        placeholderTextColor={c.faint}
        selectionColor={c.text}
        maxLength={40}
        returnKeyType="done"
        accessibilityLabel="Serving size"
        style={[
          styles.input,
          styles.servingInput,
          { color: c.text, backgroundColor: c.surface, borderColor: c.border },
        ]}
      />

      {canScanLabels ? (
        <>
          <Text style={[styles.eyebrow, styles.sectionLabel, styles.spaced, { color: c.muted }]}>
            Fill From a Label
          </Text>
          <ScanButtons state={state} onScan={(s) => void handleScan(s)} />
          <LabelCamera
            visible={cameraOpen}
            onPhoto={(uri) => {
              setCameraOpen(false);
              void read(uri).then(fill);
            }}
            onClose={() => setCameraOpen(false)}
          />
        </>
      ) : null}

      <View style={styles.formActions}>
        {onDelete ? (
          <Pressable onPress={onDelete} hitSlop={8} accessibilityRole="button" style={styles.deleteButton}>
            <Ionicons name="trash-outline" size={18} color={c.muted} />
            <Text style={[styles.deleteLabel, { color: c.muted }]}>Delete</Text>
          </Pressable>
        ) : (
          <View />
        )}
        <View style={styles.formButtons}>
          <Pressable
            onPress={onCancel}
            hitSlop={8}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.secondary,
              { backgroundColor: c.surface, borderColor: c.border, opacity: pressed ? 0.6 : 1 },
              lift(isDark),
            ]}
          >
            <Text style={[styles.secondaryLabel, { color: c.text }]}>Cancel</Text>
          </Pressable>
          <Pressable
            onPress={() => onSave({ name, ...values, serving })}
            disabled={!canSave}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.primary,
              { backgroundColor: primary(c, canSave).fill, opacity: pressed ? 0.8 : 1 },
            ]}
          >
            <Text style={[styles.primaryLabel, { color: primary(c, canSave).ink }]}>Save</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  rowMain: { flex: 1 },
  rowTop: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 10 },
  foodName: { ...TEXT.row, flexShrink: 1 },
  foodKcal: { ...TEXT.hint, fontVariant: ['tabular-nums'], fontFamily: NUMBERS },
  rowBottom: { flexDirection: 'row', alignItems: 'baseline', gap: 10, marginTop: 2 },
  chip: { ...TEXT.label, fontVariant: ['tabular-nums'], fontFamily: NUMBERS },
  serving: { fontSize: 12, fontWeight: '500', lineHeight: 18, flexShrink: 1 },
  card: {
    borderRadius: RADIUS.card,
    paddingHorizontal: SPACE.cardX,
    paddingVertical: SPACE.cardY,
  },
  eyebrow: { ...TEXT.label },
  sectionLabel: { marginBottom: 8 },
  hint: { ...TEXT.hint, marginTop: -4, marginBottom: 10 },
  spaced: { marginTop: 16 },
  input: {
    height: SIZE.field,
    borderRadius: RADIUS.field,
    borderWidth: LINE,
    paddingHorizontal: 12,
    fontSize: TEXT.row.fontSize,
    fontWeight: '600',
  },
  servingInput: { marginTop: 8, fontSize: 14, fontWeight: '500' },
  formActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 16,
  },
  formButtons: { flexDirection: 'row', gap: 8 },
  // The icon has empty room on its left: this puts the can at the card's text edge.
  deleteButton: { flexDirection: 'row', alignItems: 'center', gap: 4, height: SIZE.small, marginLeft: -2 },
  deleteLabel: { ...TEXT.link },
  secondary: {
    height: SIZE.small,
    minWidth: 84,
    paddingHorizontal: 16,
    borderRadius: RADIUS.field,
    borderWidth: LINE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryLabel: { ...TEXT.link },
  primary: {
    height: SIZE.small,
    minWidth: 84,
    paddingHorizontal: 16,
    borderRadius: RADIUS.field,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryLabel: { ...TEXT.link },
});
