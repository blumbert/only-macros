import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { addDays, type DayKey } from '../date';
import type { Units } from '../fueling/profile';
import { sumDay, type Log } from '../storage';
import {
  autoTargets,
  manualFor,
  type AutoTargets,
  type BodyProfile,
  type HealthEnergy,
  type ManualTargets,
} from '../targets/model';
import { TARGET_RULES, TARGET_SOURCES } from '../targets/rules';
import { effectiveProfile, targetsForDay, type useTargets } from '../targets/store';
import { formatGrams, formatNumber, useTheme } from '../theme';
import { DayNav } from './DayNav';
import { HealthEnergyCard } from './HealthEnergyCard';
import { ManualTargetsForm } from './ManualTargetsForm';
import { SheetScroll } from './Sheet';
import { TargetsNumbers } from './TargetsNumbers';
import { ACTIVITY_OPTIONS, GOAL_LABELS, TargetsProfileForm, weeklyText, type Prefill } from './TargetsProfileForm';

const KG_PER_LB = 0.45359237;
const CM_PER_IN = 2.54;
const MAX_DAYS_BACK = 7;
const MAX_DAYS_AHEAD = 6;

type Targets = ReturnType<typeof useTargets>;

type Props = {
  log: Log;
  today: DayKey;
  targets: Targets;
  /** From Runner fueling, so the questions it already asked aren't asked again. */
  prefill: Prefill;
  prefillUnits: Units;
  /** Whether this build can read calories burned from Apple Health. */
  healthReadable: boolean;
  /** Apple Health's calories burned, when in use and with enough days. */
  healthEnergy: HealthEnergy | null;
  healthBusy: boolean;
  healthError: string | null;
  onUseHealth: (on: boolean) => void;
  /** Runner fueling is setting today's targets, as it does on days it has a plan for. */
  runnerSets: boolean;
  /** The person uses Runner fueling, so it can be offered back once turned down. */
  runnerInUse: boolean;
};

function cardHeading(offset: number): string {
  if (offset === 0) return 'Today’s Targets';
  if (offset === 1) return 'Tomorrow’s Targets';
  if (offset === -1) return 'Yesterday’s Targets';
  return 'Targets';
}

const weightText = (kg: number, units: Units) =>
  units === 'imperial' ? `${Math.round(kg / KG_PER_LB)} lb` : `${Math.round(kg * 10) / 10} kg`;

const heightText = (cm: number, units: Units) => {
  if (units === 'metric') return `${Math.round(cm)} cm`;
  const total = Math.round(cm / CM_PER_IN);
  return `${Math.floor(total / 12)}′${total % 12}″`;
};

/** Why the goal was slowed or set aside. */
function noteCopy(note: AutoTargets['notes'][number], p: BodyProfile, t: AutoTargets): string {
  switch (note) {
    case 'minor':
      return 'You’re under 18, so these targets won’t set a deficit. They’re for maintaining.';
    case 'pregnant':
      return 'While you’re pregnant or breastfeeding, these targets stay at maintenance. Check them with your doctor or midwife.';
    case 'floor':
      return `The deficit stops at ${formatNumber(t.kcal)} kcal so the day doesn’t go too low for you, so you’ll lose a little slower than ${GOAL_LABELS[p.goal].toLowerCase()} would.`;
    case 'lowCarbs':
      return `Carbs come out under ${TARGET_RULES.carbsMinG} g, the daily minimum in the dietary guidelines. A slower goal would leave more room.`;
  }
}

/** A goal as the reasoning says it: "Losing steadily takes off…". */
const GOAL_PHRASE: Partial<Record<BodyProfile['goal'], string>> = {
  loseFaster: 'Losing faster',
  loseSteady: 'Losing steadily',
  loseGently: 'Losing gently',
  gainLean: 'Gaining lean',
  gainFaster: 'Gaining faster',
};

