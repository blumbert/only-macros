import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { addDays, shortDate, type DayKey } from '../date';
import type { Units } from '../fueling/profile';
import { RULES, type DayType } from '../fueling/rules';
import {
  EMPTY_WEEK,
  KM_PER_MI,
  setDayType,
  weekFor,
  weekKey,
  type Week,
  type Weeks,
  type WeekXt,
} from '../fueling/training';
import { inset, LINE, NUMBERS, RADIUS, SIZE, SPACE, TEXT, useTheme } from '../theme';
import { Dropdown, range as optionRange } from './Dropdown';
import { DoneTextInput } from './DoneTextInput';

type Props = {
  weeks: Weeks;
  today: DayKey;
  units: Units;
  onChange: (key: DayKey, week: Week) => void;
  /**
   * What a day actually came to: its distance (hand-set or Apple Health) and
   * its cross-training. A week that's over shows these instead of the plan.
   */
  loggedFor?: (day: DayKey) => { km: number; xtMin: number; xtEffort: number | null };
  /** Set or clear a day's own distance (null goes back to Health or the plan). */
  onSetDayKm?: (day: DayKey, km: number | null) => void;
  /** Set or clear a day's own cross-training. */
  onSetDayXt?: (day: DayKey, xt: { min: number; effort: number } | null) => void;
};

// Training weeks run Monday to Sunday (the calendar still starts on Sunday).
const WEEKDAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const WEEKDAY_INITIALS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

/** The row names' width, and the widest a day's column gets. */
const LABEL = 68;
const COLUMN = 34;
/** What the page and the card take off the screen's width. */
const SIDES = 2 * (16 + SPACE.cardX);

