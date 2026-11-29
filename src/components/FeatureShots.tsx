import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { dayTargets, type Profile } from '../fueling/model';
import type { DayType } from '../fueling/rules';
import { EXAMPLE_QUERY, EXAMPLE_REPORT } from '../premium/example';
import { formatGrams, formatNumber, MACROS, useTheme } from '../theme';
import { BASIS } from './AiSearchSheet';

/*
 * Small pictures of the app for the Premium feature pages, one per step.
 * Drawn rather than captured, so they stay sharp at any size, follow dark
 * mode and look like the phone they're on. They copy the real screens'
 * layout and copy; when a screen changes, its picture here should too.
 */

/** The frame every picture sits in: a bit of the app's background. */
export function Shot({ children }: { children: ReactNode }) {
  const { c } = useTheme();
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.frame, { backgroundColor: c.bg, borderColor: c.border }]}
    >
      {children}
    </View>
  );
}

function Card({ children }: { children: ReactNode }) {
  const { c } = useTheme();
  return <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>{children}</View>;
}

// ---- Smart Search ----------------------------------------------------------

export function SearchDescribeShot() {
  const { c } = useTheme();
  return (
    <Shot>
      <Card>
        <View style={styles.searchRow}>
          <View style={[styles.input, { backgroundColor: c.surfaceAlt, borderColor: c.border }]}>
            <Text style={[styles.inputText, { color: c.text }]}>{EXAMPLE_QUERY}</Text>
          </View>
          <View style={[styles.go, { backgroundColor: c.accent }]}>
            <Ionicons name="sparkles" size={14} color={c.onAccent} />
          </View>
        </View>
      </Card>
    </Shot>
  );
}

export function SearchFindShot() {
  const { c } = useTheme();
  const r = EXAMPLE_REPORT;
  return (
    <Shot>
      <Card>
        <Text style={[styles.basis, { color: c.text }]}>{BASIS[r.basis]}</Text>
        <Text numberOfLines={2} style={[styles.small, { color: c.muted }]}>
          {r.explanation}
        </Text>
        {r.sources.map((s) => (
          <Text key={s.url} numberOfLines={1} style={[styles.source, { color: c.muted }]}>
            {s.title}
          </Text>
        ))}
      </Card>
    </Shot>
  );
}

export function SearchAddShot() {
  const { c } = useTheme();
  const r = EXAMPLE_REPORT;
  const per = { c: r.per_serving.carbs_g, p: r.per_serving.protein_g, f: r.per_serving.fat_g };
  return (
    <Shot>
      <Card>
        <View style={styles.between}>
          <Text numberOfLines={1} style={[styles.name, { color: c.text }]}>
            {r.food_name}
          </Text>
          <View style={styles.stepper}>
            <View style={[styles.stepButton, { backgroundColor: c.surfaceAlt, borderColor: c.border }]}>
              <Ionicons name="remove" size={11} color={c.text} />
            </View>
            <Text style={[styles.stepValue, { color: c.text }]}>1</Text>
            <View style={[styles.stepButton, { backgroundColor: c.surfaceAlt, borderColor: c.border }]}>
              <Ionicons name="add" size={11} color={c.text} />
            </View>
          </View>
        </View>
        <View style={styles.boxes}>
          {MACROS.map((m) => (
            <View key={m.key} style={[styles.box, { backgroundColor: c.surfaceAlt, borderColor: c.border }]}>
              <Text style={[styles.boxLetter, { color: c.macro[m.key] }]}>{m.letter}</Text>
              <Text style={[styles.boxValue, { color: c.text }]}>{formatGrams(per[m.key])}</Text>
            </View>
          ))}
        </View>
        <View style={[styles.between, styles.gapTop]}>
          <Text style={[styles.small, { color: c.text }]}>Save to my foods</Text>
          <View style={[styles.switch, { backgroundColor: SWITCH_ON }]}>
            <View style={styles.knob} />
          </View>
        </View>
        <View style={[styles.add, { backgroundColor: c.accent }]}>
          <Text style={[styles.addLabel, { color: c.onAccent }]}>Add to today</Text>
        </View>
      </Card>
    </Shot>
  );
}

