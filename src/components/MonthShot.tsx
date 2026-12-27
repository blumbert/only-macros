import { StyleSheet, View } from 'react-native';

import { SPACE } from '../theme';
import { DayFace, MonthlyAverage } from './MonthParts';

/** An example week: the date and calories of each day. */
const WEEK = [2254, 2010, 2149, 2351, 1948, 2083, 2189];
const FIRST = 6;
const AVERAGE = { c: 231, p: 148, f: 66 };

/** What's New's picture of the Calendar: a week of it, and the month's average. */
export function MonthShot({ width, gutter }: { width: number; gutter: number }) {
  const max = Math.max(...WEEK);
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden
      style={{ width, paddingHorizontal: gutter }}
    >
      <View style={styles.week}>
        {WEEK.map((kcal, i) => (
          <View key={i} style={styles.cell}>
            <DayFace date={FIRST + i} kcal={kcal} max={max} />
          </View>
        ))}
      </View>
      <MonthlyAverage average={AVERAGE} logged={24} />
    </View>
  );
}

const styles = StyleSheet.create({
  week: { flexDirection: 'row', gap: 5, marginBottom: SPACE.cards },
  cell: { flex: 1, aspectRatio: 0.92 },
});
