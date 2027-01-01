import { Ionicons } from '@expo/vector-icons';
import { createContext, useContext, type ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { dayTargets, type Profile } from '../fueling/model';
import type { DayType } from '../fueling/rules';
import { amountText, byName, liveItem, makesText, mealTotals, perServing } from '../meals';
import { EXAMPLE_QUERY, EXAMPLE_REPORT } from '../premium/example';
import {
  EXAMPLE_FOODS,
  EXAMPLE_LOOKUP,
  EXAMPLE_MEAL,
  EXAMPLE_MEAL_PICKABLE,
  EXAMPLE_RECIPE,
  EXAMPLE_RECIPE_PICKABLE,
} from '../premium/mealsExample';
import { calories } from '../storage';
import { asDayGoal, autoTargets, type BodyProfile } from '../targets/model';
import { formatGrams, formatNumber, inset, LINE, MACROS, NUMBERS, RADIUS, SPACE, useTheme } from '../theme';
import { basisLine } from '../premium/basis';
import { weeklyText } from './TargetsProfileForm';

/*
 * Small pictures of the app for the Premium feature pages, one per step.
 * Drawn rather than captured, so they stay sharp at any size, follow dark
 * mode and look like the phone they're on. They copy the real screens'
 * layout and copy; when a screen changes, its picture here should too.
 */

/**
 * The one flat card every picture is. The thin edge shows it on the feature
 * pages, where it sits on a card of the same colour.
 */
export function Shot({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { c, isDark } = useTheme();
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.frame, inset(c, isDark), styles.edge, { borderColor: c.border }, style]}
    >
      {children}
    </View>
  );
}

/** How a picture's cards are sized where they're shown; the What's New popup fills it in. */
export const CardLook = createContext<StyleProp<ViewStyle>>(null);

/** A section of a picture. The Shot around it is the card, so it draws no box of its own. */
function Card({ children }: { children: ReactNode }) {
  const look = useContext(CardLook);
  return <View style={look}>{children}</View>;
}

/** Buttons are flat now: nothing extra for the pictures. */
function raised(_isDark: boolean): ViewStyle {
  return {};
}

// ---- Smart Search ----------------------------------------------------------

