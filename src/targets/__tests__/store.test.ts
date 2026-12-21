import { describe, expect, it } from '@jest/globals';

import { EMPTY_TARGETS, effectiveProfile, energyWindow, sanitizeTargets, targetsForDay, targetsHealthEnergy, type TargetsState } from '../store';

const profile = {
  sex: 'male' as const,
  age: 35,
  heightCm: 178,
  weightKg: 77,
  activity: 'light' as const,
  goal: 'loseSteady' as const,
  pregnant: false,
};

const today = '2026-12-02';
const now = new Date(2026, 11, 2, 12).getTime();

describe('targets store', () => {
  it('drops anything it doesn’t recognise', () => {
    expect(sanitizeTargets(null)).toEqual(EMPTY_TARGETS);
    const s = sanitizeTargets({ mode: 'auto', profile: { ...profile, age: 'x' } });
    expect(s.mode).toBeNull();
    expect(s.profile).toBeNull();
  });

  it('shows targets on the main screen unless switched off', () => {
    expect(EMPTY_TARGETS.onMain).toBe(true);
    expect(sanitizeTargets({ mode: 'auto', profile }).onMain).toBe(true);
    expect(sanitizeTargets({ mode: 'auto', profile, onMain: false }).onMain).toBe(false);
  });

  it('keeps a valid auto setup and its Health settings', () => {
    const s = sanitizeTargets({
      mode: 'auto',
      profile,
      onMain: true,
      health: { forTargets: true, days: { [today]: { resting: 1700, active: 500 } }, weight: { kg: 76, at: now } },
    });
    expect(s.mode).toBe('auto');
    expect(s.onMain).toBe(true);
    expect(s.health.forTargets).toBe(true);
    expect(s.health.days[today]).toEqual({ resting: 1700, active: 500 });
  });

  it('lets Runner fueling set targets on its days unless told not to', () => {
    expect(sanitizeTargets({ mode: 'auto', profile }).runnerFirst).toBe(true);
    expect(sanitizeTargets({ mode: 'auto', profile, runnerFirst: false }).runnerFirst).toBe(false);
  });

  it('reads the last 7 finished days, not today', () => {
    const w = energyWindow(today);
    expect(w).toHaveLength(7);
    expect(w[0]).toBe('2026-11-25');
    expect(w[6]).toBe('2026-12-01');
  });

  it('uses a recent weight from Health only when Health is in use', () => {
    const base: TargetsState = {
      ...EMPTY_TARGETS,
      mode: 'auto',
      profile,
      health: { forTargets: false, forRunner: false, days: {}, weight: { kg: 75, at: now - 3600e3 } },
    };
    expect(effectiveProfile(base, now)?.weightKg).toBe(77);
    const on = { ...base, health: { ...base.health, forTargets: true } };
    expect(effectiveProfile(on, now)?.weightKg).toBe(75);
    const stale = { ...on, health: { ...on.health, weight: { kg: 75, at: now - 40 * 24 * 3600e3 } } };
    expect(effectiveProfile(stale, now)?.weightKg).toBe(77);
  });

  it('works out calories from Health once there are enough days', () => {
    const days = Object.fromEntries(energyWindow(today).map((d) => [d, { resting: 1750, active: 500 }]));
    const s: TargetsState = {
      ...EMPTY_TARGETS,
      mode: 'auto',
      profile,
      health: { forTargets: true, forRunner: false, days },
    };
    const energy = targetsHealthEnergy(s, today, true);
    expect(energy?.kcal).toBe(2150);
    expect(targetsHealthEnergy(s, today, false)).toBeNull();
    const goal = targetsForDay(s, today, { kcal: energy!.kcal, source: 'health' });
    // 2150 maintenance less the steady deficit, as grams adding back up.
    expect(goal!.kcal).toBeGreaterThan(1700);
    expect(goal!.kcal).toBeLessThan(1760);
  });
});
