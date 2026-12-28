import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { addDays, formatTime, type DayKey } from '../date';
import { healthAvailable, readRecentRuns, requestHealthAccess } from '../fueling/health';
import {
  dayCrossTraining,
  distanceSource,
  healthWindow,
  mergeDayKm,
  withHealthWeeks,
  withLastWeek,
  type DayXt,
  type HealthXt,
} from '../fueling/healthDays';
import {
  dayTargets,
  loggedEnergyAvailability,
  type DayTargets,
  type Guard,
  type Profile,
} from '../fueling/model';
import { markMondayNoticeSeen, mondayNoticeDue, type Units, type useRunner } from '../fueling/profile';
import { RULES, SOURCES, type DayType } from '../fueling/rules';
import {
  checkWeek,
  KM_PER_MI,
  planFor,
  plannedCrossTraining,
  steadyWeeks,
  weekFor,
  weekKey,
  type DayKm,
  type Weeks,
} from '../fueling/training';
import { calories, sumDay, type Log } from '../storage';
import type { HealthEnergy } from '../targets/model';
import { formatNumber, inset, LINE, lift, NUMBERS, useTheme, RADIUS, SIZE, SPACE, TEXT } from '../theme';
import { DayNav } from './DayNav';
import { DoneTextInput } from './DoneTextInput';
import { Dropdown, range as optionRange } from './Dropdown';
import { RunnerProfileForm, type RunnerPrefill } from './RunnerProfileForm';
import { HealthEnergyCard } from './HealthEnergyCard';
import { HeadingWithInfo, InfoButton } from './InfoButton';
import { TargetsNumbers } from './TargetsNumbers';
import { HowItWorks, TrainingWeekEditor } from './TrainingWeekEditor';
import { SheetScroll } from './Sheet';
import { TAKEOVER_HEIGHT, TargetsTakeover } from './TargetsTakeover';

type Props = {
  /** Whether it's the page showing. */
  visible: boolean;
  /** Whether the sheet has finished sliding up, for anything that pops up over it. */
  shown: boolean;
  log: Log;
  today: DayKey;
  /** The runner's profile and training, held by the main screen so its targets can show there too. */
  runner: ReturnType<typeof useRunner>;
  /** Whether this build can read calories burned from Apple Health. */
  energyReadable: boolean;
  /** Daily life from Apple Health, when it's in use and has enough days. */
  dailyLife: HealthEnergy | null;
  useHealthDailyLife: boolean;
  energyBusy: boolean;
  energyError: string | null;
  onUseHealthDailyLife: (on: boolean) => void;
  /** Daily Targets is setting the day's targets, as the person chose, instead of these. */
  dailySets: boolean;
  /** Daily Targets is setting today's: fewer than 3 runs in the last 7 days. */
  idle: boolean;
  /** Targets show on the main screen, with today's totals: no need to repeat them here. */
  onMain: boolean;
  /** Show on the main screen, here for anyone without Daily Targets, where it otherwise lives. */
  mainSwitch: { on: boolean; set: (on: boolean) => void } | null;
  onUseRunner: () => void;
  /** Daily Targets' answers, to start a new runner profile from. */
  prefill: RunnerPrefill;
};

/**
 * How far ahead the targets card goes. A week covers a meal-prep cycle;
 * further out, the training plan behind the numbers is mostly a guess.
 */
const MAX_DAYS_AHEAD = 6;

/**
 * How far back. Exactly the days the recent energy availability reads, so the
 * distance actually run on each of them can be set and that number gets
 * sharper; further back changes nothing the page shows.
 */
const MAX_DAYS_BACK = RULES.loggedEa.lookbackDays;

/** The headings over the day's cards: "Today’s Training", "Yesterday’s Targets". */
function cardHeading(offset: number, noun: 'Training' | 'Targets'): string {
  if (offset === 0) return `Today’s ${noun}`;
  if (offset === 1) return `Tomorrow’s ${noun}`;
  if (offset === -1) return `Yesterday’s ${noun}`;
  return noun;
}

/** Narrowest half of the training row that still fits cross-training on one line. */
const NARROW_COL = 120;

/** A day's type by name: one with cross-training and no run is a deload day, not a rest day. */
type NamedDay = DayType | 'deload';

/** The day's type, for the card's heading: "Today – Rest Day". */
const DAY_HEADING: Record<NamedDay, string> = {
  deload: 'Deload Day',
  rest: 'Rest Day',
  easy: 'Easy Day',
  workout: 'Workout Day',
  long: 'Long Run Day',
};

const DAY_NOUN: Record<NamedDay, string> = {
  deload: 'a deload day',
  rest: 'a rest day',
  easy: 'an easy day',
  workout: 'a workout day',
  long: 'a long run day',
};

/** Why the goal was overridden. Plain, and not a lecture. */
function blockCopy(guard: Guard, loggedEa: number | null): string {
  switch (guard) {
    case 'minor':
      return 'Under 18: no deficit.';
    case 'boneHistory':
      return 'Bone stress injuries are a warning sign. See a sports doctor before cutting.';
    case 'missedPeriods':
      return 'Missing 3+ periods is a warning sign. See a doctor.';
    case 'loggedLowEa':
      return `You’re under-fuelling (${loggedEa}). Maintenance until that’s fixed.`;
    default:
      return '';
  }
}

