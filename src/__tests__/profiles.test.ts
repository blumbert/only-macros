import type { Profile } from '../fueling/model';
import {
  detailsWithRunner,
  profilesAgree,
  reconcile,
  runnerGoalFor,
  runnerWithDetails,
  targetGoalFor,
} from '../profiles';
import type { BodyProfile } from '../targets/model';

const details: BodyProfile = {
  sex: 'female',
  age: 29,
  heightCm: 165,
  weightKg: 60,
  activity: 'moderate',
  goal: 'loseFaster',
  pregnant: false,
};

const runner: Profile = {
  sex: 'female',
  age: 30,
  weightKg: 62,
  bodyFat: 0.2,
  lifestyle: 'onFeet',
  goal: 'gain',
  bone: 'oneLowRisk',
  boneLongLayoff: false,
  cycle: 'regular',
};

describe('goals', () => {
  it('maps every Daily Targets goal onto a Runner fueling one', () => {
    expect(runnerGoalFor('loseFaster')).toBe('lose');
    expect(runnerGoalFor('loseSteady')).toBe('lose');
    expect(runnerGoalFor('loseGently')).toBe('lose');
    expect(runnerGoalFor('maintain')).toBe('maintain');
    expect(runnerGoalFor('recomp')).toBe('recomp');
    expect(runnerGoalFor('gainLean')).toBe('gain');
    expect(runnerGoalFor('gainFaster')).toBe('gain');
  });

  it('keeps a Daily Targets rate that goes the same way', () => {
    expect(targetGoalFor('lose', 'loseFaster')).toBe('loseFaster');
    expect(targetGoalFor('gain', 'gainFaster')).toBe('gainFaster');
  });

  it('picks the middle rate when the direction changes', () => {
    expect(targetGoalFor('lose', 'maintain')).toBe('loseSteady');
    expect(targetGoalFor('gain')).toBe('gainLean');
    expect(targetGoalFor('maintain', 'loseFaster')).toBe('maintain');
  });
});

describe('copying the shared answers', () => {
  it('gives the runner profile Daily Targets’ body, weight and goal, keeping its own questions', () => {
    const r = runnerWithDetails(runner, details);
    expect(r).toMatchObject({ age: 29, weightKg: 60, bodyFat: undefined, goal: 'lose' });
    expect(r).toMatchObject({ lifestyle: 'onFeet', bone: 'oneLowRisk', cycle: 'regular' });
  });

  it('gives Daily Targets the runner profile’s, keeping height, activity and the loss rate', () => {
    const d = detailsWithRunner({ ...details, goal: 'loseGently' }, { ...runner, goal: 'lose' });
    expect(d).toMatchObject({ age: 30, weightKg: 62, bodyFat: 0.2, goal: 'loseGently' });
    expect(d).toMatchObject({ heightCm: 165, activity: 'moderate' });
  });

  it('drops the women-only answers for a man', () => {
    expect(runnerWithDetails(runner, { ...details, sex: 'male' }).cycle).toBe('notApplicable');
    expect(detailsWithRunner({ ...details, pregnant: true }, { ...runner, sex: 'male' }).pregnant).toBe(false);
  });
});

describe('reconcile', () => {
  it('leaves the two agreeing, so it never has to run twice', () => {
    const both = reconcile(details, runner);
    expect(profilesAgree(both.details, 'metric', both.runner, 'metric')).toBe(true);
    const again = reconcile(both.details, both.runner);
    expect(again).toEqual(both);
  });

  it('keeps a body fat only the runner profile has', () => {
    expect(reconcile(details, runner).details.bodyFat).toBe(0.2);
    expect(reconcile({ ...details, bodyFat: 0.25 }, runner).runner.bodyFat).toBe(0.25);
  });

  it('notices different units', () => {
    const both = reconcile(details, runner);
    expect(profilesAgree(both.details, 'metric', both.runner, 'imperial')).toBe(false);
  });
});
