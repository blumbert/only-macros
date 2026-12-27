import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  daysInMonth,
  fromDayKey,
  longDate,
  monthLabel,
  toDayKey,
  WEEKDAY_INITIALS,
  type DayKey,
} from '../date';
import type { Pantry } from '../meals';
import { averageTotals, calories, sumDay, type Log, type Totals } from '../storage';
import { lift, LINE, SPACE, useTheme } from '../theme';
import { DayCard } from './DayCard';
import { KeyboardScrollView } from './KeyboardDone';
import type { Goal } from './MacroSummary';
import { DayFace, daysLogged, MonthlyAverage } from './MonthParts';

type Props = {
  visible: boolean;
  onClose: () => void;
  log: Log;
  today: DayKey;
  /** A day's targets, as on the main screen; null where it shows none. */
  goalFor: (day: DayKey) => Goal | null;
  onAdd: (day: DayKey, values: Totals, name?: string) => void;
  onDelete: (day: DayKey, id: string) => void;
  onSetTotals: (day: DayKey, values: Totals) => void;
  /** Saved foods, recipes and meals, to add one to a day. */
  pantry: Pantry;
  onFoodUsed: (id: string) => void;
};

type DayStat = { totals: Totals; kcal: number };

export function CalendarSheet({
  visible,
  onClose,
  log,
  today,
  goalFor,
  onAdd,
  onDelete,
  onSetTotals,
  pantry,
  onFoodUsed,
}: Props) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();

  const [cursor, setCursor] = useState(() => {
    const d = fromDayKey(today);
    return { year: d.getFullYear(), month: d.getMonth() };
  });
  const [selected, setSelected] = useState<DayKey>(today);

  // Every open starts on the current month with today selected.
  const resetToToday = () => {
    const d = fromDayKey(today);
    setCursor({ year: d.getFullYear(), month: d.getMonth() });
    setSelected(today);
  };

  const cells = useMemo(() => {
    const lead = new Date(cursor.year, cursor.month, 1).getDay();
    const count = daysInMonth(cursor.year, cursor.month);
    const arr: (DayKey | null)[] = new Array(lead).fill(null);
    for (let d = 1; d <= count; d++) arr.push(toDayKey(new Date(cursor.year, cursor.month, d)));
    while (arr.length % 7 !== 0) arr.push(null);
    return arr;
  }, [cursor]);

  const month = useMemo(() => {
    const stats = new Map<DayKey, DayStat>();
    let max = 0;
    const finished: Totals[] = [];
    for (const key of cells) {
      if (!key) continue;
      const totals = sumDay(log[key]);
      const kcal = calories(totals);
      if (kcal <= 0) continue;
      stats.set(key, { totals, kcal });
      if (kcal > max) max = kcal;
      // Today is still being logged. The moment breakfast goes in it would
      // count as a whole day at breakfast's numbers and drag the averages
      // down until midnight, so only finished days feed it.
      if (key === today) continue;
      finished.push(totals);
    }
    return { stats, max, logged: stats.size, average: averageTotals(finished) };
  }, [cells, log, today]);

  const atCurrentMonth = useMemo(() => {
    const d = fromDayKey(today);
    return cursor.year === d.getFullYear() && cursor.month === d.getMonth();
  }, [cursor, today]);

  const step = (delta: number) => {
    setCursor((prev) => {
      const d = new Date(prev.year, prev.month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onShow={resetToToday}
      onRequestClose={onClose}
    >
      <View
        style={[
          styles.sheet,
          { backgroundColor: c.bg, paddingTop: Platform.OS === 'android' ? insets.top : 0 },
        ]}
      >
        <View style={[styles.sheetHeader, { borderBottomColor: c.border }]}>
          <Text style={[styles.sheetTitle, { color: c.text }]}>Calendar</Text>
          <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button">
            <Text style={[styles.done, { color: c.text }]}>Done</Text>
          </Pressable>
        </View>

        <View style={styles.flex}>
        <KeyboardScrollView
          contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 24 }]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
        >
          <View style={styles.monthNav}>
            <NavButton
              icon="chevron-back"
              onPress={() => step(-1)}
              color={c.text}
              surface={c.surface}
              border={c.border}
            />
            <Text style={[styles.monthTitle, { color: c.text }]}>
              {monthLabel(cursor.year, cursor.month)}
            </Text>
            <NavButton
              icon="chevron-forward"
              onPress={() => step(1)}
              disabled={atCurrentMonth}
              color={atCurrentMonth ? c.faint : c.text}
              surface={c.surface}
              border={c.border}
            />
          </View>

          <View style={styles.weekdays}>
            {WEEKDAY_INITIALS.map((label, i) => (
              <Text key={i} style={[styles.weekday, { color: c.muted }]}>
                {label}
              </Text>
            ))}
          </View>

          <View style={styles.grid}>
            {cells.map((key, i) => {
              if (!key) return <View key={'pad-' + i} style={styles.cell} />;
              const stat = month.stats.get(key);
              const isToday = key === today;
              const isSelected = key === selected;
              const isFuture = key > today;
              return (
                <Pressable
                  key={key}
                  style={styles.cell}
                  onPress={() => setSelected(key)}
                  accessibilityRole="button"
                  accessibilityLabel={
                    longDate(key) +
                    (stat ? ', ' + Math.round(stat.kcal) + ' calories' : ', nothing logged')
                  }
                >
                  <DayFace
                    date={fromDayKey(key).getDate()}
                    kcal={stat ? stat.kcal : 0}
                    max={month.max}
                    today={isToday}
                    selected={isSelected}
                    future={isFuture}
                  />
                </Pressable>
              );
            })}
          </View>

          <DayCard
            day={selected}
            entries={log[selected] ?? []}
            goal={visible && selected <= today ? goalFor(selected) : null}
            isToday={selected === today}
            editable={selected <= today}
            onAdd={(values, name) => onAdd(selected, values, name)}
            onDelete={(id) => onDelete(selected, id)}
            onSetTotals={(values) => onSetTotals(selected, values)}
            pantry={pantry}
            onFoodUsed={onFoodUsed}
          />

          {month.average ? (
            <View style={styles.average}>
              <MonthlyAverage average={month.average} logged={month.logged} />
            </View>
          ) : (
            // With only today logged there is no finished day to average.
            <Text style={[styles.summary, { color: c.faint }]}>
              {month.logged === 0 ? 'No days logged this month' : daysLogged(month.logged)}
            </Text>
          )}
        </KeyboardScrollView>
        </View>
      </View>
    </Modal>
  );
}