/** The reasoning behind worked-out targets, a line at a time. */
function whyLines(p: BodyProfile, t: AutoTargets, units: Units): string[] {
  const activity = ACTIVITY_OPTIONS.find((a) => a.value === p.activity)!;
  const lines = [
    p.bodyFat !== undefined
      ? `Resting energy ${formatNumber(t.restingKcal)} kcal, from your lean mass.`
      : `Resting energy ${formatNumber(t.restingKcal)} kcal, from your height, weight and age.`,
    t.source === 'health'
      ? `Apple Health puts what you burn at ${formatNumber(t.maintenanceKcal)} kcal a day, counting ${Math.round(TARGET_RULES.health.activeShare * 100)}% of your active calories, since watches and rings tend to overestimate them.`
      : `× ${TARGET_RULES.activity[p.activity]} for ${activity.label.toLowerCase()}: ${formatNumber(t.maintenanceKcal)} kcal to maintain.`,
  ];
  if (t.changeKcal < 0) {
    lines.push(
      `${GOAL_PHRASE[p.goal] ?? GOAL_LABELS[p.goal]} takes off ${formatNumber(-t.changeKcal)} kcal a day, ${weeklyText(p.goal, p.weightKg, units).toLowerCase()}.`,
    );
  } else if (t.changeKcal > 0) {
    lines.push(
      `${GOAL_PHRASE[p.goal] ?? GOAL_LABELS[p.goal]} adds ${formatNumber(t.changeKcal)} kcal a day, ${weeklyText(p.goal, p.weightKg, units).toLowerCase()}.`,
    );
  } else if (p.goal === 'recomp') {
    lines.push('Recomp keeps calories at maintenance with more protein. Strength training is what drives it.');
  }
  const refNote =
    t.proteinRefKg < p.weightKg - 0.5
      ? ` of ${weightText(t.proteinRefKg, units)}, the weight at ${
          p.bodyFat !== undefined
            ? `${Math.round(TARGET_RULES.proteinReference.bodyFat[p.sex] * 100)}% body fat`
            : `a BMI of ${TARGET_RULES.proteinReference.bmi}`
        }`
      : '';
  lines.push(`Protein ${t.proteinPerKg.toFixed(1)} g/kg${refNote}.`);
  lines.push(`Fat ${Math.round(t.fatShare * 100)}% of the day. Carbs fill the rest.`);
  return lines;
}

/**
 * Daily Targets, the page. It shares a sheet with Runner fueling
 * (TargetsSheet), and is only there while it's showing, so it always opens on
 * the targets, never part-way through a form.
 */
