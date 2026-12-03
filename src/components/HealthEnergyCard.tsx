import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Switch, Text, View } from 'react-native';

import type { HealthEnergy } from '../targets/model';
import { TARGET_RULES } from '../targets/rules';
import { formatNumber, useTheme } from '../theme';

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
  const { c } = useTheme();
  const status = !on
    ? null
    : busy
      ? 'Reading Apple Health…'
      : energy
        ? `${formatNumber(energy.kcal)} kcal a day, from the last ${energy.days} days${
            energy.restingFromHealth ? '' : ' (resting energy estimated)'
          }.`
        : `Not enough data from the last week yet (it needs ${TARGET_RULES.health.minDays} days), so ${fallback} are used.`;

  return (
    <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
      <View style={styles.head}>
        <Ionicons name="heart" size={14} color={c.macro.c} />
        <Text style={[styles.eyebrow, { color: c.muted }]}>APPLE HEALTH</Text>
      </View>
      <View style={styles.row}>
        <View style={styles.text}>
          <Text style={[styles.title, { color: c.text }]}>{title}</Text>
          <Text style={[styles.hint, { color: c.faint }]}>{hint}</Text>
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
    marginTop: 14,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth * 2,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 },
  eyebrow: { fontSize: 10, fontWeight: '700', letterSpacing: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  text: { flex: 1 },
  title: { fontSize: 15, fontWeight: '600' },
  hint: { fontSize: 12, fontWeight: '500', lineHeight: 16, marginTop: 3 },
  status: { fontSize: 12, fontWeight: '600', lineHeight: 17, marginTop: 10 },
});