function NavButton({
  icon,
  onPress,
  disabled,
  color,
  surface,
  border,
}: {
  icon: 'chevron-back' | 'chevron-forward';
  onPress: () => void;
  disabled?: boolean;
  color: string;
  surface: string;
  border: string;
}) {
  const { isDark } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityLabel={icon === 'chevron-back' ? 'Previous month' : 'Next month'}
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [
        styles.navButton,
        { backgroundColor: surface, borderColor: border, opacity: pressed ? 0.6 : 1 },
        lift(isDark),
      ]}
    >
      <Ionicons name={icon} size={18} color={color} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1 },
  flex: { flex: 1 },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  sheetTitle: { fontSize: 18, fontWeight: '700' },
  done: { fontSize: 16, fontWeight: '600' },
  scroll: { paddingHorizontal: 16, paddingTop: 8 },
  monthNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
  },
  navButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: LINE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthTitle: { fontSize: 17, fontWeight: '700' },
  // Out by a cell's own padding, so the outer days meet the card's edges.
  weekdays: { flexDirection: 'row', marginHorizontal: -2.5, marginBottom: 4 },
  weekday: {
    width: '14.2857%',
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -2.5 },
  cell: { width: '14.2857%', aspectRatio: 0.92, padding: 2.5 },
  average: { marginTop: SPACE.cards },
  summary: { marginTop: 16, textAlign: 'center', fontSize: 12, fontWeight: '600' },
});
