import { StyleSheet, Text, View } from 'react-native';

import { calories, type Totals } from '../storage';
import { formatNumber, LINE, MACROS, NUMBERS, useTheme } from '../theme';

/** Logged against a target: green over it, red under it. */
export const OVER_COLOR = '#1F9D55';
export const UNDER_COLOR = '#E5484D';

type Goal = Totals & { kcal: number };

/**
 * A day's targets: carbs, protein and fat in grams, then calories under a
 * line, as on the main screen. With `eaten`, what was logged sits under each
 * target (beside it for calories), with how far off it is. Runner fueling and
 * Daily Targets both show their numbers this way.
 */
export function TargetsNumbers({ target, eaten }: { target: Goal; eaten?: Totals | null }) {
  const { c } = useTheme();
  const got = eaten ? { ...eaten, kcal: calories(eaten) } : null;

  const vs = (key: keyof Goal) => {
    if (!got) return null;
    const n = Math.round(got[key]);
    const diff = n - target[key];
    return (
      <>
        {formatNumber(n)}
        {diff !== 0 ? (
          <Text style={[styles.diff, { color: diff > 0 ? OVER_COLOR : UNDER_COLOR }]}>
            {' '}
            {diff > 0 ? '+' : '−'}
            {formatNumber(Math.abs(diff))}
          </Text>
        ) : null}
      </>
    );
  };

  return (
    <View>
      <View style={styles.row}>
        {MACROS.map((m) => (
          <View key={m.key} style={styles.col}>
            <Text style={[styles.letter, { color: c.macro[m.key] }]}>{m.name}</Text>
          </View>
        ))}
      </View>
      <View style={styles.valueRow}>
        {MACROS.map((m) => (
          <View key={m.key} style={styles.col}>
            <GramValue value={formatNumber(target[m.key])} size={30} />
          </View>
        ))}
      </View>
      {got ? (
        <View style={[styles.row, styles.vsRow]}>
          {MACROS.map((m) => (
            <View key={m.key} style={styles.col}>
              <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.vs, { color: c.muted }]}>
                {vs(m.key)}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
      <View style={[styles.line, { backgroundColor: c.border }]} />
      <View style={styles.kcalRow}>
        <Text style={[styles.kcalLabel, { color: c.muted }]}>Calories</Text>
        <View style={styles.kcalRight}>
          {got ? (
            <Text numberOfLines={1} style={[styles.vs, styles.kcalVs, { color: c.muted }]}>
              {vs('kcal')}
            </Text>
          ) : null}
          <Text numberOfLines={1} style={[styles.kcal, { color: c.text }]}>
            {formatNumber(target.kcal)}
          </Text>
        </View>
      </View>
    </View>
  );
}

/**
 * A big gram figure with a small "g". A see-through one on the other side
 * balances it, so the digits themselves sit centered under the macro's name.
 */
export function GramValue({ value, size }: { value: string; size: number }) {
  const { c } = useTheme();
  const unit = (color: string) => <Text style={[styles.unit, { color }]}>g</Text>;
  const gap = <Text style={{ fontSize: Math.round(size / 3) }}> </Text>;
  return (
    <Text
      numberOfLines={1}
      adjustsFontSizeToFit
      accessibilityLabel={`${value} grams`}
      style={[styles.value, { fontSize: size, color: c.text }]}
    >
      {unit('transparent')}
      {gap}
      {value}
      {gap}
      {unit(c.faint)}
    </Text>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  col: { flex: 1, alignItems: 'center' },
  valueRow: { flexDirection: 'row', alignItems: 'baseline' },
  vsRow: { marginTop: 6, alignItems: 'baseline' },
  letter: { fontSize: 14, fontWeight: '700', letterSpacing: 0, marginBottom: 2 },
  value: { fontWeight: '600', fontVariant: ['tabular-nums'], fontFamily: NUMBERS },
  unit: { fontSize: 13, fontWeight: '600' },
  vs: { fontSize: 18, fontWeight: '600', fontVariant: ['tabular-nums'], fontFamily: NUMBERS },
  diff: { fontSize: 11, fontWeight: '600' },
  line: { height: LINE, marginTop: 14 },
  // Quieter than the macros: a row under them, like the main screen's.
  kcalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 12 },
  kcalLabel: { fontSize: 15, fontWeight: '600' },
  kcalRight: { flexDirection: 'row', alignItems: 'baseline' },
  kcal: { fontSize: 20, fontWeight: '600', fontVariant: ['tabular-nums'], fontFamily: NUMBERS },
  kcalVs: { fontSize: 15, marginRight: 10 },
});