/** iOS's own switch green, which the real form's Switch shows. */
const SWITCH_ON = '#34C759';

// ---- Runner fueling --------------------------------------------------------

/** One made-up runner: 150 lb, desk job, maintaining. Real numbers from the real model. */
const RUNNER: Profile = {
  sex: 'male',
  age: 30,
  weightKg: 68,
  lifestyle: 'desk',
  goal: 'maintain',
  bone: 'none',
  boneLongLayoff: false,
  cycle: 'notApplicable',
};
const KM_PER_MI = 1.609344;
const targets = (type: DayType, miles: number) => dayTargets(RUNNER, { type, km: miles * KM_PER_MI });

export function RunnerProfileShot() {
  const { c } = useTheme();
  return (
    <Shot>
      <Card>
        <View style={styles.fieldRow}>
          {[
            ['Age', '30', ''],
            ['Weight', '150', 'lb'],
          ].map(([label, value, unit]) => (
            <View key={label} style={styles.field}>
              <Text style={[styles.fieldLabel, { color: c.muted }]}>{label}</Text>
              <View style={[styles.fieldBox, { backgroundColor: c.surfaceAlt, borderColor: c.border }]}>
                <Text style={[styles.fieldValue, { color: c.text }]}>
                  {value}
                  {unit ? <Text style={{ color: c.faint }}> {unit}</Text> : null}
                </Text>
              </View>
            </View>
          ))}
        </View>
        <Text style={[styles.eyebrow, styles.gapTop, { color: c.muted }]}>GOAL</Text>
        <View style={styles.segments}>
          {['Maintain', 'Lose', 'Recomp'].map((g, i) => (
            <View
              key={g}
              style={[
                styles.segment,
                {
                  backgroundColor: i === 0 ? c.accent : c.surfaceAlt,
                  borderColor: i === 0 ? c.accent : c.border,
                },
              ]}
            >
              <Text style={[styles.segmentLabel, { color: i === 0 ? c.onAccent : c.text }]}>{g}</Text>
            </View>
          ))}
        </View>
      </Card>
    </Shot>
  );
}

/** Monday first, like the real week. Wednesday and Saturday are easy days. */
const WEEK: DayType[] = ['rest', 'workout', 'easy', 'workout', 'rest', 'easy', 'long'];
const DAY_INITIALS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export function RunnerTrainingShot() {
  const { c } = useTheme();
  const rows: { type: DayType; label: string; color: string }[] = [
    { type: 'workout', label: 'Workouts', color: c.macro.p },
    { type: 'long', label: 'Long run', color: c.macro.f },
    { type: 'rest', label: 'Rest', color: c.muted },
  ];
  return (
    <Shot>
      <Card>
        <Text style={[styles.weekTitle, { color: c.text }]}>This week</Text>
        <View style={styles.weekRow}>
          <View style={styles.weekLabel} />
          {DAY_INITIALS.map((d, i) => (
            <Text key={i} style={[styles.dayHead, { color: c.muted }]}>
              {d}
            </Text>
          ))}
        </View>
        {rows.map((row) => (
          <View key={row.type} style={styles.weekRow}>
            <Text numberOfLines={1} style={[styles.weekLabel, styles.tiny, { color: c.muted }]}>
              {row.label}
            </Text>
            {WEEK.map((t, i) => {
              const on = t === row.type;
              return (
                <View key={i} style={styles.chipCell}>
                  <View
                    style={[
                      styles.chip,
                      { borderColor: on ? row.color : c.border, backgroundColor: on ? row.color + '2E' : 'transparent' },
                    ]}
                  >
                    {on ? <Ionicons name="checkmark" size={10} color={row.color} /> : null}
                  </View>
                </View>
              );
            })}
          </View>
        ))}
        <View style={[styles.healthRow, { borderTopColor: c.border }]}>
          <Ionicons name="heart" size={11} color={HEALTH_RED} />
          <Text style={[styles.tiny, { color: c.muted }]}>Runs and workouts from Apple Health</Text>
        </View>
      </Card>
    </Shot>
  );
}

