import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { calories, type Totals } from '../storage';
import { MacroRing } from './MacroRing';
import { GramValue } from './TargetsNumbers';
import { formatGrams, formatNumber, inset, LINE, MACROS, NUMBERS, RADIUS, SPACE, useTheme } from '../theme';

type Props = {
  totals: Totals;
  dayLabel: string;
  /** The day's targets, shown under each total when Daily Targets is set to. */
  goal?: (Totals & { kcal: number }) | null;
  /** The card's width, where it isn't the main screen's. */
  width?: number;
};

/** How much of a target is eaten, 0 to 1; a full bar once it's reached. */
function progress(eaten: number, target: number): number {
  if (target <= 0) return eaten > 0 ? 1 : 0;
  return Math.max(0, Math.min(1, eaten / target));
}

export function TotalsPanel({ totals, dayLabel, goal, width }: Props) {
  const { c, isDark } = useTheme();
  const screen = useWindowDimensions().width;
  const kcal = calories(totals);
  // On a very narrow phone the rings shrink to fit three across.
  const ring = Math.min(RING, Math.floor(((width ?? screen - SIDES) - 2 * SPACE.cardX) / 3) - 6);
  // A decimal makes a number longer, so all three sit a size down together.
  const valueSize = MACROS.some((m) => formatGrams(totals[m.key]).includes('.')) ? 24 : 30;

  const shares = MACROS.map((m) => ({
    key: m.key,
    color: c.macro[m.key],
    portion: kcal > 0 ? (totals[m.key] * m.kcalPerGram) / kcal : 0,
  }));

  return (
    <View style={[styles.card, inset(c, isDark)]}>
      <View style={styles.header}>
        <Text style={[styles.eyebrow, { color: c.muted }]}>Daily Totals</Text>
        <Text style={[styles.day, { color: c.muted }]}>{dayLabel}</Text>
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
                  size={ring}
                  thickness={7}
                  color={c.macro[m.key]}
                  track={c.track}
                >
                  <Text style={[styles.ringLetter, { color: c.macro[m.key] }]}>{m.letter}</Text>
                  <Text
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    style={[styles.ringValue, { color: c.text, maxWidth: ring - 22 }]}
                  >
                    {grams}
                  </Text>
                  {/* No room for it in the What's New popup on the narrowest phones. */}
                  {ring >= 74 ? (
                    <Text style={[styles.ringTarget, { color: c.muted }]}>/ {formatNumber(goal[m.key])} g</Text>
                  ) : null}
                </MacroRing>
              </View>
            );
          }
          return (
            <View key={m.key} style={styles.col}>
              <Text style={[styles.macroLetter, { color: c.macro[m.key] }]}>{m.letter}</Text>
              <View style={styles.macroValue}>
                <GramValue value={grams} size={valueSize} />
              </View>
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

      <View style={[styles.calorieRow, goal && [styles.calorieLine, { borderTopColor: c.border }]]}>
        <Text style={[styles.calorieLabel, { color: c.muted }]}>Calories</Text>
        <Text style={[styles.calorieValue, { color: c.text }]}>
          {formatNumber(kcal)}
          <Text style={[styles.calorieUnit, { color: goal ? c.muted : c.faint }]}>
            {goal ? ` / ${formatNumber(goal.kcal)}` : ' kcal'}
          </Text>
        </Text>
      </View>
    </View>
  );
}

/** The rings' width wherever three fit across the card. */
const RING = 92;
/** The main screen's room beside the card, both sides together. */
const SIDES = 2 * 16;

const styles = StyleSheet.create({
  card: {
    borderRadius: RADIUS.card,
    borderWidth: LINE,
    paddingHorizontal: SPACE.cardX,
    paddingTop: SPACE.cardY,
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
    marginBottom: 8,
  },
  // One height for both sizes, so the bar under them stays put.
  macroValue: { height: 36, justifyContent: 'center' },
  ringLetter: { fontSize: 12, fontWeight: '700' },
  ringValue: {
    fontSize: 21,
    fontWeight: '600',
    letterSpacing: -0.3,
    fontVariant: ['tabular-nums'],
    fontFamily: NUMBERS,
  },
  ringTarget: { fontSize: 11, fontWeight: '500', fontVariant: ['tabular-nums'], fontFamily: NUMBERS },
  bar: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
    flexDirection: 'row',
    gap: 2,
  },
  share: { borderRadius: 3 },
  // Macros lead; the calories sit under them, smaller. The share bar sets
  // them apart by itself; under the rings a line does.
  calorieRow: {
    marginTop: 4,
    paddingVertical: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  calorieLine: { borderTopWidth: LINE },
  calorieLabel: { fontSize: 15, fontWeight: '500' },
  calorieValue: {
    fontSize: 20,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    fontFamily: NUMBERS,
  },
  calorieUnit: { fontSize: 14, fontWeight: '500' },
});
