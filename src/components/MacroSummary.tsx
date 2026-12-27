import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { calories, type Totals } from '../storage';
import { formatGrams, formatNumber, LINE, MACROS, NUMBERS, SPACE, useTheme } from '../theme';
import { MacroRing } from './MacroRing';
import { GramValue } from './TargetsNumbers';

export type Goal = Totals & { kcal: number };

/** How much of a target is eaten, 0 to 1; a full ring once it's reached. */
function progress(eaten: number, target: number): number {
  if (target <= 0) return eaten > 0 ? 1 : 0;
  return Math.max(0, Math.min(1, eaten / target));
}

/**
 * A day against its targets: a ring for each macro, with the letter, total and
 * target inside. `width` is the card's, where it isn't the screen's.
 */
export function MacroRings({ totals, goal, width }: { totals: Totals; goal: Goal; width?: number }) {
  const { c } = useTheme();
  const screen = useWindowDimensions().width;
  // On a very narrow phone the rings shrink to fit three across.
  const ring = Math.min(RING, Math.floor(((width ?? screen - SIDES) - 2 * SPACE.cardX) / 3) - 6);
  return (
    <View style={styles.row}>
      {MACROS.map((m) => (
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
              {formatGrams(totals[m.key])}
            </Text>
            {/* No room for it in the What's New popup on the narrowest phones. */}
            {ring >= 74 ? (
              <Text style={[styles.ringTarget, { color: c.muted }]}>/ {formatNumber(goal[m.key])} g</Text>
            ) : null}
          </MacroRing>
        </View>
      ))}
    </View>
  );
}

/**
 * The Calendar's numbers for a day, or for a month's average: the macros, then
 * the calories under a line. With a goal, the macros are rings toward it.
 */
export function MacroSummary({
  totals,
  goal,
  whole = false,
}: {
  totals: Totals;
  goal?: Goal | null;
  /** Whole grams, for an average. */
  whole?: boolean;
}) {
  const { c } = useTheme();
  return (
    <>
      <View style={styles.macros}>
        {goal ? (
          <MacroRings totals={totals} goal={goal} />
        ) : (
          <View style={styles.row}>
            {MACROS.map((m) => (
              <View key={m.key} style={styles.col}>
                <Text style={[styles.name, { color: c.macro[m.key] }]}>{m.name}</Text>
                <GramValue
                  value={whole ? formatNumber(totals[m.key]) : formatGrams(totals[m.key])}
                  size={24}
                />
              </View>
            ))}
          </View>
        )}
      </View>
      <View style={[styles.calorieRow, { borderTopColor: c.border }]}>
        <Text style={[styles.calorieLabel, { color: c.muted }]}>Calories</Text>
        <Text style={[styles.kcal, { color: c.text }]}>
          {formatNumber(calories(totals))}
          <Text style={[styles.unit, { color: goal ? c.muted : c.faint }]}>
            {goal ? ` / ${formatNumber(goal.kcal)}` : ' kcal'}
          </Text>
        </Text>
      </View>
    </>
  );
}

/** The rings' width wherever three fit across the card. */
const RING = 92;
/** The room beside the card, both sides together. */
const SIDES = 2 * 16;

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  col: { flex: 1, alignItems: 'center' },
  ringLetter: { fontSize: 12, fontWeight: '700' },
  ringValue: {
    fontSize: 21,
    fontWeight: '600',
    letterSpacing: -0.3,
    fontVariant: ['tabular-nums'],
    fontFamily: NUMBERS,
  },
  ringTarget: { fontSize: 11, fontWeight: '500', fontVariant: ['tabular-nums'], fontFamily: NUMBERS },
  macros: { marginTop: 12 },
  name: { fontSize: 14, fontWeight: '700', letterSpacing: 0, marginBottom: 2 },
  calorieRow: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: LINE,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  calorieLabel: { fontSize: 15, fontWeight: '500' },
  kcal: { fontSize: 20, fontWeight: '600', fontVariant: ['tabular-nums'], fontFamily: NUMBERS },
  unit: { fontSize: 14, fontWeight: '500' },
});