/** Apple Health's heart. */
const HEALTH_RED = '#FF2D55';

const COLUMNS = [...MACROS.map((m) => ({ key: m.key, letter: m.letter })), { key: 'kcal' as const, letter: 'CAL' }];

function targetValues(t: ReturnType<typeof dayTargets>) {
  return { c: t.carbsG, p: t.proteinG, f: t.fatG, kcal: t.carbsG * 4 + t.proteinG * 4 + t.fatG * 9 };
}

export function RunnerTargetsShot() {
  const { c } = useTheme();
  const days = [
    { label: 'Rest day', v: targetValues(targets('rest', 0)) },
    { label: 'Long run, 10 mi', v: targetValues(targets('long', 10)) },
  ];
  return (
    <Shot>
      <Card>
        <View style={styles.tableRow}>
          <View style={styles.tableLabel} />
          {COLUMNS.map((m) => (
            <Text
              key={m.key}
              style={[styles.tableHead, m.key === 'kcal' && styles.kcalCol, { color: m.key === 'kcal' ? c.muted : c.macro[m.key] }]}
            >
              {m.letter}
            </Text>
          ))}
        </View>
        {days.map((d) => (
          <View key={d.label} style={[styles.tableRow, styles.tableBody]}>
            <Text numberOfLines={1} style={[styles.tableLabel, styles.tiny, { color: c.muted }]}>
              {d.label}
            </Text>
            {COLUMNS.map((m) => (
              <Text
                key={m.key}
                numberOfLines={1}
                style={[styles.tableValue, m.key === 'kcal' && styles.kcalCol, { color: c.text }]}
              >
                {formatNumber(d.v[m.key])}
              </Text>
            ))}
          </View>
        ))}
      </Card>
    </Shot>
  );
}

/** The real day card's colours for over and under a target. */
const UNDER_COLOR = '#E5484D';

export function RunnerLeftShot() {
  const { c } = useTheme();
  const target = targetValues(targets('easy', 6));
  // Breakfast and lunch in: about two thirds of the way there.
  const eaten = { c: Math.round(target.c * 0.6), p: Math.round(target.p * 0.7), f: Math.round(target.f * 0.75) };
  const got = { ...eaten, kcal: eaten.c * 4 + eaten.p * 4 + eaten.f * 9 };
  return (
    <Shot>
      <Card>
        <Text style={[styles.eyebrow, { color: c.muted }]}>TODAY – EASY DAY</Text>
        <Text style={[styles.tiny, styles.tvt, { color: c.muted }]}>Targets vs today (g)</Text>
        <View style={styles.cols}>
          {COLUMNS.map((m) => (
            <View key={m.key} style={[styles.col, m.key === 'kcal' && styles.kcalCol]}>
              <Text style={[styles.colHead, { color: m.key === 'kcal' ? c.muted : c.macro[m.key] }]}>
                {m.letter}
              </Text>
              <Text numberOfLines={1} style={[styles.bigValue, { color: c.text }]}>
                {formatNumber(target[m.key])}
              </Text>
              <Text numberOfLines={1} style={[styles.tiny, { color: c.muted }]}>
                {formatNumber(got[m.key])}
                <Text style={{ color: UNDER_COLOR, fontWeight: '700' }}>
                  {' '}−{formatNumber(target[m.key] - got[m.key])}
                </Text>
              </Text>
            </View>
          ))}
        </View>
      </Card>
    </Shot>
  );
}

const hairline = StyleSheet.hairlineWidth * 2;