export function DailyTargetsPage({
  log,
  today,
  targets,
  prefill,
  prefillUnits,
  healthReadable,
  healthEnergy,
  healthBusy,
  healthError,
  onUseHealth,
  runnerSets,
  runnerInUse,
}: Props) {
  const { c } = useTheme();
  const [editing, setEditing] = useState<'auto' | 'manual' | null>(null);
  const [offset, setOffset] = useState(0);
  const [showWhy, setShowWhy] = useState(false);
  const [showSources, setShowSources] = useState(false);
  useEffect(() => setOffset(0), [today]);

  const day = addDays(today, offset);
  useEffect(() => setShowWhy(false), [day]);

  const setUp = targets.mode !== null;
  // Worked out from Apple Health's weight and calories burned when they're in use.
  const profile = effectiveProfile(targets);
  const maintenance = healthEnergy ? { kcal: healthEnergy.kcal, source: 'health' as const } : undefined;
  const auto = targets.mode === 'auto' && profile ? autoTargets(profile, maintenance) : null;
  const goal = targetsForDay(targets, day, maintenance);

  const nav = (
    <DayNav day={day} offset={offset} min={-MAX_DAYS_BACK} max={MAX_DAYS_AHEAD} onOffset={setOffset} />
  );

  const saveAuto = (profile: BodyProfile, units: Units) => {
    targets.setAuto(profile, units);
    setEditing(null);
  };
  const saveManual = (manual: ManualTargets) => {
    targets.setManual(manual);
    setEditing(null);
  };

  const form =
    editing === 'auto' ? (
      <TargetsProfileForm
        initial={targets.profile}
        prefill={prefill}
        units={targets.profile ? targets.units : prefillUnits}
        onSave={saveAuto}
        onCancel={() => setEditing(null)}
      />
    ) : editing === 'manual' ? (
      <ManualTargetsForm
        initial={targets.manual}
        suggestion={auto ? { c: auto.carbsG, p: auto.proteinG, f: auto.fatG } : null}
        onSave={saveManual}
        onCancel={() => setEditing(null)}
      />
    ) : null;

  return (
    <SheetScroll contentKey={editing ?? (setUp ? 'view' : 'start')}>
      {!targets.hydrated ? null : form ? (
        form
      ) : !setUp ? (
        <>
          <Text style={[styles.intro, { color: c.muted }]}>
            Calorie and macro targets for every day, for whatever you’re working toward: losing fat,
            maintaining, recomping or building muscle. Your targets sit next to what you’ve logged so
            you can see what’s left.
          </Text>
          <Text style={[styles.sectionLabel, { color: c.muted }]}>HOW DO YOU WANT TO SET THEM?</Text>
          <Choice
            icon="calculator-outline"
            title="Work them out for me"
            body="Answer a few questions about you and your goal. Takes a minute."
            onPress={() => setEditing('auto')}
          />
          <Choice
            icon="create-outline"
            title="I’ll set my own"
            body="Type your carbs, protein and fat, the same every day or different for each day of the week."
            onPress={() => setEditing('manual')}
          />
        </>
      ) : (
        <>
          {/* While Runner fueling sets the targets, these are grayed out under
              a card saying so, with the way to use these instead. */}
          <View>
          <View
            style={runnerSets ? styles.grayed : undefined}
            pointerEvents={runnerSets ? 'none' : 'auto'}
            accessibilityElementsHidden={runnerSets}
            importantForAccessibility={runnerSets ? 'no-hide-descendants' : 'auto'}
          >
          {nav}
          <Text style={[styles.title, { color: c.text }]}>{cardHeading(offset)}</Text>
          <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
            {goal ? <TargetsNumbers target={goal} eaten={offset <= 0 ? sumDay(log[day]) : null} /> : null}

            {auto && profile
              ? auto.notes.map((n) => (
                  <View key={n} style={[styles.notice, { backgroundColor: c.surfaceAlt, borderColor: c.border }]}>
                    <Text style={[styles.noticeText, { color: c.muted }]}>{noteCopy(n, profile, auto)}</Text>
                  </View>
                ))
              : null}

            {auto && profile ? (
              <>
                <View style={[styles.divider, { backgroundColor: c.border }]} />
                <Pressable
                  onPress={() => setShowWhy((s) => !s)}
                  accessibilityRole="button"
                  hitSlop={6}
                  style={styles.whyToggle}
                >
                  <Text style={[styles.whyToggleText, { color: c.muted }]}>How it’s worked out</Text>
                  <Ionicons name={showWhy ? 'chevron-up' : 'chevron-down'} size={14} color={c.muted} />
                </Pressable>
                {showWhy
                  ? whyLines(profile, auto, targets.units).map((line) => (
                      <Text key={line} style={[styles.why, { color: c.muted }]}>
                        {line}
                      </Text>
                    ))
                  : null}
              </>
            ) : null}
          </View>
          </View>
          {runnerSets ? (
            <View style={styles.takeoverWrap} pointerEvents="box-none">
              <View style={[styles.takeover, { backgroundColor: c.surface, borderColor: c.border }]}>
                <Ionicons name="footsteps-outline" size={22} color={c.text} />
                <Text style={[styles.takeoverTitle, { color: c.text }]}>Runner fueling is setting your targets</Text>
                <Text style={[styles.takeoverText, { color: c.muted }]}>
                  Your training plan covers today, so your targets come from Runner fueling and move with
                  your runs.
                </Text>
                <Pressable
                  onPress={() => targets.setRunnerFirst(false)}
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.takeoverButton,
                    { borderColor: c.border, backgroundColor: c.surfaceAlt, opacity: pressed ? 0.7 : 1 },
                  ]}
                >
                  <Text style={[styles.takeoverButtonText, { color: c.text }]}>Use Daily Targets instead</Text>
                </Pressable>
              </View>
            </View>
          ) : null}
          </View>

          <View style={[styles.card, styles.switchCard, { backgroundColor: c.surface, borderColor: c.border }]}>
            <View style={styles.switchText}>
              <Text style={[styles.switchLabel, { color: c.text }]}>Show on the main screen</Text>
              <Text style={[styles.switchHint, { color: c.faint }]}>
                {runnerInUse && targets.runnerFirst
                  ? 'Your targets under the day’s totals. On days Runner fueling has a plan, its targets show instead.'
                  : 'Your targets under the day’s totals.'}
              </Text>
            </View>
            <Switch
              value={targets.onMain}
              onValueChange={targets.setOnMain}
              accessibilityLabel="Show targets on the main screen"
            />
          </View>

          {targets.mode === 'auto' && healthReadable ? (
            <HealthEnergyCard
              title="Use calories burned from Apple Health"
              hint="In place of your answer about a typical day, from your last week of resting and active calories. Your latest weight comes from Health too."
              on={targets.health.forTargets}
              busy={healthBusy}
              error={healthError}
              energy={healthEnergy}
              fallback="your answers"
              onChange={onUseHealth}
            />
          ) : null}

          <Summary targets={targets} day={day} onEdit={() => setEditing(targets.mode)} />

          <Pressable
            onPress={() => setEditing(targets.mode === 'auto' ? 'manual' : 'auto')}
            accessibilityRole="button"
            style={styles.switchMode}
            hitSlop={8}
          >
            <Text style={[styles.switchModeText, { color: c.text }]}>
              {targets.mode === 'auto' ? 'Set my own targets instead' : 'Work them out for me instead'}
            </Text>
          </Pressable>

          {/* Once Runner fueling's targets are turned down, the way back. */}
          {runnerInUse && !targets.runnerFirst ? (
            <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
              <Text style={[styles.sectionLabel, styles.runnerLabel, { color: c.muted }]}>RUNNER FUELING</Text>
              <Text style={[styles.runnerText, { color: c.muted }]}>
                On days your training plan covers, Runner fueling can set your targets instead, moving them
                with your runs.
              </Text>
              <Pressable
                onPress={() => targets.setRunnerFirst(true)}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.runnerButton,
                  { backgroundColor: c.accent, opacity: pressed ? 0.75 : 1 },
                ]}
              >
                <Ionicons name="footsteps-outline" size={18} color={c.onAccent} />
                <Text style={[styles.runnerButtonText, { color: c.onAccent }]}>
                  Use Runner fueling for targets
                </Text>
              </Pressable>
            </View>
          ) : null}

          {targets.mode === 'auto' ? (
            <>
              <Pressable
                onPress={() => setShowSources((s) => !s)}
                accessibilityRole="button"
                style={styles.sourcesToggle}
              >
                <Text style={[styles.sourcesToggleText, { color: c.muted }]}>
                  {showSources ? 'Hide sources' : 'Sources'}
                </Text>
                <Ionicons name={showSources ? 'chevron-up' : 'chevron-down'} size={14} color={c.muted} />
              </Pressable>
              {showSources
                ? Object.values(TARGET_SOURCES).map((s) => (
                    <Text key={s} style={[styles.source, { color: c.faint }]}>
                      {s}
                    </Text>
                  ))
                : null}
            </>
          ) : null}

          <Text style={[styles.disclaimer, { color: c.faint }]}>
            Estimates from published research, not medical advice. Everything stays on this phone.
          </Text>
        </>
      )}
    </SheetScroll>
  );
}