export function TrainingWeekEditor({
  weeks,
  today,
  units,
  onChange,
  loggedFor,
  onSetDayKm,
  onSetDayXt,
}: Props) {
  const { c, isDark } = useTheme();
  // Seven columns with at least 2 between them, narrower on a small phone.
  const { width: screen } = useWindowDimensions();
  const column = Math.min(COLUMN, Math.floor((screen - SIDES - LABEL - 6 * 2) / 7));
  const thisWeek = weekKey(today);
  const [viewKey, setViewKey] = useState(thisWeek);

  const found = weekFor(weeks, viewKey);
  const entered = weeks[viewKey];
  // A week with no entry shows the one it's carrying forward; the first edit
  // turns that copy into this week's own entry.
  const week: Week = entered ?? found?.week ?? EMPTY_WEEK;

  const perKm = units === 'imperial' ? 1 / KM_PER_MI : 1;
  const unit = units === 'imperial' ? 'mi' : 'km';
  const show = (km: number) => (km > 0 ? String(Math.round(km * perKm * 10) / 10) : '');

  // The text fields hold what's being typed, so "12." survives until the next
  // digit. They only reload from the stored week when the week or the units
  // change — not when the first keystroke turns a carried week into its own.
  const [mileage, setMileage] = useState(show(week.km));
  const [longRun, setLongRun] = useState(show(week.longRunKm));
  const { minEffort, maxEffort, defaultEffort } = RULES.crossTraining;
  const xt: WeekXt = week.xt ?? {
    min: Array(7).fill(0),
    effort: Array(7).fill(defaultEffort),
  };
  const showWhole = (n: number) => (n > 0 ? String(n) : '');
  useEffect(() => {
    // A past week starts from the miles actually run.
    setMileage(logged ? show(logged.reduce((sum, d) => sum + d.km, 0)) : show(week.km));
    setLongRun(show(week.longRunKm));
  }, [viewKey, units]);

  const commit = (next: Week) => onChange(viewKey, next);
  const toKm = (text: string) => {
    const n = parseFloat(text);
    return Number.isFinite(n) && n > 0 ? n / perKm : 0;
  };

  const hasLong = week.days.includes('long');
  const xtColor = c.macro.c;
  const setXtMin = (i: number, text: string) => {
    const n = parseInt(text, 10);
    const min = xt.min.map((m, j) => (j === i ? (Number.isFinite(n) && n > 0 ? n : 0) : m));
    commit({ ...week, xt: { ...xt, min } });
  };
  const setXtEffort = (i: number, value: number) =>
    commit({ ...week, xt: { ...xt, effort: xt.effort.map((e, j) => (j === i ? value : e)) } });
  const efforts = optionRange(minEffort, maxEffort);

  // A week that's over starts from what was done, not what was planned: a day
  // with no running is a rest day, the total is what was run, and
  // cross-training is what was logged. Workouts and long runs are only what
  // was marked, never guessed. Changing a day changes that day's own record.
  const logged =
    viewKey < thisWeek && loggedFor && onSetDayKm && onSetDayXt
      ? WEEKDAY_INITIALS.map((_, i) => loggedFor(addDays(viewKey, i)))
      : null;
  const shownDays: DayType[] = logged
    ? logged.map((d, i) => (d.km <= 0 ? 'rest' : week.days[i] === 'rest' ? 'easy' : week.days[i]))
    : week.days;
  const dayOf = (i: number) => addDays(viewKey, i);
  const toggleDay = (i: number, type: Exclude<DayType, 'easy'>) => {
    if (!logged) {
      commit({ ...week, days: setDayType(week.days, i, type) });
      return;
    }
    if (type === 'rest') {
      if (shownDays[i] === 'rest') {
        // Ran after all: drop the "didn't run" and let Health or the plan say how far.
        onSetDayKm!(dayOf(i), null);
        if (week.days[i] === 'rest') commit({ ...week, days: setDayType(week.days, i, 'rest') });
      } else onSetDayKm!(dayOf(i), 0);
      return;
    }
    // Marking a run on a day that shows as rest means it was run.
    if (shownDays[i] === 'rest') onSetDayKm!(dayOf(i), null);
    commit({ ...week, days: setDayType(week.days, i, type) });
  };
  const setLoggedXtMin = (i: number, text: string) => {
    const n = parseInt(text, 10);
    const min = Number.isFinite(n) && n > 0 ? n : 0;
    onSetDayXt!(dayOf(i), min > 0 ? { min, effort: logged![i].xtEffort ?? defaultEffort } : { min: 0, effort: defaultEffort });
  };
  const shownXt: WeekXt = logged
    ? {
        min: logged.map((d) => Math.round(d.xtMin)),
        effort: logged.map((d) => d.xtEffort ?? defaultEffort),
      }
    : xt;

  const rows: { type: Exclude<DayType, 'easy'>; label: string; color: string }[] = [
    { type: 'workout', label: 'Workouts', color: c.macro.p },
    { type: 'long', label: 'Long Run', color: c.macro.f },
    { type: 'rest', label: 'Rest', color: c.muted },
  ];

  return (
    <View style={[styles.card, inset(c, isDark)]}>
      <View style={styles.nav}>
        <Pressable
          onPress={() => setViewKey((k) => addDays(k, -7))}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Previous week"
        >
          <Ionicons name="chevron-back" size={20} color={c.text} />
        </Pressable>
        <Text style={[styles.title, { color: c.text }]}>
          {viewKey === thisWeek ? 'This Week' : `Week of ${shortDate(viewKey)}`}
        </Text>
        <Pressable
          onPress={() => setViewKey((k) => addDays(k, 7))}
          disabled={viewKey >= thisWeek}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Next week"
        >
          <Ionicons name="chevron-forward" size={20} color={viewKey >= thisWeek ? c.faint : c.text} />
        </Pressable>
      </View>

      <View style={styles.fields}>
        <Field
          label={`Total ${units === 'imperial' ? 'Miles' : 'km'}`}
          title={`Total ${units === 'imperial' ? 'Miles' : 'km'}`}
          unit={unit}
          value={mileage}
          onChange={(v) => {
            setMileage(v);
            commit({ ...week, km: toKm(v) });
          }}
        />
        {hasLong ? (
          <Field
            label={`Long Run ${unit}`}
            title="Long Run"
            unit={unit}
            value={longRun}
            onChange={(v) => {
              setLongRun(v);
              commit({ ...week, longRunKm: toKm(v) });
            }}
          />
        ) : (
          // Holds the long run's half, so the total keeps its size.
          <View style={styles.flex} />
        )}
      </View>

      {/* The days across the top, so every row below reads as a column. */}
      <View style={[styles.chipRow, styles.headerRow]}>
        <View style={styles.rowLabel} />
        <View style={styles.chips}>
          {WEEKDAY_INITIALS.map((initial, i) => (
            <Text key={i} style={[styles.dayHead, { width: column, color: c.muted }]} maxFontSizeMultiplier={1.2}>
              {initial}
            </Text>
          ))}
        </View>
      </View>

      {rows.map((row) => (
        <View key={row.type} style={styles.chipRow}>
          <Text style={[styles.rowLabel, { color: c.muted }]} numberOfLines={1} maxFontSizeMultiplier={1.15}>
            {row.label}
          </Text>
          <View style={styles.chips}>
            {WEEKDAY_INITIALS.map((_, i) => {
              const on = shownDays[i] === row.type;
              return (
                <Pressable
                  key={i}
                  onPress={() => toggleDay(i, row.type)}
                  hitSlop={{ top: 5, bottom: 5, left: 1, right: 1 }}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                  accessibilityLabel={`${row.label}: ${WEEKDAY_NAMES[i]}`}
                  style={({ pressed }) => [
                    styles.chip,
                    {
                      width: column,
                      height: column,
                      borderColor: on ? row.color : c.border,
                      backgroundColor: on ? row.color + '2E' : 'transparent',
                      opacity: pressed ? 0.6 : 1,
                    },
                  ]}
                >
                  {on ? <Ionicons name="checkmark" size={18} color={row.color} /> : null}
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}

      {/* Cross-training, under the running: any day can have it, each with
          its own minutes and effort. Typing minutes plans that day. */}
      <View style={[styles.divider, { backgroundColor: c.border }]} />
      <Text style={[styles.sectionHead, { color: c.muted }]}>Cross-Training</Text>
      <View style={styles.chipRow}>
        <Text style={[styles.rowLabel, { color: c.muted }]} numberOfLines={1} maxFontSizeMultiplier={1.15}>
          Minutes
        </Text>
        <View style={styles.chips}>
          {WEEKDAY_INITIALS.map((_, i) => {
            const on = shownXt.min[i] > 0;
            return (
              <DoneTextInput
                key={i}
                maxFontSizeMultiplier={1.2}
                value={showWhole(shownXt.min[i])}
                onChangeText={(v) =>
                  logged
                    ? setLoggedXtMin(i, v.replace(/[^0-9]/g, ''))
                    : setXtMin(i, v.replace(/[^0-9]/g, ''))
                }
                keyboardType="number-pad"
                inputMode="numeric"
                maxLength={3}
                selectTextOnFocus
                accessibilityLabel={`Cross-training minutes, ${WEEKDAY_NAMES[i]}`}
                style={[
                  styles.box,
                  {
                    width: column,
                    borderWidth: on ? 1.5 : LINE,
                    color: on ? xtColor : c.text,
                    borderColor: on ? xtColor : c.border,
                    backgroundColor: on ? xtColor + '2E' : c.surface,
                  },
                ]}
              />
            );
          })}
        </View>
      </View>
      {/* Above the hint and the cards below, so an open list floats over them. */}
      <View style={[styles.chipRow, styles.raised]}>
        <Text style={[styles.rowLabel, { color: c.muted }]} numberOfLines={1} maxFontSizeMultiplier={1.15}>
          Effort
        </Text>
        <View style={styles.chips}>
          {WEEKDAY_INITIALS.map((_, i) =>
            shownXt.min[i] > 0 ? (
              <Dropdown
                key={`${viewKey}-${i}`}
                compact
                width={column}
                label={`Cross-training effort, ${WEEKDAY_NAMES[i]}`}
                value={shownXt.effort[i]}
                display={logged && logged[i].xtEffort === null ? '–' : undefined}
                options={efforts}
                onChange={(n) =>
                  logged
                    ? onSetDayXt!(dayOf(i), { min: shownXt.min[i], effort: n })
                    : setXtEffort(i, n)
                }
              />
            ) : (
              <View key={i} style={[styles.chipGap, { width: column }]} />
            ),
          )}
        </View>
      </View>
    </View>
  );
}

/**
 * The plan in plain words: what marking a day does to the targets, and where
 * each day's distance in Daily Targets comes from. Kept simple enough for a
 * sixth grader. Shown from the info button beside the Weekly Plan heading.
 */
export function HowItWorks({ units }: { units: Units }) {
  const { c } = useTheme();
  const dist = units === 'imperial' ? 'Miles' : 'Kilometers';
  const head = [styles.howHead, { color: c.text }];
  const body = [styles.howText, { color: c.muted }];
  return (
    <View style={styles.how}>
      <Text style={head}>Your Days</Text>
      <Text style={body}>Harder days get more carbs. Unmarked days are easy.</Text>

      <Text style={head}>Your {dist}</Text>
      <Text style={body}>The rest is split across your other run days.</Text>

      <Text style={head}>New Weeks</Text>
      <Text style={body}>A new week copies your last one. Change anything to make it its own.</Text>
    </View>
  );
}

function Field({
  label,
  title,
  unit,
  value,
  onChange,
  whole = false,
  maxLength = 5,
}: {
  /** For screen readers. */
  label: string;
  /** The words over the field. */
  title: string;
  /** Shown at the end of the field, e.g. "mi". */
  unit: string;
  value: string;
  onChange: (v: string) => void;
  /** Whole numbers only (minutes, effort). */
  whole?: boolean;
  maxLength?: number;
}) {
  const { c } = useTheme();
  return (
    <View style={styles.flex}>
      <Text style={[styles.fieldLabel, { color: c.muted }]} numberOfLines={1}>
        {title}
      </Text>
      <View>
        <DoneTextInput
          value={value}
          onChangeText={(v) => onChange(v.replace(whole ? /[^0-9]/g : /[^0-9.]/g, ''))}
          keyboardType={whole ? 'number-pad' : 'decimal-pad'}
          inputMode={whole ? 'numeric' : 'decimal'}
          placeholder="0"
          placeholderTextColor={c.faint}
          maxLength={maxLength}
          accessibilityLabel={label}
          style={[
            styles.fieldInput,
            { color: c.text, backgroundColor: c.surface, borderColor: c.border },
          ]}
        />
        {/* Laid over the field, so a tap on it still lands in the field. */}
        <View style={styles.fieldUnit} pointerEvents="none">
          <Text style={[TEXT.hint, { color: c.faint }]} maxFontSizeMultiplier={1.2}>
            {unit}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    // Above the cards that follow, so an open effort list floats over them.
    zIndex: 10,
    marginTop: SPACE.cards,
    borderRadius: RADIUS.card,
    paddingHorizontal: SPACE.cardX,
    paddingVertical: SPACE.cardY,
  },
  // Pulled out by the arrows' own blank edge, so they line up with the card's sides.
  nav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginHorizontal: -6 },
  title: TEXT.row,
  fields: { flexDirection: 'row', gap: 12, marginTop: 14 },
  flex: { flex: 1 },
  fieldLabel: { ...TEXT.label, marginBottom: 6 },
  fieldInput: {
    height: SIZE.field,
    borderRadius: RADIUS.field,
    borderWidth: LINE,
    paddingLeft: 12,
    paddingRight: 38,
    fontSize: 16,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    fontFamily: NUMBERS,
  },
  fieldUnit: { position: 'absolute', top: 0, bottom: 0, right: 12, justifyContent: 'center' },
  chipRow: { flexDirection: 'row', alignItems: 'center', marginTop: 10 },
  rowLabel: { ...TEXT.hint, width: LABEL },
  chips: { flex: 1, flexDirection: 'row', justifyContent: 'space-between' },
  chip: {
    borderRadius: COLUMN / 2,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Minutes and effort: rounded rectangles, set apart from the tap-to-check circles.
  box: {
    height: 26,
    borderRadius: 8,
    padding: 0,
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    fontFamily: NUMBERS,
  },
  chipGap: { height: 26 },
  raised: { zIndex: 10 },
  headerRow: { marginTop: 18 },
  dayHead: { textAlign: 'center', fontSize: 12, fontWeight: '600' },
  sectionHead: TEXT.label,
  divider: { height: LINE, marginVertical: 14 },
  how: { marginTop: 4 },
  howHead: { ...TEXT.label, marginTop: 10 },
  howText: { ...TEXT.hint, marginTop: 4 },
});
