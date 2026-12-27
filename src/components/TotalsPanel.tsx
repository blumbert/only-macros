import { StyleSheet, Text, View } from 'react-native';

import { calories, type Totals } from '../storage';
import { MacroRings, type Goal } from './MacroSummary';
import { GramValue } from './TargetsNumbers';
import { formatGrams, formatNumber, inset, LINE, MACROS, NUMBERS, RADIUS, SPACE, useTheme } from '../theme';

type Props = {
  totals: Totals;
  dayLabel: string;
  /** The day's targets, shown under each total when Daily Targets is set to. */
  goal?: Goal | null;
  /** The card's width, where it isn't the main screen's. */
  width?: number;
};

export function TotalsPanel({ totals, dayLabel, goal, width }: Props) {
  const { c, isDark } = useTheme();
  const kcal = calories(totals);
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

      <View style={styles.numbers}>
        {goal ? (
          <MacroRings totals={totals} goal={goal} width={width} />
        ) : (
          <View style={styles.row}>
            {MACROS.map((m) => (
              <View key={m.key} style={styles.col}>
                <Text style={[styles.macroLetter, { color: c.macro[m.key] }]}>{m.letter}</Text>
                <View style={styles.macroValue}>
                  <GramValue value={formatGrams(totals[m.key])} size={valueSize} />
                </View>
              </View>
            ))}
          </View>
        )}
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
  numbers: { marginVertical: 16 },
  row: { flexDirection: 'row' },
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
