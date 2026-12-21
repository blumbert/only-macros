import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useRef, useState } from 'react';

import { addDays, isDayKey, type DayKey } from '../date';
import type { Units } from '../fueling/profile';
import type { Totals } from '../storage';
import {
  asDayGoal,
  autoTargets,
  manualFor,
  type BodyProfile,
  type DayGoal,
  healthDailyLife,
  healthMaintenance,
  restingKcal,
  type EnergySource,
  type HealthEnergy,
  type HealthEnergyDay,
  type ManualTargets,
} from './model';
import { TARGET_RULES, type ActivityLevel, type TargetGoal } from './rules';

export type TargetsMode = 'auto' | 'manual';

export type TargetsState = {
  /** How targets are set; null until the person has set them up. */
  mode: TargetsMode | null;
  profile: BodyProfile | null;
  manual: ManualTargets | null;
  units: Units;
  /** Show the day's targets on the main screen. */
  onMain: boolean;
  /**
   * Runner fueling sets the day's targets on days it has a plan for (the
   * default). Off, Daily Targets does every day.
   */
  runnerFirst: boolean;
  health: HealthEnergyState;
};

/**
 * Apple Health's calories burned and weight, and where they're used: for
 * Daily Targets' calories, and as Runner fueling's daily life. Kept here for
 * both, so Runner fueling's option works without Daily Targets.
 */
export type HealthEnergyState = {
  forTargets: boolean;
  forRunner: boolean;
  /** Each finished day's energy from the last sync. */
  days: Record<DayKey, HealthEnergyDay>;
  weight?: { kg: number; at: number };
  syncedAt?: number;
};

/** Keeps the last few weeks of Health days, so storage doesn't grow forever. */
const recent = (days: Record<DayKey, HealthEnergyDay>) =>
  Object.fromEntries(Object.entries(days).sort(([a], [b]) => (a < b ? -1 : 1)).slice(-28));

/** A weight from Health older than this isn't used in place of the one typed in. */
const WEIGHT_FRESH_MS = 30 * 24 * 3600e3;

const STORAGE_KEY = 'macrotracker.targets.v1';

export const EMPTY_TARGETS: TargetsState = {
  mode: null,
  profile: null,
  manual: null,
  units: 'imperial',
  // On by default: targets show under the day's totals once they're set.
  onMain: true,
  runnerFirst: true,
  health: { forTargets: false, forRunner: false, days: {} },
};

const ACTIVITY: readonly ActivityLevel[] = ['sedentary', 'light', 'moderate', 'active', 'veryActive'];
const GOALS: readonly TargetGoal[] = [
  'loseFaster',
  'loseSteady',
  'loseGently',
  'maintain',
  'recomp',
  'gainLean',
  'gainFaster',
];

const num = (v: unknown, min: number, max: number): number | null => {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
};

function sanitizeProfile(raw: unknown): BodyProfile | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const sex = r.sex === 'male' || r.sex === 'female' ? r.sex : null;
  const age = num(r.age, 10, 100);
  const heightCm = num(r.heightCm, 100, 250);
  const weightKg = num(r.weightKg, 25, 300);
  const bodyFat = num(r.bodyFat, 0.03, 0.6);
  const activity = ACTIVITY.includes(r.activity as ActivityLevel) ? (r.activity as ActivityLevel) : null;
  const goal = GOALS.includes(r.goal as TargetGoal) ? (r.goal as TargetGoal) : null;
  if (!sex || age === null || heightCm === null || weightKg === null || !activity || !goal) return null;
  return {
    sex,
    age: Math.round(age),
    heightCm,
    weightKg,
    ...(bodyFat !== null ? { bodyFat } : {}),
    activity,
    goal,
    pregnant: sex === 'female' && r.pregnant === true,
  };
}

function sanitizeTotals(raw: unknown): Totals | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const c = num(r.c, 0, 2000);
  const p = num(r.p, 0, 2000);
  const f = num(r.f, 0, 2000);
  return c === null || p === null || f === null ? null : { c, p, f };
}

