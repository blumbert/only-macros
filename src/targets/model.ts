import { fromDayKey, type DayKey } from '../date';
import type { Sex } from '../fueling/model';
import { calories, type Totals } from '../storage';
import { TARGET_RULES as R, type ActivityLevel, type TargetGoal } from './rules';

/** Who the targets are for, when the app works them out. */
export type BodyProfile = {
  sex: Sex;
  age: number;
  heightCm: number;
  weightKg: number;
  /** Fraction, e.g. 0.22. Left out, resting energy comes from height and weight instead. */
  bodyFat?: number;
  activity: ActivityLevel;
  goal: TargetGoal;
  /** Pregnant or breastfeeding: no deficit. */
  pregnant: boolean;
};

/** Targets typed in by hand: one set for every day, or one for each day of the week. */
export type ManualTargets = {
  byWeekday: boolean;
  every: Totals;
  /** Monday first, like the training weeks. */
  week: Totals[];
};

/** Why a goal was slowed or set aside. Codes, so the copy lives with the UI. */
export type TargetNote = 'minor' | 'pregnant' | 'floor' | 'lowCarbs';

/** Where the calories to maintain weight came from. */
export type EnergySource = 'estimate' | 'health';

export type AutoTargets = {
  kcal: number;
  restingKcal: number;
  maintenanceKcal: number;
  /** What the goal adds to or takes from maintenance each day, after any guard. */
  changeKcal: number;
  /** Weight change a week at that, in kg (negative while losing). */
  weeklyKg: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  /** Protein's g/kg and the weight it was worked out from. */
  proteinPerKg: number;
  proteinRefKg: number;
  /** Fat's actual share of the day, after any move to keep carbs up. */
  fatShare: number;
  source: EnergySource;
  notes: TargetNote[];
};

/** Monday is 0, like the training weeks. */
export function weekdayIndex(day: DayKey): number {
  return (fromDayKey(day).getDay() + 6) % 7;
}

export function fatFreeMass(p: BodyProfile): number | null {
  return p.bodyFat === undefined ? null : p.weightKg * (1 - p.bodyFat);
}

/** Resting energy: from fat-free mass when body fat is known, else Mifflin–St Jeor. */
export function restingKcal(p: BodyProfile): number {
  const ffm = fatFreeMass(p);
  if (ffm !== null) return R.cunningham.base + R.cunningham.perKgFfm * ffm;
  const m = R.mifflin;
  return m.perKg * p.weightKg + m.perCm * p.heightCm - m.perYear * p.age + m[p.sex];
}

export function estimatedMaintenance(p: BodyProfile): number {
  return restingKcal(p) * R.activity[p.activity];
}

/** The weight protein is worked out from. Never more than the person weighs. */
export function proteinReferenceKg(p: BodyProfile): number {
  const ffm = fatFreeMass(p);
  const ref =
    ffm !== null
      ? ffm / (1 - R.proteinReference.bodyFat[p.sex])
      : R.proteinReference.bmi * (p.heightCm / 100) ** 2;
  return Math.min(p.weightKg, ref);
}

/** The goal's daily change before any guard: kcal a day, + to gain, − to lose. */
export function goalChangeKcal(p: BodyProfile): number {
  return (R.weeklyChange[p.goal] * p.weightKg * R.kcalPerKg) / 7;
}

/**
 * Targets worked out from the profile. `maintenance` replaces the estimate
 * when a better number is known, such as Apple Health's.
 */
