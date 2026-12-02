import type { DayKey } from '../date';
import type { Log } from '../storage';
import { asDayGoal, type DayGoal } from '../targets/model';
import { dayCrossTraining, healthWindow, mergeDayKm, withHealthWeeks } from './healthDays';
import { dayTargets, loggedEnergyAvailability } from './model';
import type { RunnerState } from './profile';
import { RULES } from './rules';
import { checkWeek, planFor, plannedCrossTraining, weekFor, type Week } from './training';

/** A week with any running or cross-training in it. */
function hasTraining(week: Week): boolean {
  return week.km > 0 || (week.xt?.min.some((m) => m > 0) ?? false);
}

/**
 * Today's Runner fueling targets, worked out the way its page works them out,
 * for the main screen. Null when Runner fueling has no plan for today, which
 * is when Daily Targets speaks instead. A plan is a week the runner entered
 * (or one carried on from it) with some running or cross-training in it: a
 * week left at 0 doesn't count, and nor does a week Runner fueling guessed
 * from Apple Health's runs. Null too for a week that isn't finished. Keep in
 * step with RunnerSheet.
 */
export function runnerGoalForToday(
  runner: RunnerState,
  healthAvailable: boolean,
  log: Log,
  today: DayKey,
  /** Everything but training from Apple Health, when Runner fueling uses it. */
  dailyLifeKcal?: number,
): DayGoal | null {
  const profile = runner.profile;
  if (!profile) return null;
  const entered = weekFor(runner.weeks, today);
  if (!entered || !hasTraining(entered.week)) return null;

  const healthConnected = healthAvailable && runner.health.connected;
  const healthDays = healthConnected ? runner.health.days : null;
  const dayKm = mergeDayKm(runner.dayKm, healthDays, today);
  const planned = withHealthWeeks(runner.weeks, healthDays, today);
  const healthXt = healthConnected ? (runner.health.xt ?? {}) : null;
  const xtFor = (day: DayKey) =>
    dayCrossTraining(
      day,
      runner.dayXt,
      healthXt,
      profile.weightKg,
      plannedCrossTraining(planned.weeks, day),
      healthConnected && day < today,
    );

  const plan = planFor(planned.weeks, today, dayKm, today);
  const found = weekFor(planned.weeks, today);
  if (!plan || (found && checkWeek(found.week))) return null;

  const xtKcal: Record<DayKey, number> = {};
  for (const day of healthWindow(today, RULES.loggedEa.lookbackDays)) xtKcal[day] = xtFor(day).kcal;
  const logged = loggedEnergyAvailability(profile, log, planned.weeks, today, dayKm, xtKcal);
  const t = dayTargets(
    profile,
    { type: plan.type, km: plan.km, crossTrainingKcal: xtFor(today).kcal },
    logged?.ea ?? null,
    dailyLifeKcal,
  );
  return asDayGoal({ c: t.carbsG, p: t.proteinG, f: t.fatG });
}