function sanitizeManual(raw: unknown): ManualTargets | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const every = sanitizeTotals(r.every);
  if (!every) return null;
  const week = Array.isArray(r.week) ? r.week.map(sanitizeTotals) : [];
  return {
    byWeekday: r.byWeekday === true,
    every,
    // Seven days, Monday first; anything missing takes the every-day set.
    week: Array.from({ length: 7 }, (_, i) => week[i] ?? every),
  };
}

function sanitizeHealth(raw: unknown): HealthEnergyState {
  const r = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const days: Record<DayKey, HealthEnergyDay> = {};
  if (r.days && typeof r.days === 'object') {
    for (const [k, v] of Object.entries(r.days as Record<string, unknown>)) {
      if (!isDayKey(k) || !v || typeof v !== 'object') continue;
      const d = v as Record<string, unknown>;
      const day: HealthEnergyDay = {};
      const resting = num(d.resting, 0, 10000);
      const active = num(d.active, 0, 15000);
      const workouts = num(d.workouts, 0, 15000);
      if (resting) day.resting = resting;
      if (active) day.active = active;
      if (workouts) day.workouts = workouts;
      days[k] = day;
    }
  }
  const w = r.weight && typeof r.weight === 'object' ? (r.weight as Record<string, unknown>) : null;
  const kg = w ? num(w.kg, 25, 300) : null;
  const at = w ? num(w.at, 1, Number.MAX_SAFE_INTEGER) : null;
  const syncedAt = num(r.syncedAt, 1, Number.MAX_SAFE_INTEGER);
  return {
    forTargets: r.forTargets === true,
    forRunner: r.forRunner === true,
    days,
    ...(kg !== null && at !== null ? { weight: { kg, at } } : {}),
    ...(syncedAt !== null ? { syncedAt } : {}),
  };
}

export function sanitizeTargets(raw: unknown): TargetsState {
  if (!raw || typeof raw !== 'object') return EMPTY_TARGETS;
  const r = raw as Record<string, unknown>;
  const profile = sanitizeProfile(r.profile);
  const manual = sanitizeManual(r.manual);
  const mode: TargetsMode | null =
    r.mode === 'auto' && profile ? 'auto' : r.mode === 'manual' && manual ? 'manual' : null;
  return {
    mode,
    profile,
    manual,
    units: r.units === 'metric' ? 'metric' : 'imperial',
    onMain: r.onMain !== false,
    runnerFirst: r.runnerFirst !== false,
    health: sanitizeHealth(r.health),
  };
}

/** The finished days Health's averages read: the last week, not today. */
export function energyWindow(today: DayKey): DayKey[] {
  return Array.from({ length: TARGET_RULES.health.lookbackDays }, (_, i) =>
    addDays(today, i - TARGET_RULES.health.lookbackDays),
  );
}

const windowDays = (h: HealthEnergyState, today: DayKey) => energyWindow(today).map((d) => h.days[d] ?? {});

/**
 * The profile the targets are worked out from: the one typed in, with Apple
 * Health's weight when it's in use and recent.
 */
export function effectiveProfile(state: TargetsState, now: number = Date.now()): BodyProfile | null {
  const p = state.profile;
  if (!p) return null;
  const w = state.health.weight;
  return state.health.forTargets && w && now - w.at < WEIGHT_FRESH_MS ? { ...p, weightKg: w.kg } : p;
}

/** Daily Targets' maintenance from Health, when it's in use and has enough days. */
export function targetsHealthEnergy(state: TargetsState, today: DayKey, readable: boolean): HealthEnergy | null {
  const p = effectiveProfile(state);
  if (!readable || !state.health.forTargets || !p) return null;
  return healthMaintenance(windowDays(state.health, today), restingKcal(p));
}

