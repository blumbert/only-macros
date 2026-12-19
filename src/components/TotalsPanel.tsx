import { StyleSheet, Text, View } from 'react-native';

import { calories, type Totals } from '../storage';
import { MacroRing } from './MacroRing';
import { formatGrams, formatNumber, inset, LINE, MACROS, NUMBERS, RADIUS, useTheme } from '../theme';

type Props = {
  totals: Totals;
  dayLabel: string;
  /** The day's targets, shown under each total when Daily Targets is set to. */
  goal?: (Totals & { kcal: number }) | null;
};

/** How much of a target is eaten, 0 to 1; a full bar once it's reached. */
function progress(eaten: number, target: number): number {
  if (target <= 0) return eaten > 0 ? 1 : 0;
  return Math.max(0, Math.min(1, eaten / target));
}

export function TotalsPanel({ totals, dayLabel, goal }: Props) {
  const { c, isDark } = useTheme();
  const kcal = calories(totals);

  const shares = MACROS.map((m) => ({
    key: m.key,
    color: c.macro[m.key],
    portion: kcal > 0 ? (totals[m.key] * m.kcalPerGram) / kcal : 0,
  }));

  return (
    <View style={[styles.card, inset(c, isDark)]}>
      <View style={styles.header}>
        <Text style={[styles.eyebrow, { color: c.muted }]}>Daily Totals</Text>
        <Text style={[styles.day, { color: c.faint }]}>{dayLabel}</Text>
      </View>

      <View style={styles.row}>
        {MACROS.map((m) => {
          const grams = formatGrams(totals[m.key]);
          // With targets on: a ring for each, the letter, total and target inside.
          if (goal) {
            return (
              <View key={m.key} style={styles.col}>
                <MacroRing
                  progress={progress(totals[m.key], goal[m.key])}
                  size={RING}
                  thickness={7}
                  color={c.macro[m.key]}
                  track={c.track}
                >
                  <Text style={[styles.ringLetter, { color: c.macro[m.key] }]}>{m.letter}</Text>
                  <Text
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    style={[styles.ringValue, { color: c.text }]}
                  >
                    {grams}
                  </Text>
                  <Text style={[styles.ringTarget, { color: c.muted }]}>/ {formatNumber(goal[m.key])} g</Text>
                </MacroRing>
              </View>
            );
          }
          return (
          <View key={m.key} style={styles.col}>
            <Text style={[styles.macroLetter, { color: c.macro[m.key] }]}>{m.letter}</Text>
            {/* A decimal makes the number longer, so it sits a size down. */}
            <Text style={[styles.macroValue, grams.includes('.') && styles.macroValueLong, { color: c.text }]}>
              {grams}
              <Text style={[styles.macroUnit, { color: c.faint }]}> g</Text>
            </Text>
          </View>
          );
        })}
      </View>

      {/* Each macro's share of the calories, with a sliver of space between.
          With targets on, each macro's own bar takes its place. */}
      {goal ? null : (
        <View style={[styles.bar, { backgroundColor: c.track }]}>
          {shares.map((s) =>
            s.portion > 0 ? (
              <View key={s.key} style={[styles.share, { flex: s.portion, backgroundColor: s.color }]} />
            ) : null,
          )}
        </View>
      )}

      <View style={[styles.calorieRow, goal && styles.calorieRowNear, { borderTopColor: c.border }]}>
        <Text style={[styles.calorieLabel, { color: c.muted }]}>Calories</Text>
        <Text style={[styles.calorieValue, { color: c.text }]}>
          {formatNumber(kcal)}
          <Text style={[styles.calorieUnit, { color: c.faint }]}>
            {goal ? ` / ${formatNumber(goal.kcal)}` : ' kcal'}
          </Text>
        </Text>
      </View>
    </View>
  );
}

/** The rings' width: three fit across the card on the smallest phones. */
const RING = 92;

const styles = StyleSheet.create({
  card: {
    borderRadius: RADIUS.card,
    borderWidth: LINE,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 4,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  eyebrow: { fontSize: 15, fontWeight: '600', letterSpacing: -0.2 },
  day: { fontSize: 13, fontWeight: '500' },
  row: {
    flexDirection: 'row',
    marginTop: 16,
    marginBottom: 16,
  },
  col: {
    flex: 1,
    alignItems: 'center',
  },
  macroLetter: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.6,
    marginBottom: 8,
  },
  macroValue: {
    fontSize: 30,
    // One height for both sizes, so the bars under them line up.
    lineHeight: 36,
    fontWeight: '600',
    letterSpacing: -0.4,
    fontVariant: ['tabular-nums'],
    fontFamily: NUMBERS,
  },
  macroValueLong: { fontSize: 24 },
  ringLetter: { fontSize: 12, fontWeight: '700', letterSpacing: 0.6 },
  ringValue: {
    fontSize: 21,
    fontWeight: '600',
    letterSpacing: -0.3,
    fontVariant: ['tabular-nums'],
    fontFamily: NUMBERS,
    maxWidth: RING - 22,
  },
  ringTarget: { fontSize: 11, fontWeight: '500', fontVariant: ['tabular-nums'], fontFamily: NUMBERS },
  macroUnit: { fontSize: 15, fontWeight: '500', letterSpacing: 0 },
  progress: {
    alignSelf: 'stretch',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
    paddingHorizontal: 6,
  },
  track: { alignSelf: 'stretch', height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 3 },
  target: { fontSize: 12, fontWeight: '500', fontVariant: ['tabular-nums'], fontFamily: NUMBERS },
  bar: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
    flexDirection: 'row',
    gap: 2,
  },
  share: { borderRadius: 3 },
  // Macros lead; the calories sit under them, smaller.
  calorieRow: {
    marginTop: 18,
    paddingVertical: 14,
    borderTopWidth: LINE,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  calorieRowNear: { marginTop: 4 },
  calorieLabel: { fontSize: 15, fontWeight: '500' },
  calorieValue: {
    fontSize: 20,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    fontFamily: NUMBERS,
  },
  calorieUnit: { fontSize: 14, fontWeight: '500' },
});