function warningCopy(guard: Guard, t: DayTargets, loggedEa: number | null): string | null {
  switch (guard) {
    case 'boneHistoryMinor':
      return 'A recent bone stress injury. Keep an eye on it.';
    case 'irregularPeriods':
      return 'Irregular periods can mean under-fuelling. Ask a doctor.';
    case 'loggedReducedEa':
      return `Fueling is on the low side (${loggedEa}).`;
    case 'reducedEa':
      return `Low fueling (${t.ea}). Fine short-term, not for months.`;
    case 'fatBelowFloor':
      return 'Fat is below 20% of the day’s energy.';
    default:
      return null;
  }
}

/** Runner fueling, the page. It shares a sheet with Daily Targets (TargetsSheet). */
export function RunnerPage({
  visible,
  shown,
  log,
  today,
  runner,
  energyReadable,
  dailyLife,
  useHealthDailyLife,
  energyBusy,
  energyError,
  onUseHealthDailyLife,
  dailySets,
  idle,
  onMain,
  mainSwitch,
  onUseRunner,
  prefill,
}: Props) {
  const { c, isDark } = useTheme();
  const [editingProfile, setEditingProfile] = useState(false);
  const [showSources, setShowSources] = useState(false);

  const saveProfile = (profile: Profile, units: Units) => {
    runner.setProfile(profile, units);
    setEditingProfile(false);
  };

  const profile = runner.profile;

  // Once ever, for a runner whose weeks were saved Sunday-first: say they now
  // run Monday to Sunday. Only after the sheet has finished sliding up (iOS
  // won't show an alert mid-animation), and only marked seen once tapped away.
  const sheetShown = visible && shown;
  const mondayAsked = useRef(false);
  useEffect(() => {
    if (!sheetShown || !runner.hydrated || mondayAsked.current) return;
    mondayAsked.current = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    void mondayNoticeDue(runner.weeks).then((due) => {
      if (!due) return;
      timer = setTimeout(() => {
        timer = undefined;
        Alert.alert(
          'Weeks now start on Monday',
          'Your plan didn’t change.',
          [{ text: 'Got it', onPress: markMondayNoticeSeen }],
          { onDismiss: markMondayNoticeSeen },
        );
      }, 400);
    });
    return () => {
      if (timer) clearTimeout(timer);
      // Closed before it showed: try again next time.
      if (timer) mondayAsked.current = false;
    };
  }, [sheetShown, runner.hydrated, runner.weeks]);

  // Apple Health, when connected, speaks for each recent day's distance; a
  // distance set by hand still wins over it.
  const canUseHealth = useMemo(healthAvailable, []);
  const { setHealth } = runner;
  const healthConnected = canUseHealth && runner.health.connected;
  const healthDays = healthConnected ? runner.health.days : null;
  const dayKm = useMemo(
    () => mergeDayKm(runner.dayKm, healthDays, today),
    [runner.dayKm, healthDays, today],
  );
  // Cross-training: set by hand, else Apple Health's workouts, else the week's
  // plan. Health speaks for finished days in full once it's connected.
  const healthXt = healthConnected ? (runner.health.xt ?? {}) : null;
  const xtFrom = useCallback(
    (weeks: Weeks) =>
      (day: DayKey): DayXt =>
        dayCrossTraining(
          day,
          runner.dayXt,
          healthXt,
          profile?.weightKg ?? 0,
          plannedCrossTraining(weeks, day),
          healthConnected && day < today,
        ),
    [runner.dayXt, healthXt, profile, healthConnected, today],
  );
  // With no training entered, Apple Health's last 7 days stand in for it, and
  // this week, until it's entered, starts from last week as it was run.
  const planned = useMemo(() => {
    const fromHealth = withHealthWeeks(runner.weeks, healthDays, today);
    return withLastWeek(fromHealth, runner.weeks, today, dayKm, xtFrom(fromHealth.weeks));
  }, [runner.weeks, healthDays, today, dayKm, xtFrom]);
  const xtFor = useMemo(() => xtFrom(planned.weeks), [xtFrom, planned.weeks]);
  // The Weekly Plan shows that start for this week; the first edit makes it this week's own.
  const planWeeks = useMemo(
    () => (planned.carried ? { ...runner.weeks, [weekKey(today)]: planned.carried } : runner.weeks),
    [planned.carried, runner.weeks, today],
  );
  // What a past day came to, for the Weekly Plan card's past weeks: the same
  // distance and cross-training the targets card used for it, which is what was
  // run whenever it was set by hand or came from Apple Health.
  const loggedFor = useCallback(
    (day: DayKey) => {
      const km = planFor(planned.weeks, day, dayKm, today)?.km ?? dayKm[day] ?? 0;
      const xt = xtFor(day);
      return { km, xtMin: xt.min, xtEffort: xt.effort };
    },
    [planned.weeks, dayKm, today, xtFor],
  );
  const xtKcal = useMemo(() => {
    const out: Record<DayKey, number> = {};
    for (const day of healthWindow(today, RULES.loggedEa.lookbackDays)) out[day] = xtFor(day).kcal;
    return out;
  }, [xtFor, today]);
  const [healthBusy, setHealthBusy] = useState(false);
  const [healthError, setHealthError] = useState<string | null>(null);

  const outsideWindow = (xt: HealthXt, day: DayKey): HealthXt => {
    const read = new Set(healthWindow(day, RULES.loggedEa.lookbackDays));
    return Object.fromEntries(Object.entries(xt).filter(([d]) => !read.has(d)));
  };

  // The saved Health data, read through a ref: if the sync depended on it,
  // every sync's save would start another sync, forever.
  const healthRef = useRef(runner.health);
  healthRef.current = runner.health;

  const syncHealth = useCallback(async () => {
    setHealthBusy(true);
    setHealthError(null);
    try {
      const read = await readRecentRuns(today);
      // Health only reads the last few days, so earlier days are kept from
      // previous syncs: past weeks show what was actually run.
      const prev = healthRef.current;
      setHealth({
        connected: true,
        days: read.visible ? { ...prev.days, ...read.days } : {},
        // Days this sync read are replaced outright, so a yoga or walk entry
        // from before (or a deleted workout) doesn't linger.
        xt: { ...outsideWindow(prev.xt ?? {}, today), ...read.xt },
        syncedAt: Date.now(),
      });
    } catch {
      setHealthError('Couldn’t read Apple Health. Try again.');
    } finally {
      setHealthBusy(false);
    }
  }, [today, setHealth]);

  // Every time the page opens, so the days are as fresh as the runs.
  useEffect(() => {
    if (visible && runner.hydrated && healthConnected) void syncHealth();
  }, [visible, runner.hydrated, healthConnected, syncHealth]);

  const connectHealth = async () => {
    setHealthBusy(true);
    setHealthError(null);
    try {
      await requestHealthAccess();
    } catch {
      setHealthBusy(false);
      setHealthError('Couldn’t open Apple Health’s permission screen.');
      return;
    }
    // Connecting flips `healthConnected`, which runs the first sync.
    setHealth({ connected: true, days: {} });
  };

  // The page is only there while it's showing, so it always opens on the
  // targets, never part-way through editing the profile.
  return (
    <SheetScroll>
              {!runner.hydrated ? null : !profile || editingProfile ? (
                <>
                  {!profile ? (
                    <Text style={[styles.intro, { color: c.muted }]}>
                      Daily macros that move with your runs.
                    </Text>
                  ) : null}
                  <RunnerProfileForm
                    initial={profile}
                    prefill={prefill}
                    units={runner.units}
                    onSave={saveProfile}
                    onCancel={profile ? () => setEditingProfile(false) : undefined}
                  />
                </>
              ) : (
                <>
                  <DayTargetsCard
                    profile={profile}
                    units={runner.units}
                    log={log}
                    today={today}
                    weeks={planned.weeks}
                    dayKm={dayKm}
                    manualKm={runner.dayKm}
                    healthDays={healthDays}
                    onSetKm={runner.setDayKm}
                    xtFor={xtFor}
                    healthXt={healthXt}
                    xtKcal={xtKcal}
                    onSetXt={runner.setDayXt}
                    dailyLife={dailyLife}
                    dailySets={dailySets}
                    idle={idle}
                    onMain={onMain}
                    onUseRunner={onUseRunner}
                  />
                  {mainSwitch ? (
                    <View style={[styles.card, styles.switchCard, inset(c, isDark)]}>
                      <View style={styles.switchText}>
                        <Text style={[styles.switchLabel, { color: c.text }]}>Show on the main screen</Text>
                        <Text style={[styles.switchHint, { color: c.muted }]}>Under the day’s totals.</Text>
                      </View>
                      <Switch
                        value={mainSwitch.on}
                        onValueChange={mainSwitch.set}
                        accessibilityLabel="Show targets on the main screen"
                      />
                    </View>
                  ) : null}
                  <HeadingWithInfo
                    heading="Weekly Plan"
                    headingStyle={[styles.sectionTitle, { color: c.text }]}
                    info={
                      <InfoButton title="How the Weekly Plan Works">
                        <HowItWorks units={runner.units} />
                      </InfoButton>
                    }
                  />
                  <TrainingWeekEditor
                    weeks={planWeeks}
                    today={today}
                    units={runner.units}
                    onChange={runner.setWeek}
                    loggedFor={loggedFor}
                    onSetDayKm={runner.setDayKm}
                    onSetDayXt={runner.setDayXt}
                  />
                  {canUseHealth ? (
                    <HealthCard
                      connected={healthConnected}
                      visible={Object.keys(runner.health.days).length > 0}
                      syncedAt={runner.health.syncedAt}
                      busy={healthBusy}
                      error={healthError}
                      onConnect={() => void connectHealth()}
                      onRefresh={() => void syncHealth()}
                      onStop={() => {
                        setHealthError(null);
                        setHealth({ connected: false, days: {} });
                      }}
                    />
                  ) : null}
                  {energyReadable ? (
                    <HealthEnergyCard
                      title="Use Apple Health for daily life"
                      hint="Uses your last week of calories."
                      on={useHealthDailyLife}
                      busy={energyBusy}
                      error={energyError}
                      energy={dailyLife}
                      fallback="your activity answer"
                      onChange={onUseHealthDailyLife}
                    />
                  ) : null}
                  <LastWeek
                    profile={profile}
                    log={log}
                    today={today}
                    weeks={planned.weeks}
                    dayKm={dayKm}
                    xtKcal={xtKcal}
                  />
                  <ProfileSummary
                    profile={profile}
                    units={runner.units}
                    onEdit={() => setEditingProfile(true)}
                  />
                  <Signs />

                  <Pressable
                    onPress={() => setShowSources((s) => !s)}
                    hitSlop={8}
                    accessibilityRole="button"
                    style={styles.sourcesToggle}
                  >
                    <Text style={[styles.sourcesToggleText, { color: c.muted }]}>
                      {showSources ? 'Hide sources' : 'Sources'}
                    </Text>
                    <Ionicons
                      name={showSources ? 'chevron-up' : 'chevron-down'}
                      size={14}
                      color={c.muted}
                    />
                  </Pressable>
                  {showSources ? (
                    <View style={styles.sources}>
                      {Object.values(SOURCES).map((s) => (
                        <Text key={s} style={[styles.source, { color: c.faint }]}>
                          {s}
                        </Text>
                      ))}
                    </View>
                  ) : null}

                  <Text style={[styles.disclaimer, { color: c.faint }]}>
                    Estimates, not medical advice.
                  </Text>
                </>
              )}
    </SheetScroll>
  );
}

