import type { Goal, Profile } from './fueling/model';
import type { Units } from './fueling/profile';
import type { BodyProfile } from './targets/model';
import type { TargetGoal } from './targets/rules';

/**
 * Daily Targets and Runner fueling each keep a profile, but the person is the
 * same: sex, age, weight, body fat, units and the goal are kept the same in
 * both. Saving either one copies those into the other. What's left differs:
 * height, a typical day and pregnancy for Daily Targets; activity outside
 * training, bone stress injuries and periods for Runner fueling. (Daily
 * Targets' typical day counts exercise, Runner fueling's activity leaves it
 * out, so the two aren't shared.)
 */

/**
 * The goal Runner fueling uses for a Daily Targets goal. Every loss rate is
 * Runner fueling's one "lose", which it caps itself (a small deficit on easy
 * and rest days only), and both gain rates are its "gain".
 */
export function runnerGoalFor(goal: TargetGoal): Goal {
  if (goal === 'loseFaster' || goal === 'loseSteady' || goal === 'loseGently') return 'lose';
  if (goal === 'gainLean' || goal === 'gainFaster') return 'gain';
  return goal;
}

/**
 * The Daily Targets goal for a goal chosen in Runner fueling. A rate already
 * picked in Daily Targets stays when it's the same direction.
 */
export function targetGoalFor(goal: Goal, current?: TargetGoal): TargetGoal {
  if (current && runnerGoalFor(current) === goal) return current;
  if (goal === 'lose') return 'loseSteady';
  if (goal === 'gain') return 'gainLean';
  return goal;
}

/** The runner profile with the shared answers from Daily Targets' details. */
export function runnerWithDetails(runner: Profile, details: BodyProfile): Profile {
  return {
    ...runner,
    sex: details.sex,
    age: details.age,
    weightKg: details.weightKg,
    bodyFat: details.bodyFat,
    goal: runnerGoalFor(details.goal),
    // The cycle question is only asked of women.
    cycle: details.sex === 'female' ? runner.cycle : 'notApplicable',
  };
}

/** Daily Targets' details with the shared answers from the runner profile. */
export function detailsWithRunner(details: BodyProfile, runner: Profile): BodyProfile {
  return {
    ...details,
    sex: runner.sex,
    age: runner.age,
    weightKg: runner.weightKg,
    bodyFat: runner.bodyFat,
    goal: targetGoalFor(runner.goal, details.goal),
    pregnant: runner.sex === 'female' && details.pregnant,
  };
}

/**
 * Both profiles brought into line, for someone who filled in both before they
 * were linked. Daily Targets' answers win (they're the newer and include
 * height), except a body fat only the runner profile has, which both keep.
 */
export function reconcile(details: BodyProfile, runner: Profile): { details: BodyProfile; runner: Profile } {
  const merged = details.bodyFat === undefined && runner.bodyFat !== undefined
    ? { ...details, bodyFat: runner.bodyFat }
    : details;
  return { details: merged, runner: runnerWithDetails(runner, merged) };
}

/** Whether the two profiles already agree on everything they share. */
export function profilesAgree(
  details: BodyProfile,
  detailsUnits: Units,
  runner: Profile,
  runnerUnits: Units,
): boolean {
  return (
    details.sex === runner.sex &&
    details.age === runner.age &&
    Math.abs(details.weightKg - runner.weightKg) < 0.01 &&
    (details.bodyFat ?? null) === (runner.bodyFat ?? null) &&
    runnerGoalFor(details.goal) === runner.goal &&
    detailsUnits === runnerUnits
  );
}
