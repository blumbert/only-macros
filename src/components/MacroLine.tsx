import { StyleSheet, Text, View } from 'react-native';

import { calories, type Totals } from '../storage';
import { formatGrams, formatNumber, MACROS, NUMBERS, useTheme } from '../theme';

/** "47.2C 42P 20.8F · 560 kcal", in the macros' colours. */
export function MacroLine({ totals, small, noKcal }: { totals: Totals; small?: boolean; noKcal?: boolean }) {
  const { c } = useTheme();
  return (
    <View style={styles.lineRow}>
      {MACROS.map((m) => (
        <Text key={m.key} style={[small ? styles.lineSmall : [styles.line, styles.lineMacro], { color: c.macro[m.key] }]}>
          {formatGrams(Math.round(totals[m.key] * 10) / 10)}
          {m.letter}
        </Text>
      ))}
      {noKcal ? null : (
        <Text style={[styles.kcal, !small && styles.kcalEnd, { color: c.muted }]}>
          {formatNumber(calories(totals))} kcal
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  lineRow: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 10 },
  line: { fontSize: 18, fontWeight: '700', fontVariant: ['tabular-nums'], fontFamily: NUMBERS },
  // As wide as most amounts, so a recipe's two totals line up in columns.
  lineMacro: { minWidth: 52 },
  lineSmall: { fontSize: 13, fontWeight: '600', fontVariant: ['tabular-nums'], fontFamily: NUMBERS },
  // The calories stay the quieter part of a total.
  kcal: { fontSize: 13, fontWeight: '600', fontVariant: ['tabular-nums'], fontFamily: NUMBERS },
  kcalEnd: { marginLeft: 'auto' },
});