/** Runner fueling's daily life from Health, when it's in use and has enough days. */
export function runnerHealthEnergy(
  state: TargetsState,
  today: DayKey,
  readable: boolean,
  runnerResting: number,
): HealthEnergy | null {
  if (!readable || !state.health.forRunner) return null;
  return healthDailyLife(windowDays(state.health, today), runnerResting);
}

/**
 * A day's targets, or null when they haven't been set up. `maintenance`
 * replaces the estimate in auto mode when a better number is known.
 */
export function targetsForDay(
  state: TargetsState,
  day: DayKey,
  maintenance?: { kcal: number; source: EnergySource },
): DayGoal | null {
  if (state.mode === 'manual' && state.manual) return asDayGoal(manualFor(state.manual, day));
  const profile = effectiveProfile(state);
  if (state.mode === 'auto' && profile) {
    const t = autoTargets(profile, maintenance);
    return asDayGoal({ c: t.carbsG, p: t.proteinG, f: t.fatG });
  }
  return null;
}

async function load(): Promise<TargetsState> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    return raw ? sanitizeTargets(JSON.parse(raw)) : EMPTY_TARGETS;
  } catch {
    return EMPTY_TARGETS;
  }
}

async function save(state: TargetsState): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Like the log: storage failing shouldn't take the page down.
  }
}

/**
 * Daily Targets' settings, persisted. Never gates rendering; anything changed
 * before storage answers wins over what was stored.
 */
export function useTargets() {
  const [state, setState] = useState<TargetsState>(EMPTY_TARGETS);
  const [hydrated, setHydrated] = useState(false);
  // Changed before storage answered: what was changed wins.
  const touched = useRef(false);

  useEffect(() => {
    let alive = true;
    void load().then((stored) => {
      if (!alive) return;
      setState((current) => (touched.current ? current : stored));
      setHydrated(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (hydrated) void save(state);
  }, [state, hydrated]);

  const update = useCallback((change: (prev: TargetsState) => TargetsState) => {
    touched.current = true;
    setState(change);
  }, []);

  const setAuto = useCallback(
    (profile: BodyProfile, units: Units) => update((prev) => ({ ...prev, mode: 'auto', profile, units })),
    [update],
  );
  /**
   * The questionnaire's answers from Settings: kept with typed-in targets
   * still in use, and setting targets up from them if nothing was set yet.
   */
  const setDetails = useCallback(
    (profile: BodyProfile, units: Units) =>
      update((prev) => ({ ...prev, mode: prev.mode ?? 'auto', profile, units })),
    [update],
  );
  /** The runner profile's shared answers copied in; how targets are set stays as it is. */
  const linkProfile = useCallback(
    (profile: BodyProfile, units: Units) => update((prev) => ({ ...prev, profile, units })),
    [update],
  );
  const setManual = useCallback(
    (manual: ManualTargets) => update((prev) => ({ ...prev, mode: 'manual', manual })),
    [update],
  );
  const setOnMain = useCallback((onMain: boolean) => update((prev) => ({ ...prev, onMain })), [update]);
  const setRunnerFirst = useCallback(
    (runnerFirst: boolean) => update((prev) => ({ ...prev, runnerFirst })),
    [update],
  );
  const setHealthUse = useCallback(
    (kind: 'forTargets' | 'forRunner', on: boolean) =>
      update((prev) => ({ ...prev, health: { ...prev.health, [kind]: on } })),
    [update],
  );
  const setEnergy = useCallback(
    (days: Record<DayKey, HealthEnergyDay>, weight: { kg: number; at: number } | null) =>
      update((prev) => ({
        ...prev,
        health: {
          ...prev.health,
          days: recent({ ...prev.health.days, ...days }),
          ...(weight ? { weight } : {}),
          syncedAt: Date.now(),
        },
      })),
    [update],
  );

  return {
    ...state,
    hydrated,
    setAuto,
    setDetails,
    linkProfile,
    setManual,
    setOnMain,
    setRunnerFirst,
    setHealthUse,
    setEnergy,
  };
}