function Choice({
  icon,
  title,
  body,
  onPress,
}: {
  icon: 'calculator-outline' | 'create-outline';
  title: string;
  body: string;
  onPress: () => void;
}) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.choice,
        { backgroundColor: c.surface, borderColor: c.border, opacity: pressed ? 0.7 : 1 },
      ]}
    >
      <Ionicons name={icon} size={22} color={c.text} />
      <View style={styles.choiceText}>
        <Text style={[styles.choiceTitle, { color: c.text }]}>{title}</Text>
        <Text style={[styles.choiceBody, { color: c.muted }]}>{body}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={c.faint} />
    </Pressable>
  );
}

/** What the targets come from, with a way to change it. */
function Summary({ targets, day, onEdit }: { targets: Targets; day: DayKey; onEdit: () => void }) {
  const { c } = useTheme();
  const p = effectiveProfile(targets);
  const weightFromHealth = !!p && !!targets.profile && p.weightKg !== targets.profile.weightKg;
  const m = targets.manual;
  let heading = 'YOUR DETAILS';
  let lines: string[] = [];
  if (targets.mode === 'auto' && p) {
    lines = [
      `${p.sex === 'male' ? 'Male' : 'Female'} · ${p.age} · ${heightText(p.heightCm, targets.units)} · ${weightText(p.weightKg, targets.units)}${weightFromHealth ? ' (Apple Health)' : ''}${
        p.bodyFat !== undefined ? ` · ${Math.round(p.bodyFat * 100)}% body fat` : ''
      }`,
      ACTIVITY_OPTIONS.find((a) => a.value === p.activity)!.label,
      `Goal: ${GOAL_LABELS[p.goal]}${p.pregnant ? ' · pregnant or breastfeeding' : ''}`,
    ];
  } else if (targets.mode === 'manual' && m) {
    heading = 'YOUR TARGETS';
    const t = manualFor(m, day);
    lines = m.byWeekday
      ? ['Different for each day of the week.', `This day: ${formatGrams(t.c)}C ${formatGrams(t.p)}P ${formatGrams(t.f)}F`]
      : [`Every day: ${formatGrams(t.c)}C ${formatGrams(t.p)}P ${formatGrams(t.f)}F`];
  }
  return (
    <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
      <View style={styles.summaryHead}>
        <Text style={[styles.eyebrow, { color: c.muted }]}>{heading}</Text>
        <Pressable onPress={onEdit} hitSlop={10} accessibilityRole="button">
          <Text style={[styles.edit, { color: c.text }]}>Edit</Text>
        </Pressable>
      </View>
      {lines.map((l) => (
        <Text key={l} style={[styles.summaryLine, { color: c.text }]}>
          {l}
        </Text>
      ))}
    </View>
  );
}

