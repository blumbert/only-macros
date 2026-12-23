import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Switch, Text, View } from 'react-native';

import type { HealthEnergy } from '../targets/model';
import { TARGET_RULES } from '../targets/rules';
import { formatNumber, inset, RADIUS, SPACE, TEXT, useTheme } from '../theme';

/**
 * The switch for using Apple Health's calories burned, with what it's found:
 * on Daily Targets in place of the activity question, on Runner fueling in
 * place of its activity-outside-training question. Either question stays, and is used whenever
 * Health doesn't have a week of data.
 */
export function HealthEnergyCard({
  title,
  hint,
  on,
  busy,
  error,
  energy,
  fallback,
  onChange,
}: {
  title: string;
  hint: string;
  on: boolean;
  busy: boolean;
  error: string | null;
  energy: HealthEnergy | null;
  /** What's used instead while Health hasn't enough days: "your answers". */
  fallback: string;
  onChange: (on: boolean) => void;
}) {
  const { c, isDark } = useTheme();
  const status = !on
    ? null
    : busy
      ? 'Reading Apple Health…'
      : energy
        ? `${formatNumber(energy.kcal)} kcal a day, from the last ${energy.days} days${
            energy.restingFromHealth ? '' : ' (resting energy estimated)'
          }.`
        : `Needs ${TARGET_RULES.health.minDays} days of data. Using ${fallback} for now.`;

  return (
    <View style={[styles.card, inset(c, isDark)]}>
      <View style={styles.head}>
        <Ionicons name="heart" size={14} color={c.macro.c} />
        <Text style={[styles.eyebrow, { color: c.muted }]}>Apple Health</Text>
      </View>
      <View style={styles.row}>
        <View style={styles.text}>
          <Text style={[styles.title, { color: c.text }]}>{title}</Text>
          <Text style={[styles.hint, { color: c.muted }]}>{hint}</Text>
        </View>
        <Switch value={on} onValueChange={onChange} disabled={busy} accessibilityLabel={title} />
      </View>
      {status ? <Text style={[styles.status, { color: c.muted }]}>{status}</Text> : null}
      {error ? <Text style={[styles.status, { color: c.macro.c }]}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: SPACE.cards,
    borderRadius: RADIUS.card,
    paddingHorizontal: SPACE.cardX,
    paddingVertical: SPACE.cardY,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  eyebrow: TEXT.label,
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  text: { flex: 1 },
  title: TEXT.row,
  hint: { ...TEXT.hint, marginTop: 2 },
  status: { ...TEXT.hint, marginTop: 10 },
});
