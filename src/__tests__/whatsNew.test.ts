jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
// The pictures reach the purchases library, which Jest can't load.
jest.mock('../components/FeatureShots', () => ({
  MealShot: () => null,
  RecipeShot: () => null,
  SavedFoodsShot: () => null,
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
  const open = { meals: () => {}, foods: () => {}, premium: () => {} };

  it('shows Meals & Recipes, Recipes and the A to Z saved foods to everyone', () => {
    expect(keys({ mealsUnlocked: false })).toEqual(['meals', 'recipes', 'foods']);
    expect(keys({ mealsUnlocked: true })).toEqual(['meals', 'recipes', 'foods']);
  });

  it('marks the new Premium pages as Premium', () => {
    const pages = whatsNewPages({ mealsUnlocked: false });
    expect(pages.filter((p) => p.premium).map((p) => p.key)).toEqual(['meals', 'recipes']);
  });

  it('offers Premium to someone without it, and making a meal to a subscriber', () => {
    const locked = whatsNewPages({ mealsUnlocked: false, fromPrice: '$2.50', open });
    expect(locked[0].action).toMatchObject({ label: 'Get Premium', detail: 'Starting at $2.50/month', onPress: open.premium });
    expect(locked[1].action?.label).toBe('Get Premium');
    expect(whatsNewPages({ mealsUnlocked: false, fromPrice: null, open })[0].action?.detail).toBeUndefined();
    const unlocked = whatsNewPages({ mealsUnlocked: true, fromPrice: '$2.50', open });
    expect(unlocked[0].action).toMatchObject({ label: 'Make a meal', onPress: open.meals });
    expect(unlocked[0].action?.detail).toBeUndefined();
    expect(unlocked[1].action?.label).toBe('Make a recipe');
    expect(whatsNewPages({ mealsUnlocked: false })[0].action).toBeUndefined();
  });

  it('only mentions recipes in saved foods to someone who can make them', () => {
    expect(whatsNewPages({ mealsUnlocked: true })[2].body).toContain('Recipes');
    expect(whatsNewPages({ mealsUnlocked: false })[2].body).toBeUndefined();
  });
});