export function autoTargets(
  p: BodyProfile,
  maintenance?: { kcal: number; source: EnergySource },
): AutoTargets {
  const resting = restingKcal(p);
  const maintain = maintenance?.kcal ?? resting * R.activity[p.activity];
  const notes: TargetNote[] = [];

  let change = goalChangeKcal(p);
  if (change < 0 && p.age < R.minorAge) {
    change = 0;
    notes.push('minor');
  }
  if (change < 0 && p.pregnant) {
    change = 0;
    notes.push('pregnant');
  }

  let kcal = maintain + change;
  // A deficit never goes below the floor, or below resting energy; if
  // maintenance itself is under that, the day is just maintenance.
  const floor = Math.max(R.kcalFloor[p.sex], resting);
  if (change < 0 && kcal < floor) {
    kcal = Math.min(maintain, floor);
    change = kcal - maintain;
    notes.push('floor');
  }

  const proteinRefKg = proteinReferenceKg(p);
  const proteinPerKg = R.protein[p.goal];
  const proteinG = proteinRefKg * proteinPerKg;
  let fatKcal = R.fatShare.pick * kcal;
  let carbsG = (kcal - proteinG * 4 - fatKcal) / 4;

  // Too few carbs: fat comes down toward its floor to make room, and if that
  // isn't enough the page says so.
  if (carbsG < R.carbsMinG) {
    const fatForCarbs = kcal - proteinG * 4 - R.carbsMinG * 4;
    fatKcal = Math.max(fatForCarbs, R.fatShare.min * kcal);
    carbsG = Math.max((kcal - proteinG * 4 - fatKcal) / 4, 0);
    if (carbsG < R.carbsMinG - 0.5) notes.push('lowCarbs');
  }

  return {
    kcal: Math.round(kcal),
    restingKcal: Math.round(resting),
    maintenanceKcal: Math.round(maintain),
    changeKcal: Math.round(change),
    weeklyKg: (change * 7) / R.kcalPerKg,
    proteinG: Math.round(proteinG),
    carbsG: Math.round(carbsG),
    fatG: Math.round(fatKcal / 9),
    proteinPerKg,
    proteinRefKg,
    fatShare: kcal > 0 ? fatKcal / kcal : 0,
    source: maintenance?.source ?? 'estimate',
    notes,
  };
}

/** The grams typed in for a day. */
export function manualFor(m: ManualTargets, day: DayKey): Totals {
  return m.byWeekday ? (m.week[weekdayIndex(day)] ?? m.every) : m.every;
}

export type DayGoal = Totals & { kcal: number };

/** A day's targets as the screens show them: grams and the calories they add up to. */
export function asDayGoal(t: Totals): DayGoal {
  const g = { c: Math.round(t.c), p: Math.round(t.p), f: Math.round(t.f) };
  return { ...g, kcal: Math.round(calories(g)) };
}

/**
 * One day of Apple Health energy. Any can be missing. `workouts` is the active
 * energy of the runs and cross-training in it, which Runner fueling counts on
 * its own.
 */
export type HealthEnergyDay = { resting?: number; active?: number; workouts?: number };

export type HealthEnergy = { kcal: number; days: number; restingFromHealth: boolean };

function fromHealth(days: HealthEnergyDay[], estimatedResting: number, withoutWorkouts: boolean): HealthEnergy | null {
  const used = days.filter((d) => (d.resting ?? 0) > 0 || (d.active ?? 0) > 0);
  if (used.length < R.health.minDays) return null;
  const withResting = used.filter((d) => (d.resting ?? 0) > 0);
  const restingFromHealth = withResting.length >= R.health.minDays;
  const resting = restingFromHealth
    ? withResting.reduce((s, d) => s + (d.resting ?? 0), 0) / withResting.length
    : estimatedResting;
  const activeOf = (d: HealthEnergyDay) =>
    Math.max((d.active ?? 0) - (withoutWorkouts ? (d.workouts ?? 0) : 0), 0);
  const active = used.reduce((s, d) => s + activeOf(d), 0) / used.length;
  return { kcal: Math.round(resting + R.health.activeShare * active), days: used.length, restingFromHealth };
}

/**
 * Calories to maintain weight from Apple Health: average resting energy plus a
 * share of average active energy, over the finished days given. Days with
 * nothing recorded are skipped. A device that writes only active energy gets
 * the estimated resting energy. Too few days and it says nothing.
 */
export function healthMaintenance(days: HealthEnergyDay[], estimatedResting: number): HealthEnergy | null {
  return fromHealth(days, estimatedResting, false);
}

/**
 * Runner fueling's daily life from Apple Health: the same, with the runs and
 * cross-training taken out of active energy first, since Runner fueling adds
 * each day's training on top.
 */
export function healthDailyLife(days: HealthEnergyDay[], estimatedResting: number): HealthEnergy | null {
  return fromHealth(days, estimatedResting, true);
}