const hairline = StyleSheet.hairlineWidth * 2;

const styles = StyleSheet.create({
  intro: { fontSize: 15, fontWeight: '500', lineHeight: 21, paddingHorizontal: 4, marginBottom: 6 },
  sectionLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 1, marginTop: 16, marginBottom: 8, paddingHorizontal: 4 },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 18,
    borderWidth: hairline,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginTop: 10,
  },
  choiceText: { flex: 1 },
  choiceTitle: { fontSize: 16, fontWeight: '700' },
  choiceBody: { fontSize: 13, fontWeight: '500', lineHeight: 18, marginTop: 2 },
  eyebrow: { fontSize: 10, fontWeight: '700', letterSpacing: 1 },
  title: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.3,
    // Clear of the day picker above it.
    marginTop: 20,
    marginBottom: 2,
    textAlign: 'center',
  },
  card: { marginTop: 14, borderRadius: 20, borderWidth: hairline, paddingHorizontal: 16, paddingVertical: 14 },
  // The targets while Runner fueling sets them, and the card over them.
  grayed: { opacity: 0.3 },
  takeoverWrap: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  takeover: {
    width: '100%',
    maxWidth: 360,
    alignItems: 'center',
    borderRadius: 20,
    borderWidth: hairline,
    paddingHorizontal: 18,
    paddingVertical: 18,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
  },
  takeoverTitle: { fontSize: 17, fontWeight: '800', textAlign: 'center', marginTop: 8 },
  takeoverText: { fontSize: 13, fontWeight: '500', lineHeight: 18, textAlign: 'center', marginTop: 6 },
  takeoverButton: {
    marginTop: 14,
    borderRadius: 12,
    borderWidth: hairline,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  takeoverButtonText: { fontSize: 15, fontWeight: '700' },
  // Using Runner fueling's targets again, toward the bottom.
  runnerLabel: { marginTop: 0, paddingHorizontal: 0 },
  runnerText: { fontSize: 13, fontWeight: '500', lineHeight: 18 },
  runnerButton: {
    marginTop: 14,
    height: 50,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  runnerButtonText: { fontSize: 16, fontWeight: '700' },
  notice: { marginTop: 14, borderRadius: 14, borderWidth: hairline, padding: 12 },
  noticeText: { fontSize: 12, fontWeight: '500', lineHeight: 17 },
  divider: { height: StyleSheet.hairlineWidth, marginTop: 14, marginBottom: 6 },
  whyToggle: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 4 },
  whyToggleText: { fontSize: 13, fontWeight: '600' },
  why: { fontSize: 12, fontWeight: '500', lineHeight: 17, marginTop: 6 },
  switchCard: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  switchText: { flex: 1 },
  switchLabel: { fontSize: 15, fontWeight: '600' },
  switchHint: { fontSize: 12, fontWeight: '500', lineHeight: 16, marginTop: 3 },
  summaryHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  edit: { fontSize: 14, fontWeight: '700' },
  summaryLine: { fontSize: 14, fontWeight: '500', lineHeight: 20, marginTop: 2 },
  switchMode: { alignSelf: 'center', marginTop: 18 },
  switchModeText: { fontSize: 14, fontWeight: '600' },
  sourcesToggle: { flexDirection: 'row', alignItems: 'center', alignSelf: 'center', gap: 4, marginTop: 18 },
  sourcesToggleText: { fontSize: 13, fontWeight: '600' },
  source: { fontSize: 11, fontWeight: '500', lineHeight: 15, marginTop: 8, paddingHorizontal: 4 },
  disclaimer: { fontSize: 11, fontWeight: '500', lineHeight: 15, textAlign: 'center', marginTop: 18, paddingHorizontal: 12 },
});
