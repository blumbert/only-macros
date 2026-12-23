import { useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { calories, type Totals } from '../storage';
import type { ManualTargets } from '../targets/model';
import {
  formatNumber,
  inset,
  type MacroKey,
  MACROS,
  NUMBERS,
  RADIUS,
  SIZE,
  SPACE,
  TEXT,
  useTheme,
} from '../theme';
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
  const { c, isDark } = useTheme();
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

  const input = (value: string, onChange: (v: string) => void, label: string, compact: boolean) => (
    <DoneTextInput
      value={value}
      onChangeText={(v) => onChange(v.replace(/[^0-9.]/g, ''))}
      keyboardType="decimal-pad"
      inputMode="decimal"
      placeholder="0"
      placeholderTextColor={c.faint}
      maxLength={4}
      accessibilityLabel={label}
      style={[styles.input, compact && styles.smallInput, { color: c.text }]}
    />
  );

  return (
    <View style={[styles.card, inset(c, isDark)]}>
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
          <Text style={[styles.section, { color: c.muted }]}>Every Day</Text>
          <View style={styles.boxes}>
            {MACROS.map((m) => (
              <View key={m.key} style={styles.field}>
                <Text style={[styles.name, { color: c.macro[m.key] }]}>{m.name}</Text>
                <View style={[styles.box, { backgroundColor: c.surface }]}>
                  {input(every[m.key], (v) => {
                    setEvery((prev) => ({ ...prev, [m.key]: v }));
                    setError(null);
                  }, m.name, false)}
                  <Text style={[styles.unit, { color: c.faint }]}>g</Text>
                </View>
              </View>
            ))}
          </View>
          <Text style={[styles.kcal, { color: c.muted }]}>{formatNumber(kcalOf(every))} kcal a day</Text>
        </>
      ) : (
        <>
          <View style={styles.weekHead}>
            <View style={styles.dayLabel} />
            {MACROS.map((m) => (
              <Text key={m.key} numberOfLines={1} style={[styles.weekName, { color: c.macro[m.key] }]}>
                {m.name}
              </Text>
            ))}
            <Text style={[styles.weekKcalHead, { color: c.muted }]}>kcal</Text>
          </View>
          {week.map((d, i) => (
            <View key={WEEKDAYS[i]} style={styles.weekRow}>
              <Text style={[styles.dayLabel, { color: c.text }]}>{WEEKDAYS[i]}</Text>
              {/* No "g" in these: on a narrow phone it would take the last digit's room. */}
              {MACROS.map((m) => (
                <View key={m.key} style={[styles.smallBox, { backgroundColor: c.surface }]}>
                  {input(d[m.key], (v) => setDay(i, m.key, v), `${WEEKDAYS[i]} ${m.name}`, true)}
                </View>
              ))}
              <Text style={[styles.weekKcal, { color: c.muted }]}>{formatNumber(kcalOf(d))}</Text>
            </View>
          ))}
          <Pressable
            onPress={() => setWeek((prev) => prev.map(() => ({ ...prev[0] })))}
            hitSlop={12}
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
        <Pressable onPress={onCancel} accessibilityRole="button" style={styles.cancel} hitSlop={12}>
          <Text style={[styles.cancelLabel, { color: c.muted }]}>Cancel</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: RADIUS.card, paddingHorizontal: SPACE.cardX, paddingVertical: SPACE.cardY },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  switchLabel: { flex: 1, fontSize: 14, fontWeight: '500' },
  section: { ...TEXT.label, marginTop: 16, marginBottom: 8 },
  boxes: { flexDirection: 'row', gap: 8 },
  field: { flex: 1 },
  name: { ...TEXT.label, marginBottom: 4 },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADIUS.field,
    paddingHorizontal: 10,
    height: SIZE.field,
  },
  input: {
    flex: 1,
    // A web <input> has an intrinsic width and won't shrink in a row without this.
    minWidth: 0,
    // As tall as its box, so a tap anywhere in it lands.
    alignSelf: 'stretch',
    fontSize: 17,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    fontFamily: NUMBERS,
    padding: 0,
  },
  unit: { fontSize: 12, fontWeight: '600', marginLeft: 2 },
  kcal: { ...TEXT.hint, marginTop: 16, textAlign: 'center', fontVariant: ['tabular-nums'], fontFamily: NUMBERS },
  weekHead: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 16 },
  weekName: { flex: 1, textAlign: 'center', fontSize: 12, fontWeight: '600' },
  weekKcalHead: { width: 42, textAlign: 'right', fontSize: 12, fontWeight: '500' },
  weekRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  dayLabel: { width: 32, fontSize: 13, fontWeight: '600' },
  smallBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADIUS.small,
    paddingHorizontal: 4,
    height: SIZE.small,
  },
  smallInput: { fontSize: 15, textAlign: 'center' },
  weekKcal: { width: 42, textAlign: 'right', fontSize: 13, fontWeight: '500', fontVariant: ['tabular-nums'], fontFamily: NUMBERS },
  copy: { alignSelf: 'center', marginTop: 16 },
  copyLabel: TEXT.link,
  error: { ...TEXT.label, marginTop: 16, textAlign: 'center' },
  save: {
    marginTop: 16,
    height: SIZE.button,
    borderRadius: RADIUS.button,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveLabel: TEXT.button,
  cancel: { alignSelf: 'center', marginTop: 16 },
  cancelLabel: TEXT.link,
});
