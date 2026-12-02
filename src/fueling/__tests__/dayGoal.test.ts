import { describe, expect, it } from '@jest/globals';

import { runnerGoalForToday } from '../dayGoal';
import type { Profile } from '../model';
import type { RunnerState } from '../profile';
import type { Week } from '../training';

const profile: Profile = {
  sex: 'male',
  age: 32,
  weightKg: 72,
  lifestyle: 'desk',
  goal: 'maintain',
  bone: 'none',
  boneLongLayoff: false,
  cycle: 'notApplicable',
};

// A Wednesday; its week starts Monday 2026-12-07.
const today = '2026-12-09';
const monday = '2026-12-07';

const runner = (over: Partial<RunnerState> = {}): RunnerState => ({
  profile,
  units: 'imperial',
  weeks: {},
  dayKm: {},
  dayXt: {},
  health: { connected: false, days: {} },
  ...over,
});

const trainingWeek: Week = {
  km: 50,
  longRunKm: 18,
  days: ['rest', 'easy', 'workout', 'easy', 'easy', 'long', 'easy'],
};
const zeroWeek: Week = { km: 0, longRunKm: 0, days: Array(7).fill('easy') };

// Runs in Apple Health over the last week, enough for Runner fueling to guess a week.
const healthRuns = { '2026-12-02': 8, '2026-12-04': 10, '2026-12-06': 16, '2026-12-08': 6 };

describe('runnerGoalForToday', () => {
  it('gives targets for a week the runner entered', () => {
    expect(runnerGoalForToday(runner({ weeks: { [monday]: trainingWeek } }), true, {}, today)).not.toBeNull();
  });

  it('counts a week carried on from an earlier entry', () => {
    expect(runnerGoalForToday(runner({ weeks: { '2026-11-23': trainingWeek } }), true, {}, today)).not.toBeNull();
  });

  it('counts a week of cross-training with no running', () => {
    const xt = { min: [0, 0, 45, 0, 0, 0, 0], effort: Array(7).fill(5) };
    expect(runnerGoalForToday(runner({ weeks: { [monday]: { ...zeroWeek, xt } } }), true, {}, today)).not.toBeNull();
  });

  it('says nothing without a profile or any week', () => {
    expect(runnerGoalForToday(runner({ profile: null, weeks: { [monday]: trainingWeek } }), true, {}, today)).toBeNull();
    expect(runnerGoalForToday(runner(), true, {}, today)).toBeNull();
  });

  it('says nothing for a week left at 0', () => {
    expect(runnerGoalForToday(runner({ weeks: { [monday]: zeroWeek } }), true, {}, today)).toBeNull();
  });

  it("doesn't count a week guessed from Apple Health as a plan", () => {
    const health = { connected: true, days: healthRuns };
    expect(runnerGoalForToday(runner({ health }), true, {}, today)).toBeNull();
    expect(runnerGoalForToday(runner({ health, weeks: { [monday]: zeroWeek } }), true, {}, today)).toBeNull();
  });
});