function DayTargetsCard({
  profile,
  units,
  log,
  today,
  weeks,
  dayKm,
  manualKm,
  healthDays,
  onSetKm,
  xtFor,
  healthXt,
  xtKcal,
  onSetXt,
  dailyLife,
  dailySets,
  idle,
  onMain,
  onUseRunner,
}: {
  profile: Profile;
  units: Units;
  log: Log;
  today: DayKey;
  weeks: ReturnType<typeof useRunner>['weeks'];
  /** Every known distance: hand-set over Apple Health. */
  dayKm: DayKm;
  /** Distances the runner picked by hand; anything else shows gray. */
  manualKm: DayKm;
  /** Apple Health's distances; they show white like hand-set ones. */
  healthDays: Record<DayKey, number> | null;
  onSetKm: (day: DayKey, km: number | null) => void;
  /** A day's cross-training, from whichever source has it. */
  xtFor: (day: DayKey) => DayXt;
  /** Apple Health's cross-training by day, when connected. */
  healthXt: HealthXt | null;
  /** Cross-training energy for the last 7 days, for energy availability. */
  xtKcal: Record<DayKey, number>;
  onSetXt: (day: DayKey, xt: { min: number; effort: number } | null) => void;
  /** Everything but training from Apple Health, in place of the activity-level estimate. */
  dailyLife: HealthEnergy | null;
  dailySets: boolean;
  idle: boolean;
  onMain: boolean;
  onUseRunner: () => void;
}) {
  const { c, isDark } = useTheme();
  // Days from today: ahead for meal prep, back to set what was actually run.
  // Resets to today whenever the day rolls over.
  const [offset, setOffset] = useState(0);
  const past = offset < 0;
  useEffect(() => setOffset(0), [today]);
  const [narrow, setNarrow] = useState(false);

  const day = addDays(today, offset);
  // A past day with no plan behind it still has targets: whatever was logged
  // for it (a hand-set distance or Apple Health's), and a rest day if nothing was.
  const loggedKm = dayKm[day];
  const found = weekFor(weeks, day);
  const problem = found ? checkWeek(found.week) : null;
  // While a week is half entered, the targets stay put, grayed, so the page
  // doesn't jump as the week is filled in.
  const steady = steadyWeeks(weeks, day);
  // Not a running week, so Daily Targets sets this week's targets.
  const thisWeekIdle = idle && !dailySets && weekKey(day) === weekKey(today);
  const plan =
    planFor(steady, day, dayKm, today) ??
    (day < today
      ? {
          type: (loggedKm ?? 0) > 0 ? ('easy' as const) : ('rest' as const),
          km: loggedKm ?? 0,
          set: manualKm[day] !== undefined,
        }
      : null);

  const xt = xtFor(day);
  // Only the name: its targets are a rest day's plus the cross-training.
  const named: NamedDay = plan?.type === 'rest' && xt.min > 0 ? 'deload' : (plan?.type ?? 'rest');

  // The day's training beside its date, in the Weekly Plan's colours:
  // workouts blue, long runs purple, easy and rest days plain.
  const tagColor =
    plan?.type === 'workout' ? c.macro.p : plan?.type === 'long' ? c.macro.f : c.muted;
  const header = (
    <DayNav
      day={day}
      offset={offset}
      min={-MAX_DAYS_BACK}
      max={MAX_DAYS_AHEAD}
      onOffset={setOffset}
      tag={
        plan && !problem
          ? { label: DAY_HEADING[named], color: tagColor, tint: plan.type === 'workout' || plan.type === 'long' }
          : null
      }
    />
  );

  if (!plan) {
    return (
      <>
        {header}
        <Text style={[styles.sectionTitle, { color: c.text }]}>{cardHeading(offset, 'Targets')}</Text>
        <View style={[styles.card, inset(c, isDark)]}>
          <Text style={[styles.empty, { color: c.muted }]}>
            {past ? 'No training that week.' : 'Add this week’s training below.'}
          </Text>
        </View>
      </>
    );
  }

  // Energy availability from the log is where the runner is now, so it
  // guards every day shown — tomorrow's targets can't be based on meals that
  // haven't been eaten.
  const logged = loggedEnergyAvailability(profile, log, steady, today, dayKm, xtKcal);
  const imperial = units === 'imperial';
  const unit = imperial ? 'mi' : 'km';
  const toUnit = (km: number) => Math.round((imperial ? km / KM_PER_MI : km) * 10) / 10;
  const toKm = (v: number) => (imperial ? v * KM_PER_MI : v);
  const t = dayTargets(
    profile,
    { type: plan.type, km: plan.km, crossTrainingKcal: xt.kcal },
    logged?.ea ?? null,
    dailyLife?.kcal,
  );
  // The day's distance in the runner's unit, split for the two dropdowns.
  const tenths = Math.round(toUnit(plan.km) * 10);
  const wholePart = Math.floor(tenths / 10);
  const tenthPart = tenths % 10;
  const setDistance = (whole: number, tenth: number) => onSetKm(day, toKm(whole + tenth / 10));
  // Gray only when the number is the plan's: entered by hand or from Apple
  // Health, it's real and shows white.
  const distancePicked = distanceSource(day, manualKm, healthDays, today) !== 'plan';
  const xtFromPlan = xt.source === 'plan' || xt.source === 'none';
  // Changed by hand: offer to go back to Apple Health's distance if it has a
  // run that day, otherwise to the plan in This week. Clearing the hand-set
  // number does either, since Health outranks the plan.
  const healthKm = healthDays?.[day];
  const healthHasRun = healthKm !== undefined && (day < today || healthKm > 0);
  const kmRevert =
    manualKm[day] === undefined
      ? null
      : !healthHasRun
        ? 'Use Plan'
        : Math.round(toUnit(healthKm) * 10) !== tenths
          ? 'Use Health'
          : null;
  // Same for cross-training.
  const healthXtDay = healthXt?.[day];
  const xtRevert =
    xt.source !== 'manual'
      ? null
      : (healthXtDay?.min ?? 0) > 0
        ? 'Use Health'
        : 'Use Plan';

  const grams = { c: t.carbsG, p: t.proteinG, f: t.fatG };
  const eaten = sumDay(log[day]);
  const targetOf = { ...grams, kcal: calories(grams) };
  const range = RULES.carbs[plan.type];
  const carbsPerKg = Math.round((t.carbsG / profile.weightKg) * 10) / 10;
  const proteinPerKg = Math.round((t.proteinG / profile.weightKg) * 10) / 10;

  const why: string[] = [
    `Carbs ${carbsPerKg} g/kg — the range for ${DAY_NOUN[named]} is ${range.min}–${range.max}.`,
    t.goal === 'maintain'
      ? `Protein ${proteinPerKg} g/kg.`
      : t.goal === 'gain'
        ? `Protein ${proteinPerKg} g/kg, higher to build muscle.`
        : `Protein ${proteinPerKg} g/kg, higher to keep muscle.`,
    'Fat fills the rest (20–35%).',
  ];
  if (dailyLife) {
    why.push(
      `Daily life: ${formatNumber(dailyLife.kcal)} kcal (Apple Health, ${dailyLife.days} days).`,
    );
  }
  if (t.crossTrainingKcal > 0) {
    why.push(`Includes ${formatNumber(t.crossTrainingKcal)} kcal of cross-training.`);
  }
  if (t.deficitApplied) {
    why.push(
      `${RULES.deficit.kcal} kcal under your maintenance of ${formatNumber(t.maintenanceKcal)}. Deficits only go on rest and easy days, so the loss is slow on purpose.`,
    );
  } else if (t.goal === 'lose') {
    why.push('No deficit on workout and long-run days.');
  } else if (t.goal === 'recomp') {
    why.push(
      'Recomp: maintenance calories, more protein.',
    );
  } else if (t.goal === 'gain') {
    why.push(
      `${formatNumber(t.surplusKcal)} kcal over your maintenance of ${formatNumber(t.maintenanceKcal)}, every day. That keeps energy availability at ${RULES.ea.adequate} or more, the level recovery from under-fuelling aims for.`,
    );
  }

  // The logged-intake warning lives on the energy availability card instead.
  const warnings = t.warnings
    .filter((w) => w !== 'loggedReducedEa')
    .map((w) => warningCopy(w, t, logged?.ea ?? null))
    .filter((w): w is string => !!w);

  return (
    <>
      {header}
      {/* The day picked above, in two cards: its training, then (under the
          Targets heading) its targets. */}
      <Text style={[styles.sectionTitle, { color: c.text }]}>{cardHeading(offset, 'Training')}</Text>
      <View style={[styles.card, styles.raisedCard, inset(c, isDark)]}>

      {/* The day's training, side by side: the run, and cross-training. Each
          field keeps its unit beside it; on a screen too narrow for that, the
          units go under the fields instead of the row wrapping. */}
      <View
        style={styles.training}
        onLayout={(e) => setNarrow((e.nativeEvent.layout.width - 18) / 2 < NARROW_COL)}
      >
        <View style={styles.trainingCol}>
          <Text style={[styles.trainingLabel, { color: c.muted }]}>Running</Text>
          <View style={narrow ? styles.fieldStacked : styles.fieldInline}>
            <View style={styles.fieldInline}>
              <Dropdown
                key={`whole-${day}`}
                label={imperial ? 'Miles' : 'Kilometres'}
                value={wholePart}
                options={optionRange(0, Math.max(99, wholePart))}
                onChange={(w) => setDistance(w, tenthPart)}
                muted={!distancePicked}
                width={40}
              />
              <Text style={[styles.unit, { color: c.muted }]}>.</Text>
              <Dropdown
                key={`tenth-${day}`}
                label="Tenths"
                value={tenthPart}
                options={optionRange(0, 9)}
                onChange={(tn) => setDistance(wholePart, tn)}
                muted={!distancePicked}
                width={32}
              />
            </View>
            <Text numberOfLines={1} style={[styles.unit, { color: c.muted }]}>{unit}</Text>
          </View>
          {kmRevert ? (
            <Pressable
              onPress={() => onSetKm(day, null)}
              hitSlop={USE_PLAN_SLOP}
              accessibilityRole="button"
              style={styles.useHealth}
            >
              <Text style={[styles.useHealthLabel, { color: c.accent }]}>{kmRevert}</Text>
            </Pressable>
          ) : null}
        </View>
        <View style={[styles.trainingDivider, { backgroundColor: c.border }]} />
        <View style={styles.trainingCol}>
          <Text style={[styles.trainingLabel, { color: c.muted }]}>Cross-Training</Text>
          <View style={styles.crossRow}>
            <View style={narrow ? styles.fieldStacked : styles.fieldInline}>
              <DoneTextInput
                key={`min-${day}`}
                // Minutes from the plan or Apple Health show as the gray
                // placeholder until the runner types their own.
                value={!xtFromPlan && xt.min > 0 ? String(xt.min) : ''}
                onChangeText={(v) => {
                  const n = parseInt(v.replace(/[^0-9]/g, ''), 10);
                  const min = Number.isFinite(n) ? Math.min(n, XT_MAX_MIN) : 0;
                  onSetXt(day, { min, effort: xt.effort ?? RULES.crossTraining.defaultEffort });
                }}
                keyboardType="number-pad"
                inputMode="numeric"
                maxLength={3}
                placeholder={xtFromPlan ? String(xt.min) : '0'}
                placeholderTextColor={c.faint}
                selectTextOnFocus
                maxFontSizeMultiplier={1.2}
                accessibilityLabel="Cross-training minutes"
                style={[
                  styles.minutesBox,
                  { color: c.text, backgroundColor: c.surface, borderColor: c.border },
                ]}
              />
              <Text numberOfLines={1} style={[styles.unit, { color: c.muted }]}>min</Text>
            </View>
            <View style={narrow ? styles.fieldStacked : styles.fieldInline}>
              <Dropdown
                key={`effort-${day}`}
                label="Effort, 1 to 10"
                value={xt.effort ?? RULES.crossTraining.defaultEffort}
                display={xt.min > 0 && xt.effort === null ? '–' : undefined}
                options={optionRange(RULES.crossTraining.minEffort, RULES.crossTraining.maxEffort)}
                onChange={(effort) => onSetXt(day, { min: xt.min, effort })}
                muted={xtFromPlan}
                width={34}
              />
              <Text numberOfLines={1} style={[styles.unit, { color: c.muted }]}>rpe</Text>
            </View>
          </View>
          {xtRevert ? (
            <Pressable
              onPress={() => onSetXt(day, null)}
              hitSlop={USE_PLAN_SLOP}
              accessibilityRole="button"
              style={styles.useHealth}
            >
              <Text style={[styles.useHealthLabel, { color: c.accent }]}>{xtRevert}</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
      </View>

      {/* While Daily Targets sets the targets instead, as the runner chose,
          these are grayed out under a card saying so. The training above
          stays in reach. */}
      <HeadingWithInfo
        heading={cardHeading(offset, 'Targets')}
        headingStyle={[styles.sectionTitle, { color: c.text }]}
        info={
          <InfoButton title="How It’s Worked Out">
            {why.map((line) => (
              <Text key={line} style={[styles.why, { color: c.muted }]}>
                {line}
              </Text>
            ))}
            {warnings.length ? (
              <View style={styles.warnings}>
                {warnings.map((w) => (
                  <View key={w} style={styles.warningRow}>
                    <Ionicons name="information-circle-outline" size={16} color={c.macro.c} />
                    <Text style={[styles.warningText, { color: c.muted }]}>{w}</Text>
                  </View>
                ))}
              </View>
            ) : null}
          </InfoButton>
        }
      />
      <TargetsTakeover
        active={dailySets || problem !== null || thisWeekIdle}
        {...(problem
          ? {
              icon: 'create-outline' as const,
              title: 'Finish the Week Below',
              body:
                problem === 'longRunMissing'
                  ? 'Add the long run’s distance.'
                  : 'The long run is longer than the week.',
            }
          : dailySets
            ? {
                icon: 'locate-outline' as const,
                title: 'Daily Targets is setting your targets',
                body: 'These aren’t on your main screen.',
                action: 'Use Runner fueling instead',
                onAction: onUseRunner,
              }
            : {
                icon: 'locate-outline' as const,
                title: 'Daily Targets is setting your targets',
                body: 'Fewer than 3 runs in the last 7 days.',
              })}
      >
      <View style={[styles.card, styles.numbersCard, inset(c, isDark)]}>
      <TargetsNumbers target={targetOf} eaten={offset < 0 || (offset === 0 && !onMain) ? eaten : null} />

      {t.blocks.length && profile.goal === 'lose' ? (
        <View style={[styles.notice, { borderColor: c.border }]}>
          <Text style={[styles.noticeTitle, { color: c.text }]}>
            Held at Maintenance
          </Text>
          {t.blocks.map((b) => (
            <Text key={b} style={[styles.noticeText, { color: c.muted }]}>
              {blockCopy(b, logged?.ea ?? null)}
            </Text>
          ))}
        </View>
      ) : null}

      </View>
      </TargetsTakeover>
    </>
  );
}

/** Room to tap a "Use Plan" link: mostly below it, clear of the boxes above. */
const USE_PLAN_SLOP = { top: 5, bottom: 18, left: 20, right: 20 };

/** Highest cross-training the minutes wheel offers before it stretches. */
const XT_MAX_MIN = 300;

function LastWeek({
  profile,
  log,
  today,
  weeks,
  dayKm,
  xtKcal,
}: {
  profile: Profile;
  log: Log;
  today: DayKey;
  weeks: ReturnType<typeof useRunner>['weeks'];
  dayKm: DayKm;
  xtKcal: Record<DayKey, number>;
}) {
  const { c, isDark } = useTheme();
  const logged = loggedEnergyAvailability(profile, log, weeks, today, dayKm, xtKcal);

  const status = !logged
    ? null
    : logged.ea < RULES.ea.low
      ? 'Low'
      : logged.ea < RULES.ea.adequate
        ? 'Reduced'
        : 'Adequate';

  return (
    <View style={[styles.card, inset(c, isDark)]}>
      <Text style={[styles.eyebrow, { color: c.muted }]}>Last 7 Days · Energy Availability</Text>
      {logged ? (
        <>
          <View style={styles.eaRow}>
            <Text style={[styles.kcal, { color: c.text }]}>{logged.ea}</Text>
            <Text style={[styles.unit, styles.flex, { color: c.muted }]}>kcal / kg fat-free mass</Text>
            <Text style={[styles.eaStatus, { color: status === 'Adequate' ? c.macro.p : c.macro.c }]}>
              {status}
            </Text>
          </View>
          {logged.ea < RULES.ea.adequate ? (
            <View style={[styles.warningRow, styles.eaWarning]}>
              <Ionicons name="information-circle-outline" size={16} color={c.macro.c} />
              <Text style={[styles.warningText, { color: c.muted }]}>
                Your recent logging puts energy availability at {logged.ea}, below the{' '}
                {RULES.ea.adequate} considered adequate.
              </Text>
            </View>
          ) : null}
        </>
      ) : (
        // Set like the number, so the card keeps its height once there is one.
        <View style={styles.eaRow}>
          <Text style={[styles.kcal, { color: c.faint }]}>—</Text>
        </View>
      )}
    </View>
  );
}

/**
 * Connect, refresh or stop Apple Health. Only shown where Health can be read
 * at all — a real iPhone build, not Expo Go or the web.
 */
function HealthCard({
  connected,
  visible,
  syncedAt,
  busy,
  error,
  onConnect,
  onRefresh,
  onStop,
}: {
  connected: boolean;
  /** Whether the last sync could see any runs. */
  visible: boolean;
  syncedAt?: number;
  busy: boolean;
  error: string | null;
  onConnect: () => void;
  onRefresh: () => void;
  onStop: () => void;
}) {
  const { c, isDark } = useTheme();
  const checked = connected && syncedAt !== undefined;

  // Just the state. "No runs found" covers a denied permission too: iOS
  // never says which it is.
  const status = !connected
    ? 'Not connected'
    : !checked
      ? 'Connected · checking…'
      : visible
        ? 'Connected'
        : 'Connected · no runs found';

  return (
    <View style={[styles.card, inset(c, isDark)]}>
      <View style={styles.healthHeader}>
        <Ionicons name="heart" size={14} color={c.macro.c} />
        <Text style={[styles.eyebrow, { color: c.muted }]}>Apple Health</Text>
        {checked && !busy ? (
          <Text style={[styles.healthSynced, { color: c.faint }]}>
            Updated {formatTime(syncedAt!)}
          </Text>
        ) : null}
      </View>
      <Text style={[styles.healthStatus, { color: connected ? c.text : c.muted }]}>{status}</Text>
      {error ? <Text style={[styles.why, { color: c.macro.c }]}>{error}</Text> : null}

      <View style={styles.healthActions}>
        {!connected ? (
          <Pressable
            onPress={onConnect}
            disabled={busy}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.healthPrimary,
              { backgroundColor: c.accent, opacity: busy ? 0.4 : pressed ? 0.75 : 1 },
            ]}
          >
            <Text style={[styles.healthPrimaryLabel, { color: c.onAccent }]}>
              Connect Apple Health
            </Text>
          </Pressable>
        ) : (
          <>
            <Pressable
              onPress={onRefresh}
              disabled={busy}
              hitSlop={8}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.healthSecondary,
                lift(isDark),
                { opacity: busy ? 0.4 : pressed ? 0.6 : 1 },
              ]}
            >
              <Text style={[styles.healthSecondaryLabel, { color: c.text }]}>
                {busy ? 'Reading…' : 'Refresh'}
              </Text>
            </Pressable>
            <Pressable
              onPress={onStop}
              hitSlop={8}
              accessibilityRole="button"
              style={({ pressed }) => [styles.healthStop, { opacity: pressed ? 0.6 : 1 }]}
            >
              <Text style={[styles.healthSecondaryLabel, { color: c.muted }]}>
                Stop using Health
              </Text>
            </Pressable>
          </>
        )}
      </View>
    </View>
  );
}

