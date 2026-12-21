import { addDays, fromDayKey, toDayKey, type DayKey } from '../date';
import type { DayType } from './rules';

/**
 * One week of training, Monday to Sunday, the way most runners plan, with
 * the weekend's long run closing it out. Distances
 * are stored in km whatever unit the runner types in, so the model never has
 * to care which one they use.
 */
export type Week = {
  km: number;
  longRunKm: number;
  /** Index 0 is Monday. Anything not marked is an easy day. */
  days: DayType[];
  /**
   * Cross-training planned for the week, on top of whatever running each day
   * has: minutes and a 1–10 effort for each day (index 0 is Monday; 0
   * minutes for none).
   */
  xt?: WeekXt;
};

export type WeekXt = { min: number[]; effort: number[] };

export type Weeks = Record<DayKey, Week>;

export const KM_PER_MI = 1.609344;

export const EMPTY_WEEK: Week = {
  km: 0,
  longRunKm: 0,
  days: ['easy', 'easy', 'easy', 'easy', 'easy', 'easy', 'easy'],
};

/** Where `day` falls in its training week: 0 for Monday to 6 for Sunday. */
export function dayIndex(day: DayKey): number {
  return (fromDayKey(day).getDay() + 6) % 7;
}

/** The Monday that starts the week `day` falls in. */
export function weekKey(day: DayKey): DayKey {
  return addDays(day, -dayIndex(day));
}

/**
 * A week saved before weeks started on Monday: keyed by its Sunday, with
 * Sunday first. It becomes the Monday-to-Sunday week starting the next day,
 * each weekday keeping what it was (so the Sunday moves to the end): runners
 * repeat the same pattern week to week, so that's the week they meant.
 */
export function fromSundayWeek(key: DayKey, week: Week): { key: DayKey; week: Week } {
  const turn = <T>(a: T[]): T[] => [...a.slice(1), a[0]];
  const moved: Week = { ...week, days: turn(week.days) };
  if (week.xt) moved.xt = { min: turn(week.xt.min), effort: turn(week.xt.effort) };
  return { key: addDays(key, 1), week: moved };
}

/**
 * Tap a day chip in one of the rows. Tapping a day that's already that type
 * turns it back into an easy day; otherwise it becomes that type, which takes
 * it out of whichever row it was in. There's only ever one long run.
 */
export function setDayType(days: DayType[], index: number, type: Exclude<DayType, 'easy'>) {
  const next = days.slice();
  if (next[index] === type) {
    next[index] = 'easy';
    return next;
  }
  if (type === 'long') {
    for (let i = 0; i < next.length; i++) if (next[i] === 'long') next[i] = 'easy';
  }
  next[index] = type;
  return next;
}

export type WeekProblem = 'longRunOverWeek' | 'longRunMissing';

export function checkWeek(week: Week): WeekProblem | null {
  if (!week.days.includes('long')) return null;
  if (week.longRunKm <= 0) return 'longRunMissing';
  if (week.longRunKm > week.km) return 'longRunOverWeek';
  return null;
}

/** Distances the runner set for single days, in km, keyed by date. */
export type DayKm = Record<DayKey, number>;

/**
 * Kilometres for each day of the week. The long run is whatever was entered —
 * its share of the week ranges from a third for a recreational runner to under
 * a fifth for an elite, so it can't be guessed — and the rest of the mileage is
 * split evenly across the remaining running days.
 *
 * `set` holds distances the runner gave for single days (by weekday index), and
 * `firstOpen` is the first day that hasn't happened yet. A day the runner set
 * is that distance, wherever it falls. Days before `firstOpen` that weren't set
 * are assumed to have gone to plan. From `firstOpen` on, whatever is left of
 * the week is split across the easy and workout days still to come, so running
 * long early in the week shortens the days after it and missing a day lengthens
 * them.
 */
