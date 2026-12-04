jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
// The pictures reach the purchases library, which Jest can't load.
jest.mock('../components/FeatureShots', () => ({
  HealthShot: () => null,
  RunnerOutsideShot: () => null,
  SettingsShot: () => null,
  TargetsLeftShot: () => null,
}));

import { whatsNewPages } from '../components/WhatsNew';
import type { Entry, Log } from '../storage';
import { hadAppBefore } from '../whatsNew';

const entry = { id: '1', c: 10, p: 5, f: 2, at: 0 } as unknown as Entry;

describe('who sees What’s new', () => {
  it('shows it to anyone with food logged before the release', () => {
    const log: Log = { '2026-11-30': [entry], '2026-12-05': [entry] };
    expect(hadAppBefore(log, '2026-12-04')).toBe(true);
  });

  it('skips someone who only started on or after the release', () => {
    expect(hadAppBefore({ '2026-12-04': [entry], '2026-12-06': [entry] }, '2026-12-04')).toBe(false);
    expect(hadAppBefore({}, '2026-12-04')).toBe(false);
  });

  it('ignores an earlier day with nothing on it', () => {
    expect(hadAppBefore({ '2026-11-01': [] }, '2026-12-04')).toBe(false);
  });
});

describe('What’s new pages', () => {
  const keys = (o: Parameters<typeof whatsNewPages>[0]) => whatsNewPages(o).map((p) => p.key);
  const base = { targetsUnlocked: false, runnerUnlocked: false, runnerOn: true, targetsSetUp: false };

  it('leaves Runner fueling out for someone not using it', () => {
    expect(keys(base)).toEqual(['targets', 'health', 'settings', 'more']);
    expect(keys({ ...base, targetsUnlocked: true, runnerUnlocked: true, runnerOn: false })).not.toContain('runner');
  });

  it('includes it for runners', () => {
    expect(keys({ ...base, runnerUnlocked: true })).toEqual(['targets', 'health', 'settings', 'runner', 'more']);
  });

  it('offers Premium to someone without it, and setting up to a subscriber', () => {
    const open = { targets: () => {}, runner: () => {}, settings: () => {} };
    expect(whatsNewPages({ ...base, open })[0].action?.label).toBe('See Premium');
    expect(whatsNewPages({ ...base, targetsUnlocked: true, runnerUnlocked: true, open })[0].action?.label).toBe(
      'Set up Daily Targets',
    );
    expect(whatsNewPages(base)[0].action).toBeUndefined();
  });
});
