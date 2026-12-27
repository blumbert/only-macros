import { describe, expect, it } from '@jest/globals';

import { recentRuns, runnerGoalForDay, runningWeek } from '../dayGoal';
import type { Profile } from '../model';
import type { RunnerState } from '../profile';
import type { Week } from '../training';
import type { Log } from '../../storage';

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

const runnerGoalForToday = (r: RunnerState, health: boolean, log: Log, now: string) =>
  runnerGoalForDay(r, health, log, now, now);

describe('runnerGoalForDay, an earlier day', () => {
  const planned = runner({ weeks: { [monday]: trainingWeek } });
  const on = (day: string, r = planned) => runnerGoalForDay(r, true, {}, today, day);

  it('goes by what was run that day', () => {
    const ran = (km: number) => on('2026-12-08', { ...planned, dayKm: { '2026-12-08': km } });
    expect(ran(20)!.c).toBeGreaterThan(ran(5)!.c);
  });

  it('leaves today as it was', () => {
    expect(on(today)).toEqual(runnerGoalForToday(planned, true, {}, today));
  });

  it('counts a planned run on the day itself, once it has passed', () => {
    // Three runs a week, entered three weeks ago and carried on since.
    const three: Week = { km: 30, longRunKm: 16, days: ['rest', 'easy', 'rest', 'easy', 'rest', 'long', 'rest'] };
    const r = runner({ weeks: { '2026-11-16': three } });
    for (const day of ['2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06', '2026-12-08']) {
      expect([day, runningWeek(r, false, today, day)]).toEqual([day, true]);
    }
  });

  it('says nothing before there was any week', () => {
    expect(on('2026-11-20')).toBeNull();
  });
});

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

  it('says nothing for a week at 0, so Daily Targets speaks', () => {
    expect(runnerGoalForToday(runner({ weeks: { [monday]: zeroWeek } }), true, {}, today)).toBeNull();
    expect(runnerGoalForToday(runner({ weeks: { '2026-11-30': zeroWeek } }), true, {}, today)).toBeNull();
  });

  it('counts a week guessed from Apple Health, as the page does', () => {
    const health = { connected: true, days: healthRuns };
    expect(runnerGoalForToday(runner({ health }), true, {}, today)).not.toBeNull();
    expect(runnerGoalForToday(runner({ health, weeks: { [monday]: zeroWeek } }), true, {}, today)).not.toBeNull();
  });

  it('says nothing with Apple Health off and no week entered', () => {
    expect(runnerGoalForToday(runner({ health: { connected: true, days: healthRuns } }), false, {}, today)).toBeNull();
  });
});

describe('runningWeek', () => {
  it('is a running week with this week entered', () => {
    expect(runningWeek(runner({ weeks: { [monday]: trainingWeek } }), true, today)).toBe(true);
  });

  it('is not with this week entered at 0 and no runs', () => {
    expect(runningWeek(runner({ weeks: { [monday]: zeroWeek } }), true, today)).toBe(false);
  });

  it('counts 3 runs in the last 7 days from Apple Health', () => {
    const health = { connected: true, days: healthRuns };
    // Dec 4, 6 and 8 fall in the last 7 days; Dec 2 doesn't.
    expect(recentRuns(runner({ health }), true, today)).toBe(3);
    expect(runningWeek(runner({ health }), true, today)).toBe(true);
  });

  it('is not with only 2 runs and no week entered', () => {
    const health = { connected: true, days: { '2026-12-06': 16, '2026-12-08': 6 } };
    expect(runningWeek(runner({ health }), true, today)).toBe(false);
  });

  it('counts a plan carried from an earlier week as run', () => {
    expect(recentRuns(runner({ weeks: { '2026-11-23': trainingWeek } }), true, today)).toBeGreaterThanOrEqual(3);
  });
});
