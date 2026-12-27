import { addDays, type DayKey } from '../date';
import type { Log } from '../storage';
import { asDayGoal, type DayGoal } from '../targets/model';
import { dayCrossTraining, healthWindow, mergeDayKm, withHealthWeeks, withLastWeek } from './healthDays';
import { dayTargets, loggedEnergyAvailability } from './model';
import type { RunnerState } from './profile';
import { RULES } from './rules';
import { planFor, plannedCrossTraining, steadyWeeks, weekFor, weekKey, type Week, type Weeks } from './training';

/**
 * Runs in the last 7 days it takes for Runner fueling to set the day's targets
 * over Daily Targets: fewer, and it's not a running week worth fueling for.
 */
export const RUNS_TO_SET_TARGETS = 3;

/** A week with any running or cross-training in it. */
function hasTraining(week: Week): boolean {
  return week.km > 0 || (week.xt?.min.some((m) => m > 0) ?? false);
}

/** The weeks and distances Runner fueling's page plans from. Keep in step with RunnerSheet. */
function plannedFor(runner: RunnerState, healthAvailable: boolean, today: DayKey) {
  const healthConnected = healthAvailable && runner.health.connected;
  const healthDays = healthConnected ? runner.health.days : null;
  const dayKm = mergeDayKm(runner.dayKm, healthDays, today);
  const healthXt = healthConnected ? (runner.health.xt ?? {}) : null;
  const weightKg = runner.profile?.weightKg ?? 0;
  const xtFrom = (weeks: Weeks) => (day: DayKey) =>
    dayCrossTraining(
      day,
      runner.dayXt,
      healthXt,
      weightKg,
      plannedCrossTraining(weeks, day),
      healthConnected && day < today,
    );
  // This week, if not entered, starts from last week as it was run.
  const fromHealth = withHealthWeeks(runner.weeks, healthDays, today);
  const planned = withLastWeek(fromHealth, runner.weeks, today, dayKm, xtFrom(fromHealth.weeks));
  return { weeks: planned.weeks, dayKm, xtFor: xtFrom(planned.weeks) };
}

/**
 * Runs in the 7 days up to `day` (today, or an earlier one) as the app knows
 * them: each past day's distance as the page shows it (set by hand, from Apple
 * Health, else the plan's), and today only once a run is in.
 */
export function recentRuns(
  runner: RunnerState,
  healthAvailable: boolean,
  today: DayKey,
  day: DayKey = today,
): number {
  if (!runner.profile) return 0;
  const { weeks, dayKm } = plannedFor(runner, healthAvailable, today);
  let runs = 0;
  for (let back = 0; back < 7; back++) {
    const d = addDays(day, -back);
    const km = d === today ? dayKm[d] : (planFor(weeks, d, dayKm, today)?.km ?? dayKm[d]);
    if ((km ?? 0) > 0) runs++;
  }
  return runs;
}

/**
 * Whether it's a running week on `day` (today, or an earlier one), for Runner
 * fueling to set the day's targets over Daily Targets: at least 3 runs in the
 * last 7 days, or its week entered in the Weekly Plan with some running or
 * cross-training in it.
 */
export function runningWeek(
  runner: RunnerState,
  healthAvailable: boolean,
  today: DayKey,
  day: DayKey = today,
): boolean {
  const entered = runner.weeks[weekKey(day)];
  if (entered && hasTraining(entered)) return true;
  return recentRuns(runner, healthAvailable, today, day) >= RUNS_TO_SET_TARGETS;
}

/**
 * One day's Runner fueling targets, today's or an earlier day's, worked out the
 * way its page works them out, for the main screen: whatever the page shows for
 * that day, a week guessed from Apple Health's runs included, since those are the runner's numbers, and a
 * half-entered week counted as the page counts it (steadyWeeks). Null with
 * no profile or no week at all, or when the week has no running or
 * cross-training in it, which is when Daily Targets speaks instead. Keep in
 * step with RunnerSheet.
 */
export function runnerGoalForDay(
  runner: RunnerState,
  healthAvailable: boolean,
  log: Log,
  today: DayKey,
  day: DayKey,
  /** Everything but training from Apple Health, when Runner fueling uses it. */
  dailyLifeKcal?: number,
): DayGoal | null {
  const profile = runner.profile;
  if (!profile) return null;
  const planned = plannedFor(runner, healthAvailable, today);
  const { dayKm, xtFor } = planned;

  const weeks = steadyWeeks(planned.weeks, day);
  const found = weekFor(weeks, day);
  if (!found || !hasTraining(found.week)) return null;
  const plan = planFor(weeks, day, dayKm, today);
  if (!plan) return null;

  const xtKcal: Record<DayKey, number> = {};
  for (const d of healthWindow(today, RULES.loggedEa.lookbackDays)) xtKcal[d] = xtFor(d).kcal;
  const logged = loggedEnergyAvailability(profile, log, weeks, today, dayKm, xtKcal);
  const t = dayTargets(
    profile,
    { type: plan.type, km: plan.km, crossTrainingKcal: xtFor(day).kcal },
    logged?.ea ?? null,
    dailyLifeKcal,
  );
  return asDayGoal({ c: t.carbsG, p: t.proteinG, f: t.fatG });
}
