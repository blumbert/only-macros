import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useRef, useState } from 'react';

import type { DayKey } from '../date';
import type { Units } from '../fueling/profile';
import type { Totals } from '../storage';
import {
  asDayGoal,
  autoTargets,
  manualFor,
  type BodyProfile,
  type DayGoal,
  type EnergySource,
  type ManualTargets,
} from './model';
import type { ActivityLevel, TargetGoal } from './rules';

export type TargetsMode = 'auto' | 'manual';

export type TargetsState = {
  /** How targets are set; null until the person has set them up. */
  mode: TargetsMode | null;
  profile: BodyProfile | null;
  manual: ManualTargets | null;
  units: Units;
  /** Show the day's targets on the main screen. */
  onMain: boolean;
};

const STORAGE_KEY = 'macrotracker.targets.v1';

export const EMPTY_TARGETS: TargetsState = {
  mode: null,
  profile: null,
  manual: null,
  units: 'imperial',
  onMain: false,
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
    onMain: r.onMain === true,
  };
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
  if (state.mode === 'auto' && state.profile) {
    const t = autoTargets(state.profile, maintenance);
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
  const setManual = useCallback(
    (manual: ManualTargets) => update((prev) => ({ ...prev, mode: 'manual', manual })),
    [update],
  );
  const setOnMain = useCallback((onMain: boolean) => update((prev) => ({ ...prev, onMain })), [update]);

  return { ...state, hydrated, setAuto, setManual, setOnMain };
}
