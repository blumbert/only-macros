import { describe, expect, it } from '@jest/globals';

import {
  asDayGoal,
  autoTargets,
  healthDailyLife,
  healthMaintenance,
  manualFor,
  proteinReferenceKg,
  restingKcal,
  weekdayIndex,
  type BodyProfile,
  type ManualTargets,
} from '../model';

// The worked example in the Daily Targets plan: 170 lb, 5'10", 35, some walking.
const man: BodyProfile = {
  sex: 'male',
  age: 35,
  heightCm: 178,
  weightKg: 77,
  activity: 'light',
  goal: 'loseSteady',
  pregnant: false,
};

const smallWoman: BodyProfile = {
  sex: 'female',
  age: 25,
  heightCm: 155,
  weightKg: 50,
  activity: 'sedentary',
  goal: 'maintain',
  pregnant: false,
};

describe('resting energy', () => {
  it('uses Mifflin–St Jeor from height and weight', () => {
    expect(restingKcal(man)).toBeCloseTo(1712.5, 1);
    expect(restingKcal(smallWoman)).toBeCloseTo(500 + 968.75 - 125 - 161, 1);
  });

  it('uses fat-free mass once body fat is known', () => {
    expect(restingKcal({ ...man, bodyFat: 0.2 })).toBeCloseTo(500 + 22 * 61.6, 1);
  });
});

describe('autoTargets', () => {
  it('matches the worked example', () => {
    const t = autoTargets(man);
    expect(t.restingKcal).toBe(1713);
    expect(t.maintenanceKcal).toBe(2355);
    expect(t.changeKcal).toBe(-423);
    expect(t.kcal).toBe(1931);
    expect(t.proteinG).toBe(154);
    expect(t.fatG).toBe(64);
    expect(t.carbsG).toBe(184);
    expect(t.weeklyKg).toBeCloseTo(-0.385, 3);
    expect(t.notes).toEqual([]);
    expect(t.source).toBe('estimate');
  });

  it('adds calories to gain', () => {
    const t = autoTargets({ ...man, goal: 'gainLean' });
    expect(t.changeKcal).toBe(Math.round(0.0025 * 77 * 1100));
    expect(t.kcal).toBeGreaterThan(t.maintenanceKcal);
    expect(t.proteinPerKg).toBe(1.8);
  });

  it('keeps recomp at maintenance with more protein', () => {
    const t = autoTargets({ ...man, goal: 'recomp' });
    expect(t.kcal).toBe(t.maintenanceKcal);
    expect(t.proteinPerKg).toBe(2.0);
  });

  it('never sets a deficit under 18 or while pregnant', () => {
    const minor = autoTargets({ ...man, age: 16 });
    expect(minor.kcal).toBe(minor.maintenanceKcal);
    expect(minor.notes).toContain('minor');

    const pregnant = autoTargets({ ...smallWoman, goal: 'loseSteady', pregnant: true });
    expect(pregnant.kcal).toBe(pregnant.maintenanceKcal);
    expect(pregnant.notes).toContain('pregnant');
  });

  it('stops a deficit at the floor', () => {
    const t = autoTargets({ ...smallWoman, goal: 'loseFaster' });
    expect(t.kcal).toBe(1200);
    expect(t.notes).toContain('floor');
    expect(t.changeKcal).toBe(1200 - t.maintenanceKcal);
  });

  it('works protein out from a reference weight for a high body weight', () => {
    const big: BodyProfile = { ...man, weightKg: 120, heightCm: 175 };
    expect(proteinReferenceKg(big)).toBeCloseTo(25 * 1.75 ** 2, 2);
    expect(autoTargets(big).proteinG).toBe(Math.round(2.0 * 25 * 1.75 ** 2));
    // Never more than the person weighs.
    expect(proteinReferenceKg(man)).toBe(77);
  });

  it('lowers fat toward its floor to keep carbs at 130 g', () => {
    const t = autoTargets({ ...smallWoman, goal: 'loseFaster' });
    expect(t.carbsG).toBe(130);
    expect(t.fatShare).toBeGreaterThanOrEqual(0.2);
    expect(t.fatShare).toBeLessThan(0.3);
    expect(t.notes).not.toContain('lowCarbs');
  });

  it('says so when carbs still come out under 130 g', () => {
    const t = autoTargets(smallWoman, { kcal: 1000, source: 'health' });
    expect(t.carbsG).toBeLessThan(130);
    expect(t.notes).toContain('lowCarbs');
    expect(t.source).toBe('health');
  });

  it('uses a known maintenance instead of the estimate', () => {
    const t = autoTargets({ ...man, goal: 'maintain' }, { kcal: 2600, source: 'health' });
    expect(t.maintenanceKcal).toBe(2600);
    expect(t.kcal).toBe(2600);
  });
});

describe('manual targets', () => {
  const week = [0, 1, 2, 3, 4, 5, 6].map((i) => ({ c: 100 + i, p: 150, f: 60 }));
  const manual: ManualTargets = { byWeekday: true, every: { c: 200, p: 150, f: 60 }, week };

  it('picks the day of the week, Monday first', () => {
    expect(weekdayIndex('2026-12-07')).toBe(0); // a Monday
    expect(weekdayIndex('2026-12-13')).toBe(6); // a Sunday
    expect(manualFor(manual, '2026-12-07').c).toBe(100);
    expect(manualFor(manual, '2026-12-13').c).toBe(106);
  });

  it('uses the one set for every day otherwise', () => {
    expect(manualFor({ ...manual, byWeekday: false }, '2026-12-07').c).toBe(200);
  });

  it('adds up calories from the grams', () => {
    expect(asDayGoal({ c: 200, p: 150, f: 60 })).toEqual({ c: 200, p: 150, f: 60, kcal: 1940 });
  });
});

describe('healthMaintenance', () => {
  it('needs at least 4 days', () => {
    expect(healthMaintenance([{ resting: 1700, active: 500 }], 1600)).toBeNull();
  });

  it('adds 80% of average active energy to average resting energy', () => {
    const days = [
      { resting: 1700, active: 400 },
      { resting: 1700, active: 600 },
      { resting: 1700, active: 500 },
      { resting: 1700, active: 500 },
      {},
    ];
    expect(healthMaintenance(days, 1600)).toEqual({ kcal: 2100, days: 4, restingFromHealth: true });
  });

  it('fills in resting energy when the device only writes active energy', () => {
    const days = [{ active: 500 }, { active: 500 }, { active: 500 }, { active: 500 }];
    expect(healthMaintenance(days, 1600)).toEqual({ kcal: 2000, days: 4, restingFromHealth: false });
  });
});

describe('healthDailyLife', () => {
  it('takes the runs and cross-training out of active energy first', () => {
    const days = [1, 2, 3, 4].map(() => ({ resting: 1700, active: 1100, workouts: 600 }));
    // 1700 + 0.8 × (1100 − 600)
    expect(healthDailyLife(days, 1600)?.kcal).toBe(2100);
    expect(healthMaintenance(days, 1600)?.kcal).toBe(1700 + 880);
  });

  it('never counts negative active energy', () => {
    const days = [1, 2, 3, 4].map(() => ({ resting: 1700, active: 300, workouts: 500 }));
    expect(healthDailyLife(days, 1600)?.kcal).toBe(1700);
  });
});
