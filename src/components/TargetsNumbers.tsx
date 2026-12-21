import { StyleSheet, Text, View } from 'react-native';

import { calories, type Totals } from '../storage';
import { formatNumber, MACROS, NUMBERS, useTheme } from '../theme';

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
            <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.value, { color: c.text }]}>
              {formatNumber(target[m.key])}
              <Text style={styles.gap}> </Text>
              <Text style={[styles.unit, { color: c.faint }]}>g</Text>
            </Text>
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
        <Text numberOfLines={1} style={[styles.kcal, { color: c.text }]}>
          {formatNumber(target.kcal)}
          <Text style={styles.gap}> </Text>
          <Text style={[styles.unit, { color: c.faint }]}>kcal</Text>
        </Text>
        {got ? (
          <Text numberOfLines={1} style={[styles.vs, styles.kcalVs, { color: c.muted }]}>
            {vs('kcal')}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', marginTop: 10 },
  col: { flex: 1, alignItems: 'center' },
  valueRow: { flexDirection: 'row', alignItems: 'baseline' },
  vsRow: { marginTop: 6, alignItems: 'baseline' },
  letter: { fontSize: 14, fontWeight: '700', letterSpacing: 0, marginBottom: 2 },
  value: { fontSize: 30, fontWeight: '600', fontVariant: ['tabular-nums'], fontFamily: NUMBERS },
  unit: { fontSize: 13, fontWeight: '600' },
  // A space between a number and its unit that reads as one: the unit's own
  // would be a hairline beside 30pt digits.
  gap: { fontSize: 17 },
  vs: { fontSize: 18, fontWeight: '600', fontVariant: ['tabular-nums'], fontFamily: NUMBERS },
  diff: { fontSize: 11, fontWeight: '600' },
  line: { height: 1, marginTop: 14 },
  // The target and what was logged, centred under the macros.
  kcalRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'baseline', marginTop: 12 },
  kcal: { fontSize: 30, fontWeight: '600', fontVariant: ['tabular-nums'], fontFamily: NUMBERS },
  kcalVs: { fontSize: 16, marginLeft: 10 },
});