function ProfileSummary({
  profile,
  units,
  onEdit,
}: {
  profile: Profile;
  units: Units;
  onEdit: () => void;
}) {
  const { c, isDark } = useTheme();
  const weight =
    units === 'imperial'
      ? `${Math.round(profile.weightKg / 0.45359237)} lb`
      : `${Math.round(profile.weightKg * 10) / 10} kg`;
  const goal = { maintain: 'Maintain', lose: 'Lose', recomp: 'Recomp', gain: 'Gain' }[profile.goal];
  return (
    <View style={[styles.card, styles.summary, inset(c, isDark)]}>
      <View style={styles.flex}>
        <Text style={[styles.eyebrow, { color: c.muted }]}>Runner Profile</Text>
        <Text style={[styles.summaryText, { color: c.text }]}>
          {profile.sex === 'female' ? 'Female' : 'Male'} · {profile.age} · {weight} · Goal: {goal}
        </Text>
      </View>
      <Pressable
        onPress={onEdit}
        hitSlop={12}
        accessibilityRole="button"
        accessibilityLabel="Edit profile"
      >
        <Ionicons name="create-outline" size={20} color={c.muted} />
      </Pressable>
    </View>
  );
}

function Signs() {
  const { c, isDark } = useTheme();
  return (
    <View style={[styles.card, inset(c, isDark)]}>
      <Text style={[styles.eyebrow, { color: c.muted }]}>Signs of Under-Fuelling</Text>
      <Text style={[styles.why, { color: c.muted }]}>
        Missed periods, stress fractures, getting sick often, constant fatigue, stalled
        training. Sound familiar? See a sports doctor.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  switchCard: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  switchText: { flex: 1 },
  switchLabel: TEXT.row,
  switchHint: { ...TEXT.hint, marginTop: 2 },
  sectionTitle: { ...TEXT.heading, marginTop: SPACE.section },
  flex: { flex: 1 },
  intro: { fontSize: 15, fontWeight: '500', lineHeight: 21, marginBottom: 14, paddingHorizontal: 4 },
  card: {
    marginTop: SPACE.cards,
    borderRadius: RADIUS.card,
    paddingHorizontal: SPACE.cardX,
    paddingVertical: SPACE.cardY,
  },
  // The takeover card goes exactly over it, and has the space above it.
  numbersCard: { marginTop: 0, minHeight: TAKEOVER_HEIGHT, justifyContent: 'center' },
  // A card's own quiet label.
  eyebrow: TEXT.label,
  // A lone line in a card, centered like the heading over it.
  empty: { fontSize: 15, fontWeight: '500', lineHeight: 20, textAlign: 'center' },
  kcal: { fontSize: 30, fontWeight: '600', fontVariant: ['tabular-nums'], fontFamily: NUMBERS },
  unit: { fontSize: 13, fontWeight: '600' },
  // Sits in the room kept under the boxes (training's marginBottom), so it
  // doesn't push the card down as it comes and goes.
  useHealth: { position: 'absolute', top: '100%', marginTop: 6, alignSelf: 'center' },
  useHealthLabel: { fontSize: 13, fontWeight: '600', lineHeight: 16 },
  why: { ...TEXT.hint, marginTop: 6 },
  // Plain inside the targets well, set off by a line above.
  notice: {
    marginTop: 14,
    borderTopWidth: LINE,
    paddingTop: 12,
    gap: 6,
  },
  noticeTitle: TEXT.label,
  noticeText: TEXT.hint,
  // Above what follows, so an open dropdown floats over the numbers below.
  // Over the cards below it, for the dropdowns.
  raisedCard: { zIndex: 20 },
  training: { flexDirection: 'row', marginBottom: 20, zIndex: 10 },
  fieldInline: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3 },
  fieldStacked: { alignItems: 'center', gap: 2 },
  crossRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'center', gap: 8 },
  trainingCol: { flex: 1, alignItems: 'center', gap: 10 },
  minutesBox: {
    width: 40,
    height: 34,
    borderRadius: RADIUS.small,
    borderWidth: LINE,
    padding: 0,
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    fontFamily: NUMBERS,
  },
  // The run needs less room than cross-training's two wider boxes.
  trainingLabel: TEXT.label,
  trainingDivider: { width: LINE, marginHorizontal: 8 },
  warnings: { marginTop: 10, gap: 8 },
  warningRow: { flexDirection: 'row', gap: 6, alignItems: 'flex-start' },
  eaWarning: { marginTop: 8 },
  warningText: { ...TEXT.hint, flex: 1 },
  eaRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6, marginTop: 4 },
  eaStatus: { fontSize: 13, fontWeight: '600' },
  healthHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  healthStatus: { ...TEXT.row, marginTop: 6 },
  healthSynced: { marginLeft: 'auto', fontSize: 11, fontWeight: '600' },
  healthActions: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 12 },
  healthPrimary: { height: SIZE.small, paddingHorizontal: 16, borderRadius: RADIUS.field, justifyContent: 'center' },
  healthPrimaryLabel: TEXT.link,
  healthSecondary: {
    height: SIZE.small,
    paddingHorizontal: 16,
    borderRadius: RADIUS.field,
    justifyContent: 'center',
  },
  healthSecondaryLabel: TEXT.link,
  healthStop: { paddingVertical: 8 },
  summary: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  summaryText: { ...TEXT.row, marginTop: 4 },
  sourcesToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    gap: 4,
    marginTop: SPACE.section,
    padding: 6,
  },
  sourcesToggleText: { fontSize: 13, fontWeight: '600' },
  sources: { marginTop: 6, gap: 8 },
  source: TEXT.fine,
  disclaimer: { ...TEXT.fine, textAlign: 'center', marginTop: 18 },
});