const styles = StyleSheet.create({
  frame: { marginTop: 10, borderRadius: 14, borderWidth: hairline, padding: 8 },
  card: { borderRadius: 12, borderWidth: hairline, padding: 10 },
  small: { fontSize: 11, fontWeight: '500', lineHeight: 15 },
  tiny: { fontSize: 10, fontWeight: '500' },
  eyebrow: { fontSize: 9, fontWeight: '700', letterSpacing: 0.8 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  gapTop: { marginTop: 8 },

  searchRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  input: { flex: 1, borderRadius: 9, borderWidth: hairline, paddingHorizontal: 8, paddingVertical: 7 },
  inputText: { fontSize: 11, fontWeight: '500', lineHeight: 15 },
  go: { width: 30, height: 30, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },

  basis: { fontSize: 11, fontWeight: '700', marginBottom: 2 },
  source: { fontSize: 10, fontWeight: '600', textDecorationLine: 'underline', marginTop: 3 },

  name: { flex: 1, fontSize: 12, fontWeight: '700' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  stepButton: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepValue: { fontSize: 12, fontWeight: '700', minWidth: 10, textAlign: 'center' },
  boxes: { flexDirection: 'row', gap: 6, marginTop: 8 },
  box: { flex: 1, borderRadius: 8, borderWidth: hairline, paddingHorizontal: 7, paddingVertical: 5 },
  boxLetter: { fontSize: 9, fontWeight: '800' },
  boxValue: { fontSize: 13, fontWeight: '700', fontVariant: ['tabular-nums'] },
  switch: { width: 26, height: 16, borderRadius: 8, padding: 2, alignItems: 'flex-end' },
  knob: { width: 12, height: 12, borderRadius: 6, backgroundColor: '#FFFFFF' },
  add: { marginTop: 8, height: 28, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  addLabel: { fontSize: 12, fontWeight: '700' },

  fieldRow: { flexDirection: 'row', gap: 8 },
  field: { flex: 1 },
  fieldLabel: { fontSize: 9, fontWeight: '600', marginBottom: 3 },
  fieldBox: { borderRadius: 8, borderWidth: hairline, paddingHorizontal: 8, paddingVertical: 6 },
  fieldValue: { fontSize: 12, fontWeight: '600' },
  segments: { flexDirection: 'row', gap: 4, marginTop: 4 },
  segment: { flex: 1, borderRadius: 8, borderWidth: hairline, paddingVertical: 6, alignItems: 'center' },
  segmentLabel: { fontSize: 11, fontWeight: '700' },

  weekTitle: { fontSize: 12, fontWeight: '700', textAlign: 'center', marginBottom: 6 },
  weekRow: { flexDirection: 'row', alignItems: 'center', marginTop: 3 },
  weekLabel: { width: 52 },
  dayHead: { flex: 1, textAlign: 'center', fontSize: 9, fontWeight: '700' },
  chipCell: { flex: 1, alignItems: 'center' },
  chip: { width: 18, height: 18, borderRadius: 5, borderWidth: hairline, alignItems: 'center', justifyContent: 'center' },
  healthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 8,
    paddingTop: 7,
    borderTopWidth: StyleSheet.hairlineWidth,
  },

  tableRow: { flexDirection: 'row', alignItems: 'center' },
  tableBody: { marginTop: 6 },
  tableLabel: { width: 78 },
  tableHead: { flex: 1, fontSize: 9, fontWeight: '800', textAlign: 'right' },
  tableValue: { flex: 1, fontSize: 12, fontWeight: '700', textAlign: 'right', fontVariant: ['tabular-nums'] },
  kcalCol: { flex: 1.4 },

  tvt: { marginTop: 4 },
  cols: { flexDirection: 'row', gap: 4, marginTop: 4 },
  col: { flex: 1 },
  colHead: { fontSize: 9, fontWeight: '800' },
  bigValue: { fontSize: 14, fontWeight: '800', fontVariant: ['tabular-nums'], marginVertical: 1 },
});