export function dailyKm(week: Week, set: (number | undefined)[] = [], firstOpen = 0): number[] {
  const hasLong = week.days.includes('long');
  const longKm = hasLong ? Math.min(Math.max(week.longRunKm, 0), week.km) : 0;
  const others = week.days.filter((t) => t === 'easy' || t === 'workout').length;
  const each = others ? Math.max(week.km - longKm, 0) / others : 0;
  const planned = week.days.map((t) => (t === 'rest' ? 0 : t === 'long' ? longKm : each));

  // Each day is either pinned (set, already past, or a rest or long run day)
  // or open, and open days share whatever the pinned ones leave.
  const pinned = week.days.map((t, i) =>
    set[i] !== undefined
      ? set[i]
      : i < firstOpen || (t !== 'easy' && t !== 'workout')
        ? planned[i]
        : null,
  );
  const open = pinned.filter((km) => km === null).length;
  const used = pinned.reduce<number>((sum, km) => sum + (km ?? 0), 0);
  const share = open ? Math.max(week.km - used, 0) / open : 0;
  return pinned.map((km) => km ?? share);
}

/**
 * The week covering `day`. A week with no entry reuses the most recent earlier
 * one — runners repeat weeks far more often than they change them — and says
 * so, so the page can show "same as last week". Nothing before it at all means
 * there's no plan to go on yet.
 */
export function weekFor(weeks: Weeks, day: DayKey): { week: Week; key: DayKey; carried: boolean } | null {
  const key = weekKey(day);
  if (weeks[key]) return { week: weeks[key], key, carried: false };
  const earlier = Object.keys(weeks)
    .filter((k) => k < key)
    .sort();
  const last = earlier[earlier.length - 1];
  return last ? { week: weeks[last], key: last, carried: true } : null;
}

/** The cross-training a day's week plans for it, if any. */
export function plannedCrossTraining(
  weeks: Weeks,
  day: DayKey,
): { min: number; effort: number } | null {
  const xt = weekFor(weeks, day)?.week.xt;
  const i = dayIndex(day);
  const min = xt?.min[i] ?? 0;
  return xt && min > 0 ? { min, effort: xt.effort[i] } : null;
}

/**
 * Day type and distance for one calendar day, from whichever week covers it.
 * `dayKm` are distances set for single days; `today` decides which days of the
 * week are still to come, and so share what's left of it. Without `today`,
 * every day counts as still to come.
 *
 * `set` says the distance is one the runner set for this day, rather than the
 * plan's.
 */
export function planFor(
  weeks: Weeks,
  day: DayKey,
  dayKm: DayKm = {},
  today?: DayKey,
): { type: DayType; km: number; set: boolean } | null {
  const found = weekFor(weeks, day);
  if (!found) return null;
  // Set distances belong to the dates they were set on, not to the week the
  // plan was carried from.
  const start = weekKey(day);
  const set = Array.from({ length: 7 }, (_, i) => dayKm[addDays(start, i)]);
  const firstOpen = !today
    ? 0
    : start < weekKey(today)
      ? 7
      : start > weekKey(today)
        ? 0
        : dayIndex(today);
  const index = dayIndex(day);
  const km = dailyKm(found.week, set, firstOpen)[index];
  return {
    // A day with no running is a rest day whatever the plan called it: a long
    // run set to 0 would otherwise keep its 8 g/kg of carbs with nothing to
    // pay for them, and squeeze fat out of the day entirely.
    type: km > 0 ? found.week.days[index] : 'rest',
    km,
    set: set[index] !== undefined,
  };
}

/**
 * The weeks with `day`'s week made whole while it's half entered (a long run
 * marked with no distance yet, or one longer than the week): the long run
 * counts as an easy day for now, so targets stay put as the week is filled in.
 */
export function steadyWeeks(weeks: Weeks, day: DayKey): Weeks {
  const found = weekFor(weeks, day);
  if (!found || !checkWeek(found.week)) return weeks;
  const days = found.week.days.map((t): DayType => (t === 'long' ? 'easy' : t));
  return { ...weeks, [found.key]: { ...found.week, days } };
}
