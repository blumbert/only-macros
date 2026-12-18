import { useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { calories, type Totals } from '../storage';
import type { ManualTargets } from '../targets/model';
import { formatNumber, LINE, type MacroKey, MACROS, NUMBERS, useTheme } from '../theme';
import { DoneTextInput } from './DoneTextInput';

type Draft = Record<MacroKey, string>;

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const toDraft = (t: Totals | undefined): Draft =>
  t ? { c: String(Math.round(t.c)), p: String(Math.round(t.p)), f: String(Math.round(t.f)) } : { c: '', p: '', f: '' };

const grams = (s: string) => {
  const n = parseFloat(s);
  return Number.isFinite(n) && n >= 0 ? n : NaN;
};

const toTotals = (d: Draft): Totals | null => {
  const t = { c: grams(d.c), p: grams(d.p), f: grams(d.f) };
  return [t.c, t.p, t.f].every((n) => Number.isFinite(n) && n <= 2000) ? t : null;
};

const kcalOf = (d: Draft) => {
  const t = { c: grams(d.c) || 0, p: grams(d.p) || 0, f: grams(d.f) || 0 };
  return Math.round(calories(t));
};

type Props = {
  initial: ManualTargets | null;
  /** Starting numbers when there's nothing typed yet, e.g. the worked-out targets. */
  suggestion: Totals | null;
  onSave: (manual: ManualTargets) => void;
  onCancel?: () => void;
};

/** Targets typed in by hand: one set for every day, or one for each day of the week. */
export function ManualTargetsForm({ initial, suggestion, onSave, onCancel }: Props) {
  const { c } = useTheme();
  const start = initial?.every ?? suggestion ?? undefined;
  const [byWeekday, setByWeekday] = useState(initial?.byWeekday ?? false);
  const [every, setEvery] = useState<Draft>(toDraft(start));
  const [week, setWeek] = useState<Draft[]>(
    Array.from({ length: 7 }, (_, i) => toDraft(initial?.week[i] ?? start)),
  );
  const [error, setError] = useState<string | null>(null);

  const setDay = (i: number, key: MacroKey, value: string) => {
    setWeek((prev) => prev.map((d, j) => (j === i ? { ...d, [key]: value } : d)));
    setError(null);
  };

  const submit = () => {
    const everyT = toTotals(every);
    const weekT = week.map(toTotals);
    if (!byWeekday && !everyT) return setError('Enter carbs, protein and fat in grams.');
    if (byWeekday && weekT.some((t) => !t)) return setError('Enter carbs, protein and fat for every day.');
    const firstDay = weekT[0] ?? everyT;
    setError(null);
    onSave({
      byWeekday,
      every: (byWeekday ? firstDay : everyT) as Totals,
      week: weekT.map((t) => (t ?? everyT ?? firstDay) as Totals),
    });
  };

  const box = (value: string, onChange: (v: string) => void, key: MacroKey, label: string, compact: boolean) => (
    <View
      key={key}
      style={[
        compact ? styles.smallBox : styles.box,
        { backgroundColor: c.surfaceAlt, borderColor: c.border },
      ]}
    >
      {compact ? null : <Text style={[styles.boxLetter, { color: c.macro[key] }]}>{label}</Text>}
      <DoneTextInput
        value={value}
        onChangeText={(v) => onChange(v.replace(/[^0-9.]/g, ''))}
        keyboardType="decimal-pad"
        inputMode="decimal"
        placeholder="0"
        placeholderTextColor={c.faint}
        maxLength={4}
        accessibilityLabel={label}
        style={[compact ? styles.smallInput : styles.input, { color: c.text }]}
      />
      <Text style={[styles.unit, { color: c.faint }]}>g</Text>
    </View>
  );

  return (
    <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
      <View style={styles.switchRow}>
        <Text style={[styles.switchLabel, { color: c.text }]}>Different targets each day of the week</Text>
        <Switch
          value={byWeekday}
          onValueChange={(v) => {
            setByWeekday(v);
            setError(null);
          }}
          accessibilityLabel="Different targets each day of the week"
        />
      </View>

      {!byWeekday ? (
        <>
          <Text style={[styles.section, { color: c.muted }]}>EVERY DAY</Text>
          <View style={styles.boxes}>
            {MACROS.map((m) =>
              box(every[m.key], (v) => {
                setEvery((prev) => ({ ...prev, [m.key]: v }));
                setError(null);
              }, m.key, m.letter, false),
            )}
          </View>
          <Text style={[styles.kcal, { color: c.muted }]}>{formatNumber(kcalOf(every))} kcal a day</Text>
        </>
      ) : (
        <>
          <View style={[styles.weekHead]}>
            <View style={styles.dayLabel} />
            {MACROS.map((m) => (
              <Text key={m.key} style={[styles.weekLetter, { color: c.macro[m.key] }]}>
                {m.letter}
              </Text>
            ))}
            <Text style={[styles.weekKcalHead, { color: c.muted }]}>kcal</Text>
          </View>
          {week.map((d, i) => (
            <View key={WEEKDAYS[i]} style={styles.weekRow}>
              <Text style={[styles.dayLabel, { color: c.text }]}>{WEEKDAYS[i]}</Text>
              {MACROS.map((m) => box(d[m.key], (v) => setDay(i, m.key, v), m.key, `${WEEKDAYS[i]} ${m.name}`, true))}
              <Text style={[styles.weekKcal, { color: c.muted }]}>{formatNumber(kcalOf(d))}</Text>
            </View>
          ))}
          <Pressable
            onPress={() => setWeek((prev) => prev.map(() => ({ ...prev[0] })))}
            hitSlop={8}
            accessibilityRole="button"
            style={styles.copy}
          >
            <Text style={[styles.copyLabel, { color: c.text }]}>Copy Monday to every day</Text>
          </Pressable>
        </>
      )}

      {error ? <Text style={[styles.error, { color: c.macro.c }]}>{error}</Text> : null}

      <Pressable
        onPress={submit}
        accessibilityRole="button"
        style={({ pressed }) => [styles.save, { backgroundColor: c.accent, opacity: pressed ? 0.75 : 1 }]}
      >
        <Text style={[styles.saveLabel, { color: c.onAccent }]}>{initial ? 'Save' : 'Use these targets'}</Text>
      </Pressable>
      {onCancel ? (
        <Pressable onPress={onCancel} accessibilityRole="button" style={styles.cancel} hitSlop={8}>
          <Text style={[styles.cancelLabel, { color: c.muted }]}>Cancel</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const hairline = LINE;

const styles = StyleSheet.create({
  card: { borderRadius: 20, borderWidth: hairline, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 16 },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  switchLabel: { flex: 1, fontSize: 14, fontWeight: '500' },
  section: { fontSize: 12, fontWeight: '600', letterSpacing: 0.6, marginTop: 18, marginBottom: 8 },
  boxes: { flexDirection: 'row', gap: 8 },
  box: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: hairline,
    paddingHorizontal: 10,
    height: 46,
  },
  boxLetter: { fontSize: 12, fontWeight: '600', marginRight: 6 },
  input: { flex: 1, minWidth: 0, fontSize: 17, fontWeight: '600', fontVariant: ['tabular-nums'], fontFamily: NUMBERS, padding: 0 },
  unit: { fontSize: 12, fontWeight: '600', marginLeft: 2 },
  kcal: { fontSize: 13, fontWeight: '600', marginTop: 10, textAlign: 'center', fontVariant: ['tabular-nums'], fontFamily: NUMBERS },
  weekHead: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 16, marginBottom: 4 },
  weekLetter: { flex: 1, textAlign: 'center', fontSize: 11, fontWeight: '600' },
  weekKcalHead: { width: 48, textAlign: 'right', fontSize: 11, fontWeight: '600' },
  weekRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  dayLabel: { width: 36, fontSize: 13, fontWeight: '600' },
  smallBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 10,
    borderWidth: hairline,
    paddingHorizontal: 8,
    height: 38,
  },
  smallInput: { flex: 1, minWidth: 0, fontSize: 15, fontWeight: '600', fontVariant: ['tabular-nums'], fontFamily: NUMBERS, padding: 0 },
  weekKcal: { width: 48, textAlign: 'right', fontSize: 13, fontWeight: '600', fontVariant: ['tabular-nums'], fontFamily: NUMBERS },
  copy: { alignSelf: 'center', marginTop: 14 },
  copyLabel: { fontSize: 14, fontWeight: '600' },
  error: { fontSize: 13, fontWeight: '600', marginTop: 14 },
  save: { marginTop: 18, height: 50, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  saveLabel: { fontSize: 16, fontWeight: '600' },
  cancel: { alignSelf: 'center', marginTop: 12 },
  cancelLabel: { fontSize: 14, fontWeight: '600' },
});
