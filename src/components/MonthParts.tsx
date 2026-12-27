import { StyleSheet, Text, View } from 'react-native';

import type { Totals } from '../storage';
import { formatNumber, inset, LINE, NUMBERS, RADIUS, SPACE, TEXT, useTheme } from '../theme';
import { MacroSummary } from './MacroSummary';

/** "24 days logged" */
export const daysLogged = (n: number) => n + (n === 1 ? ' day logged' : ' days logged');

/**
 * One day of the Calendar's grid: its date and calories, tinted by how they
 * compare with the month's highest day.
 */
export function DayFace({
  date,
  kcal,
  max,
  today = false,
  selected = false,
  future = false,
}: {
  date: number;
  /** 0 with nothing logged. */
  kcal: number;
  max: number;
  today?: boolean;
  selected?: boolean;
  future?: boolean;
}) {
  const { c, isDark } = useTheme();
  // Heat tint: the bigger a day's calorie total, the more the cell stands out.
  const tint = () => {
    if (!kcal || !max) return 'transparent';
    const intensity = 0.25 + 0.75 * (kcal / max);
    const alpha = isDark ? 0.05 + 0.13 * intensity : 0.03 + 0.1 * intensity;
    return isDark
      ? 'rgba(243, 245, 249, ' + alpha.toFixed(3) + ')'
      : 'rgba(13, 17, 23, ' + alpha.toFixed(3) + ')';
  };
  return (
    <View
      style={[
        styles.face,
        { backgroundColor: tint() },
        // One ring, two strengths: quiet for today, strong for the open day.
        today && { borderWidth: 2, borderColor: c.faint },
        selected && { borderWidth: 2, borderColor: c.text },
      ]}
    >
      <Text style={[styles.date, { color: future ? c.faint : kcal ? c.text : c.muted }]}>{date}</Text>
      <Text style={[styles.kcal, { color: kcal ? c.muted : 'transparent' }]}>
        {kcal ? formatNumber(kcal) : '0'}
      </Text>
    </View>
  );
}

/** The month's average day: carbs, protein and fat, then calories. */
export function MonthlyAverage({ average, logged }: { average: Totals; logged: number }) {
  const { c, isDark } = useTheme();
  return (
    <View style={[styles.card, inset(c, isDark)]}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: c.text }]}>Monthly Average</Text>
        <Text style={[styles.days, { color: c.muted }]}>{daysLogged(logged)}</Text>
      </View>
      <MacroSummary totals={average} whole />
    </View>
  );
}

const styles = StyleSheet.create({
  face: {
    flex: 1,
    borderRadius: RADIUS.field,
    alignItems: 'center',
    justifyContent: 'center',
  },
  date: { fontSize: 14, fontWeight: '600', fontVariant: ['tabular-nums'], fontFamily: NUMBERS },
  kcal: { fontSize: 10, fontWeight: '600', marginTop: 1, fontVariant: ['tabular-nums'], fontFamily: NUMBERS },
  card: {
    borderRadius: RADIUS.card,
    borderWidth: LINE,
    paddingHorizontal: SPACE.cardX,
    paddingVertical: SPACE.cardY,
  },
  header: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  title: TEXT.row,
  days: { fontSize: 13, fontWeight: '500' },
});