export function SearchDescribeShot() {
  const { c } = useTheme();
  return (
    <Shot>
      <Card>
        <View style={styles.searchRow}>
          <View style={[styles.input, { backgroundColor: c.surface, borderColor: c.border }]}>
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
        <Text style={[styles.basis, { color: c.text }]}>{basisLine(r)}</Text>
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
  const { c, isDark } = useTheme();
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
            <View style={[styles.stepButton, raised(isDark), { backgroundColor: c.surface, borderColor: c.border }]}>
              <Ionicons name="remove" size={11} color={c.text} />
            </View>
            <Text style={[styles.stepValue, { color: c.text }]}>1</Text>
            <View style={[styles.stepButton, raised(isDark), { backgroundColor: c.surface, borderColor: c.border }]}>
              <Ionicons name="add" size={11} color={c.text} />
            </View>
          </View>
        </View>
        <View style={styles.boxes}>
          {MACROS.map((m) => (
            <View key={m.key} style={[styles.box, { backgroundColor: c.surface, borderColor: c.border }]}>
              <Text style={[styles.boxLetter, { color: c.macro[m.key] }]}>{m.name}</Text>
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
  const { c, isDark } = useTheme();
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
              <View style={[styles.fieldBox, { backgroundColor: c.surface, borderColor: c.border }]}>
                <Text style={[styles.fieldValue, { color: c.text }]}>
                  {value}
                  {unit ? <Text style={{ color: c.faint }}> {unit}</Text> : null}
                </Text>
              </View>
            </View>
          ))}
        </View>
        <Text style={[styles.eyebrow, styles.gapTop, { color: c.muted }]}>Goal</Text>
        <View style={styles.segments}>
          {['Maintain', 'Lose', 'Recomp', 'Gain'].map((g, i) => (
            <View
              key={g}
              style={[
                styles.segment,
                i !== 0 && raised(isDark),
                {
                  backgroundColor: i === 0 ? c.accent : c.surface,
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

const COLUMNS = [...MACROS.map((m) => ({ key: m.key, letter: m.letter })), { key: 'kcal' as const, letter: 'Cal' }];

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

/** The real targets card's colour for under a target. */
const UNDER_COLOR = '#E5484D';

type Goal = { c: number; p: number; f: number; kcal: number };

/**
 * The targets card as Runner fueling and Daily Targets both draw it: macros,
 * what's been logged under each, then calories under a line.
 */
function MiniTargets({ heading, target, got }: { heading: string; target: Goal; got: Goal }) {
  const { c } = useTheme();
  const vs = (key: keyof Goal) => (
    <Text numberOfLines={1} style={[styles.tiny, { color: c.muted }]}>
      {formatNumber(got[key])}
      <Text style={{ color: UNDER_COLOR, fontWeight: '700' }}> −{formatNumber(target[key] - got[key])}</Text>
    </Text>
  );
  return (
    <Card>
      <Text style={[styles.miniTitle, { color: c.text }]}>{heading}</Text>
      <View style={styles.cols}>
        {MACROS.map((m) => (
          <View key={m.key} style={styles.col}>
            <Text style={[styles.colHead, { color: c.macro[m.key] }]}>{m.name}</Text>
            <Text numberOfLines={1} style={[styles.bigValue, { color: c.text }]}>
              {formatNumber(target[m.key])}
              <Text style={[styles.tiny, { color: c.faint }]}>g</Text>
            </Text>
            {vs(m.key)}
          </View>
        ))}
      </View>
      <View style={[styles.miniLine, { backgroundColor: c.border }]} />
      <View style={styles.miniKcal}>
        <Text numberOfLines={1} style={[styles.bigValue, { color: c.text }]}>
          {formatNumber(target.kcal)}
          <Text style={[styles.tiny, { color: c.faint }]}> kcal</Text>
        </Text>
        {vs('kcal')}
      </View>
    </Card>
  );
}

/** Breakfast and lunch in: about two thirds of the way there. */
function partWay(target: Goal): Goal {
  const eaten = { c: Math.round(target.c * 0.6), p: Math.round(target.p * 0.7), f: Math.round(target.f * 0.75) };
  return { ...eaten, kcal: eaten.c * 4 + eaten.p * 4 + eaten.f * 9 };
}

export function RunnerLeftShot() {
  const target = targetValues(targets('easy', 6));
  return (
    <Shot>
      <MiniTargets heading="Today’s Targets" target={target} got={partWay(target)} />
    </Shot>
  );
}

// ---- Daily Targets ---------------------------------------------------------

/** The plan's worked example: 170 lb, 5′10″, 35, lightly active, losing steadily. */
const PERSON: BodyProfile = {
  sex: 'male',
  age: 35,
  heightCm: 178,
  weightKg: 77,
  activity: 'light',
  goal: 'loseSteady',
  pregnant: false,
};
const personGoal = (): Goal => {
  const t = autoTargets(PERSON);
  return asDayGoal({ c: t.carbsG, p: t.proteinG, f: t.fatG });
};

export function TargetsGoalShot() {
  const { c, isDark } = useTheme();
  const options = [
    ['Lose, steady', weeklyText('loseSteady', PERSON.weightKg, 'imperial')],
    ['Maintain', weeklyText('maintain', PERSON.weightKg, 'imperial')],
    ['Gain, lean', weeklyText('gainLean', PERSON.weightKg, 'imperial')],
  ];
  return (
    <Shot>
      <Card>
        <Text style={[styles.eyebrow, { color: c.muted }]}>Goal</Text>
        {options.map(([label, detail], i) => (
          <View
            key={label}
            style={[
              styles.option,
              i !== 0 && raised(isDark),
              { backgroundColor: i === 0 ? c.accent : c.surface, borderColor: i === 0 ? c.accent : c.border },
            ]}
          >
            <Text style={[styles.optionLabel, { color: i === 0 ? c.onAccent : c.text }]}>{label}</Text>
            <Text style={[styles.tiny, { color: i === 0 ? c.onAccent : c.muted }]}>{detail}</Text>
          </View>
        ))}
      </Card>
    </Shot>
  );
}

export function TargetsManualShot() {
  const { c } = useTheme();
  // More carbs on the days with a hard session, the way a coach might set it.
  const days: [string, number, number, number][] = [
    ['Mon', 250, 150, 65],
    ['Tue', 200, 150, 65],
    ['Wed', 250, 150, 65],
  ];
  return (
    <Shot>
      <Card>
        <View style={styles.weekRow}>
          <View style={styles.manualDay} />
          {MACROS.map((m) => (
            <Text key={m.key} style={[styles.dayHead, { color: c.macro[m.key] }]}>
              {m.letter}
            </Text>
          ))}
        </View>
        {days.map(([day, ...grams]) => (
          <View key={day} style={styles.weekRow}>
            <Text style={[styles.manualDay, styles.tiny, styles.bold, { color: c.text }]}>{day}</Text>
            {grams.map((g, i) => (
              <View key={i} style={[styles.manualBox, { backgroundColor: c.surface, borderColor: c.border }]}>
                <Text style={[styles.fieldValue, { color: c.text }]}>{g}</Text>
              </View>
            ))}
          </View>
        ))}
      </Card>
    </Shot>
  );
}

/** The totals with the day's targets. `goal` adds the goal picked above them. */
export function TargetsLeftShot({ style, goal = false }: { style?: StyleProp<ViewStyle>; goal?: boolean }) {
  const { c, isDark } = useTheme();
  const target = personGoal();
  const got = partWay(target);
  return (
    <Shot style={style}>
      {goal ? (
        <View style={[styles.segments, styles.noTop, styles.goalRow]}>
          {['Lose, steady', 'Maintain', 'Gain, lean'].map((g, i) => (
            <View
              key={g}
              style={[
                styles.segment,
                i !== 0 && raised(isDark),
                { backgroundColor: i === 0 ? c.accent : c.surface, borderColor: i === 0 ? c.accent : c.border },
              ]}
            >
              <Text style={[styles.segmentLabel, { color: i === 0 ? c.onAccent : c.text }]}>{g}</Text>
            </View>
          ))}
        </View>
      ) : null}
      <Card>
        <View style={styles.between}>
          <Text style={[styles.eyebrow, { color: c.muted }]}>Daily Totals</Text>
          <Text style={[styles.tiny, { color: c.faint }]}>Today</Text>
        </View>
        <View style={styles.cols}>
          {MACROS.map((m) => (
            <View key={m.key} style={styles.col}>
              <Text style={[styles.colHead, { color: c.macro[m.key] }]}>{m.name}</Text>
              <Text numberOfLines={1} style={[styles.bigValue, { color: c.text }]}>
                {formatNumber(got[m.key])}
                <Text style={[styles.tiny, { color: c.faint }]}>g</Text>
              </Text>
              <Text numberOfLines={1} style={[styles.tiny, { color: c.muted }]}>
                / {formatNumber(target[m.key])}g
              </Text>
            </View>
          ))}
        </View>
        {/* Each macro's share of the calories so far, like the real panel's bar. */}
        <View style={[styles.splitBar, { backgroundColor: c.track }]}>
          {MACROS.map((m) => (
            <View
              key={m.key}
              style={{ flex: (got[m.key] * m.kcalPerGram) / got.kcal, backgroundColor: c.macro[m.key] }}
            />
          ))}
        </View>
        <View style={[styles.between, styles.gapTop]}>
          <Text style={[styles.eyebrow, { color: c.muted }]}>Daily Calories</Text>
          <Text style={[styles.bigValue, { color: c.text }]}>
            {formatNumber(got.kcal)}
            <Text style={[styles.tiny, { color: c.faint }]}> / {formatNumber(target.kcal)}</Text>
          </Text>
        </View>
      </Card>
    </Shot>
  );
}

// ---- What's new ------------------------------------------------------------

/** Daily Targets' Apple Health card, switched on, with a week of calories and a weight. */
export function HealthShot({ style }: { style?: StyleProp<ViewStyle> }) {
  const { c, isDark } = useTheme();
  return (
    <Shot style={style}>
      <Card>
        <View style={styles.healthHead}>
          <Ionicons name="heart" size={10} color={c.macro.c} />
          <Text style={[styles.eyebrow, { color: c.muted }]}>Apple Health</Text>
        </View>
        <View style={[styles.between, styles.gapTop]}>
          <Text style={[styles.optionLabel, styles.flex, { color: c.text }]}>
            Use calories burned from Apple Health
          </Text>
          <View style={[styles.switch, { backgroundColor: SWITCH_ON }]}>
            <View style={styles.knob} />
          </View>
        </View>
        <Text style={[styles.tiny, styles.gapTop, { color: c.muted }]}>
          2,640 kcal a day, from the last 7 days.
        </Text>
      </Card>
      <View style={[styles.card, styles.gapTop, styles.between, inset(c, isDark)]}>
        <Text style={[styles.eyebrow, { color: c.muted }]}>Weight</Text>
        <Text style={[styles.fieldValue, { color: c.text }]}>
          170 lb<Text style={[styles.tiny, { color: c.faint }]}>  from Apple Health</Text>
        </Text>
      </View>
    </Shot>
  );
}

/**
 * Settings: light or dark (whichever the phone's showing now), the one
 * profile, and Runner fueling's switch. `about` leaves the profile out for
 * someone who has neither Daily Targets nor Runner fueling.
 */
export function SettingsShot({ about, style }: { about: boolean; style?: StyleProp<ViewStyle> }) {
  const { c, isDark } = useTheme();
  const picked = isDark ? 'Dark' : 'Light';
  return (
    <Shot style={style}>
      <Text style={[styles.eyebrow, styles.shotSection, { color: c.muted }]}>Appearance</Text>
      <View style={[styles.segments, styles.noTop]}>
        {['System', 'Light', 'Dark'].map((a) => (
          <View
            key={a}
            style={[
              styles.segment,
              a !== picked && raised(isDark),
              { backgroundColor: a === picked ? c.accent : c.surface, borderColor: a === picked ? c.accent : c.border },
            ]}
          >
            <Text style={[styles.segmentLabel, { color: a === picked ? c.onAccent : c.text }]}>{a}</Text>
          </View>
        ))}
      </View>
      {about ? (
        <>
          <Text style={[styles.eyebrow, styles.shotSection, styles.gapTop, { color: c.muted }]}>About You</Text>
          <Card>
            <View style={styles.between}>
              <Text style={[styles.fieldValue, { color: c.text }]}>Male · 35 · 5′10″ · 170 lb</Text>
              <Text style={[styles.tiny, styles.bold, { color: c.text }]}>Edit</Text>
            </View>
            <Text style={[styles.tiny, { color: c.muted, marginTop: 2 }]}>Goal: Lose, steady</Text>
          </Card>
        </>
      ) : null}
      <View
        style={[styles.card, styles.gapTop, styles.between, inset(c, isDark)]}
      >
        <Text style={[styles.optionLabel, { color: c.text }]}>Runner fueling</Text>
        <View style={[styles.switch, { backgroundColor: SWITCH_ON }]}>
          <View style={styles.knob} />
        </View>
      </View>
    </Shot>
  );
}

/** Runner fueling's activity outside training, and its goals with the new Gain picked. */
export function RunnerOutsideShot({ style }: { style?: StyleProp<ViewStyle> }) {
  const { c, isDark } = useTheme();
  const levels = ['Mostly sitting', 'Lightly active', 'On your feet a lot', 'Very active'];
  const pick = (on: boolean): ViewStyle => ({
    ...(on ? {} : raised(isDark)),
    backgroundColor: on ? c.accent : c.surface,
    borderColor: on ? c.accent : c.border,
  });
  return (
    <Shot style={style}>
      <Card>
        <Text style={[styles.eyebrow, { color: c.muted }]}>Outside Your Training</Text>
        <View style={styles.grid}>
          {levels.map((l) => (
            <View key={l} style={[styles.gridCell, pick(l === 'On your feet a lot')]}>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.8}
                style={[styles.gridLabel, { color: l === 'On your feet a lot' ? c.onAccent : c.text }]}
              >
                {l}
              </Text>
            </View>
          ))}
        </View>
        <Text style={[styles.eyebrow, styles.gapTop, { color: c.muted }]}>Goal</Text>
        <View style={styles.segments}>
          {['Maintain', 'Lose', 'Recomp', 'Gain'].map((g) => (
            <View key={g} style={[styles.segment, pick(g === 'Gain')]}>
              <Text style={[styles.segmentLabel, { color: g === 'Gain' ? c.onAccent : c.text }]}>{g}</Text>
            </View>
          ))}
        </View>
      </Card>
    </Shot>
  );
}

// ---- Meals & Recipes --------------------------------------------------------

/** A line's carbs, protein and fat in their colours: the numbers that matter here. */
function Macros({ totals }: { totals: { c: number; p: number; f: number } }) {
  const { c } = useTheme();
  return (
    <Text style={styles.macros}>
      {MACROS.map((m, i) => (
        <Text key={m.key} style={{ color: c.macro[m.key] }}>
          {i > 0 ? '  ' : ''}
          {formatGrams(Math.round(totals[m.key] * 10) / 10)}
          {m.letter}
        </Text>
      ))}
    </Text>
  );
}

/** One line of a meal or recipe: the name, how much, and the macros for that much. */
function ItemLine({
  name,
  amount,
  totals,
  first,
}: {
  name: string;
  amount: string;
  totals?: { c: number; p: number; f: number };
  first?: boolean;
}) {
  const { c } = useTheme();
  // Like a menu: the food on the left, how much lined up on the right, a hairline between rows.
  return (
    <View style={[styles.itemLine, !first && { borderTopWidth: LINE, borderTopColor: c.border }]}>
      <View style={[styles.between, styles.baseline]}>
        <Text numberOfLines={1} style={[styles.itemTitle, styles.flex, { color: c.text }]}>
          {name}
        </Text>
        <Text numberOfLines={1} style={[styles.itemAmount, { color: c.muted }]}>
          {amount}
        </Text>
      </View>
      {totals ? <Macros totals={totals} /> : null}
    </View>
  );
}

/** Macros in their colours and the calories, for a total line. */
function TotalLine({ label, totals }: { label: string; totals: { c: number; p: number; f: number } }) {
  const { c } = useTheme();
  return (
    <View style={[styles.between, styles.baseline, styles.totalLine, { borderTopColor: c.border }]}>
      <Text style={[styles.eyebrow, { color: c.muted }]}>{label}</Text>
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.7}
        style={[styles.macros, styles.shrink, { color: c.text }]}
      >
        {MACROS.map((m) => (
          <Text key={m.key} style={{ color: c.macro[m.key] }}>
            {formatGrams(totals[m.key])}
            {m.letter}{'  '}
          </Text>
        ))}
        <Text style={{ color: c.muted, fontWeight: '500' }}>{formatNumber(calories(totals))} kcal</Text>
      </Text>
    </View>
  );
}

/** What one serving of an example item is, for saying how much of it there is. */
const servingOf = (ref: string) => EXAMPLE_FOODS.find((f) => f.id === ref)?.serving;

/** The usual breakfast: scrambled eggs (a recipe), yogurt, berries and syrup, and the whole meal's macros. */
export function MealShot({ style }: { style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  const meal = EXAMPLE_MEAL;
  return (
    <Shot style={style}>
      <Card>
        <Text numberOfLines={1} style={[styles.dishTitle, { color: c.text }]}>
          {meal.name}
        </Text>
        {/* Laid out just like the recipe, so the two are the same height in What's New. */}
        <Text style={[styles.eyebrow, styles.gapTop, { color: c.muted }]}>In This Meal</Text>
        <View style={styles.itemsTop}>
          {meal.items.map((raw, i) => {
            const item = liveItem(raw, EXAMPLE_LOOKUP);
            return (
              <ItemLine
                key={item.ref}
                first={i === 0}
                name={item.name}
                amount={amountText(item.servings, servingOf(item.ref))}
              />
            );
          })}
        </View>
        <TotalLine label="Whole Meal" totals={mealTotals(meal, EXAMPLE_LOOKUP)} />
      </Card>
    </Shot>
  );
}

/** Scrambled eggs: three eggs and a splash of milk, worked out per serving. */
export function RecipeShot({ style }: { style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  const recipe = EXAMPLE_RECIPE;
  return (
    <Shot style={style}>
      <Card>
        <View style={[styles.between, styles.baseline]}>
          <Text numberOfLines={1} style={[styles.dishTitle, styles.flex, { color: c.text }]}>
            {recipe.name}
          </Text>
          <Text style={[styles.itemAmount, { color: c.muted }]}>{makesText(recipe.makes)}</Text>
        </View>
        <Text style={[styles.eyebrow, styles.gapTop, { color: c.muted }]}>Ingredients</Text>
        <View style={styles.itemsTop}>
          {recipe.items.map((raw, i) => {
            const item = liveItem(raw, EXAMPLE_LOOKUP);
            return (
              <ItemLine
                key={item.ref}
                first={i === 0}
                name={item.name}
                amount={amountText(item.servings, servingOf(item.ref))}
              />
            );
          })}
        </View>
        <TotalLine label="Per Serving" totals={perServing(recipe, EXAMPLE_LOOKUP)} />
      </Card>
    </Shot>
  );
}

/** Saved foods A to Z, with the recipes in their own section under them. */
export function SavedFoodsShot({ style }: { style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  const foods = [...EXAMPLE_FOODS].sort(byName).slice(0, 3);
  // In What's New the cards lose their frames, so the heading lines up with their text instead.
  const look = StyleSheet.flatten(useContext(CardLook));
  const indent = typeof look?.padding === 'number' ? { paddingHorizontal: look.padding } : null;
  return (
    <Shot style={style}>
      <Card>
        {foods.map((f, i) => (
          <View
            key={f.id}
            style={[styles.between, styles.listLine, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border }]}
          >
            <Text numberOfLines={1} style={[styles.itemName, { color: c.text }]}>
              {f.name}
            </Text>
            <Macros totals={f} />
          </View>
        ))}
      </Card>
      <View style={[styles.healthHead, styles.gapTop, styles.shotSection, indent]}>
        <Text style={[styles.eyebrow, { color: c.muted }]}>Recipes</Text>
        <Ionicons name="star" size={8} color={c.macro.p} />
      </View>
      <Card>
        <View style={styles.between}>
          <Text numberOfLines={1} style={[styles.itemName, { color: c.text }]}>
            {EXAMPLE_RECIPE_PICKABLE.name}
          </Text>
          <Macros totals={EXAMPLE_RECIPE_PICKABLE} />
        </View>
        <Text style={[styles.tiny, { color: c.faint, marginTop: 2 }]}>{EXAMPLE_RECIPE_PICKABLE.note}</Text>
      </Card>
    </Shot>
  );
}

/** The main screen's food picker with the meal at the top, ready to add in one tap. */
export function MealPickShot() {
  const { c } = useTheme();
  const meal = EXAMPLE_MEAL_PICKABLE;
  return (
    <Shot>
      <Text style={[styles.eyebrow, styles.pickLabel, { color: c.muted }]}>Meals</Text>
      <Card>
        <View style={[styles.between, styles.baseline]}>
          <Text numberOfLines={1} style={[styles.itemName, { color: c.text }]}>
            {meal.name}
          </Text>
          <Text style={[styles.tiny, { color: c.muted }]}>{formatNumber(calories(meal))} kcal</Text>
        </View>
        <Text numberOfLines={1} style={[styles.macros, { marginTop: 2 }]}>
          {MACROS.map((m) => (
            <Text key={m.key} style={{ color: c.macro[m.key] }}>
              {formatGrams(meal[m.key])}
              {m.letter}{'  '}
            </Text>
          ))}
          <Text style={[styles.tiny, { color: c.muted }]}>{meal.note}</Text>
        </Text>
      </Card>
      <View style={[styles.add, { backgroundColor: c.accent }]}>
        <Text style={[styles.addLabel, { color: c.onAccent }]}>Add to today</Text>
      </View>
    </Shot>
  );
}

const hairline = LINE;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  baseline: { alignItems: 'baseline' },
  splitBar: { flexDirection: 'row', height: 4, borderRadius: 2, overflow: 'hidden', marginTop: 8 },
  healthHead: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  shotSection: { marginBottom: 4, paddingHorizontal: 2 },
  pickLabel: { marginBottom: 6 },
  noTop: { marginTop: 0 },
  goalRow: { marginBottom: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginTop: 5 },
  gridCell: {
    flexBasis: '47%',
    flexGrow: 1,
    borderRadius: 8,
    borderWidth: hairline,
    paddingHorizontal: 6,
    paddingVertical: 6,
  },
  gridLabel: { fontSize: 10.5, fontWeight: '700' },
  frame: { marginTop: 10, borderRadius: RADIUS.card, padding: SPACE.cardX },
  edge: { borderWidth: hairline },
  card: { borderRadius: 12, borderWidth: hairline, padding: 10 },
  small: { fontSize: 11, fontWeight: '500', lineHeight: 15 },
  tiny: { fontSize: 11, fontWeight: '500' },
  // Macros and calories on one line, set like the real rows.
  macros: { fontSize: 12, fontWeight: '600', lineHeight: 16, fontVariant: ['tabular-nums'], fontFamily: NUMBERS },
  eyebrow: { fontSize: 11, fontWeight: '600', letterSpacing: 0 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  gapTop: { marginTop: 8 },

  searchRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 6 },
  input: { flex: 1, borderRadius: 9, borderWidth: hairline, paddingHorizontal: 8, paddingVertical: 7 },
  inputText: { fontSize: 11, fontWeight: '500', lineHeight: 15 },
  go: { width: 30, height: 30, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },

  basis: { fontSize: 11, fontWeight: '700', marginBottom: 2 },
  source: { fontSize: 11, fontWeight: '600', textDecorationLine: 'underline', marginTop: 3 },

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
  boxLetter: { fontSize: 10, fontWeight: '700' },
  boxValue: { fontSize: 13, fontWeight: '700', fontVariant: ['tabular-nums'], fontFamily: NUMBERS },
  switch: { width: 26, height: 16, borderRadius: 8, padding: 2, alignItems: 'flex-end' },
  knob: { width: 12, height: 12, borderRadius: 6, backgroundColor: '#FFFFFF' },
  add: { marginTop: 8, height: 28, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  addLabel: { fontSize: 12, fontWeight: '700' },

  fieldRow: { flexDirection: 'row', gap: 8 },
  field: { flex: 1 },
  fieldLabel: { fontSize: 11, fontWeight: '600', marginBottom: 3 },
  fieldBox: { borderRadius: 8, borderWidth: hairline, paddingHorizontal: 8, paddingVertical: 6 },
  fieldValue: { fontSize: 12, fontWeight: '600', fontVariant: ['tabular-nums'], fontFamily: NUMBERS },
  segments: { flexDirection: 'row', gap: 4, marginTop: 4 },
  segment: { flex: 1, borderRadius: 8, borderWidth: hairline, paddingVertical: 6, alignItems: 'center' },
  segmentLabel: { fontSize: 11, fontWeight: '700' },

  weekTitle: { fontSize: 12, fontWeight: '700', textAlign: 'center', marginBottom: 6 },
  weekRow: { flexDirection: 'row', alignItems: 'center', marginTop: 3 },
  weekLabel: { width: 58 },
  dayHead: { flex: 1, textAlign: 'center', fontSize: 10, fontWeight: '700' },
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
  tableLabel: { width: 82 },
  tableHead: { flex: 1, fontSize: 10, fontWeight: '700', textAlign: 'right' },
  tableValue: { flex: 1, fontSize: 12, fontWeight: '700', textAlign: 'right', fontVariant: ['tabular-nums'], fontFamily: NUMBERS },
  kcalCol: { flex: 1.4 },

  bold: { fontWeight: '700' },
  miniTitle: { fontSize: 12, fontWeight: '700', textAlign: 'center' },
  miniLine: { height: hairline, marginTop: 8 },
  miniKcal: { flexDirection: 'row', justifyContent: 'center', alignItems: 'baseline', gap: 6, marginTop: 6 },
  option: { borderRadius: 8, borderWidth: hairline, paddingHorizontal: 8, paddingVertical: 5, marginTop: 5 },
  optionLabel: { fontSize: 11, fontWeight: '700' },
  manualDay: { width: 30 },
  manualBox: { flex: 1, marginHorizontal: 2, borderRadius: 6, borderWidth: hairline, paddingVertical: 4, alignItems: 'center' },
  cols: { flexDirection: 'row', gap: 4, marginTop: 4 },
  col: { flex: 1, alignItems: 'center' },
  colHead: { fontSize: 10, fontWeight: '700' },
  bigValue: { fontSize: 14, fontWeight: '700', fontVariant: ['tabular-nums'], fontFamily: NUMBERS, marginVertical: 1 },

  itemLine: { paddingVertical: 6 },
  itemAmount: { fontSize: 12, fontWeight: '500', lineHeight: 17 },
  itemsTop: { marginTop: 3 },
  itemName: { flex: 1, fontSize: 12, fontWeight: '700' },
  itemTitle: { fontSize: 13, fontWeight: '600', lineHeight: 17 },
  // A meal's or recipe's own name: a size up from what's in it, so it reads as the heading.
  dishTitle: { fontSize: 17, fontWeight: '700', lineHeight: 22, letterSpacing: -0.3 },
  listLine: { paddingVertical: 5 },
  // Follows straight on from the last row, so every line has the same room.
  totalLine: { paddingTop: 8, borderTopWidth: hairline },
});
