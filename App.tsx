import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import {
  Animated,
  Pressable,
  type ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  initialWindowMetrics,
  SafeAreaProvider,
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';

import { AddPanel } from './src/components/AddPanel';
import { AiSearchSheet } from './src/components/AiSearchSheet';
import { AppMenu, type Anchor, type MenuItem } from './src/components/AppMenu';
import { CalendarSheet } from './src/components/CalendarSheet';
import { DailyTargetsPage } from './src/components/DailyTargetsSheet';
import { DayPager } from './src/components/DayPager';
import { FoodPickerSheet, type Picked } from './src/components/FoodPicker';
import { FoodsSheet } from './src/components/FoodsSheet';
import { MealsSheet } from './src/components/MealsSheet';
import { SettingsSheet } from './src/components/SettingsSheet';
import { LabelSheet } from './src/components/LabelSheet';
import { KeyboardScrollView } from './src/components/KeyboardDone';
import { PaywallSheet } from './src/components/PaywallSheet';
import { RecentEntries } from './src/components/RecentEntries';
import { RunnerPage } from './src/components/RunnerSheet';
import { TargetsSheet, type TargetsTab } from './src/components/TargetsSheet';
import { TotalsPanel } from './src/components/TotalsPanel';
import { addDays, dayTitle, toDayPhrase, type DayKey } from './src/date';
import { runnerGoalForDay, runningWeek } from './src/fueling/dayGoal';
import {
  energyReadable,
  healthAvailable,
  readDailyEnergy,
  readLatestWeight,
  requestEnergyAccess,
} from './src/fueling/health';
import { restingRate, type Profile as RunnerProfile } from './src/fueling/model';
import { useRunner, type Units } from './src/fueling/profile';
import {
  detailsWithRunner,
  profilesAgree,
  reconcile,
  runnerGoalFor,
  runnerWithDetails,
  targetGoalFor,
} from './src/profiles';
import type { BodyProfile, DayGoal } from './src/targets/model';
import { useFoods } from './src/foods';
import { useMeals } from './src/meals';
import { buzzLight, buzzSuccess } from './src/haptics';
import { cheapestPerMonth, getPlans } from './src/premium/purchases';
import { usePremium } from './src/premium/usePremium';
import { sumDay, type Totals } from './src/storage';
import {
  energyWindow,
  runnerHealthEnergy,
  targetsForDay,
  targetsHealthEnergy,
  useTargets,
} from './src/targets/store';
import { formatGrams, LINE, NUMBERS, page as metalPage, SPACE, useTheme } from './src/theme';
import { useOtaUpdates } from './src/updates';
import { useWhatsNew } from './src/whatsNew';
import { WhatsNew, whatsNewPages } from './src/components/WhatsNew';
import { useAppearanceLoaded } from './src/appearance';
import { useInbox } from './src/useInbox';
import { useLog } from './src/useLog';

type Page = 'calendar' | 'runner' | 'targets' | 'label' | 'foods' | 'meals' | 'search' | 'premium' | 'settings';

export default function App() {
  // Over-the-air updates from our own server (see src/updates.ts).
  useOtaUpdates();
  // The light or dark chosen in Settings is read before the first screen, so
  // it never flashes the phone's own first. It's a moment's read from storage.
  const appearanceLoaded = useAppearanceLoaded();
  if (!appearanceLoaded) return null;
  // initialMetrics matters: without it SafeAreaProvider renders *null* until
  // the native side reports insets back, so anything that delays or drops that
  // callback leaves the user staring at an empty screen.
  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <Screen />
    </SafeAreaProvider>
  );
}

function Screen() {
  const { c, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const { log, today, hydrated, add, addOn, setDayTotals, remove, update, receive } = useLog();
  const foods = useFoods();
  // Meals & Recipes (Premium), made from the saved foods.
  const meals = useMeals(foods.foods);
  const premium = usePremium();
  // Held here rather than in their pages, so the day's targets can show on
  // the main screen as well.
  const runnerStore = useRunner();
  const targetsStore = useTargets();
  useInbox(hydrated, receive);

  // One person behind both profiles: saving either copies what they share
  // (sex, age, weight, body fat, units, the goal) into the other, so every
  // page and Settings use these linked versions. See src/profiles.ts.
  const targets = {
    ...targetsStore,
    setAuto: (profile: BodyProfile, units: Units) => {
      targetsStore.setAuto(profile, units);
      if (runnerStore.profile) runnerStore.setProfile(runnerWithDetails(runnerStore.profile, profile), units);
    },
    setDetails: (profile: BodyProfile, units: Units) => {
      targetsStore.setDetails(profile, units);
      if (runnerStore.profile) runnerStore.setProfile(runnerWithDetails(runnerStore.profile, profile), units);
    },
  };
  const runner = {
    ...runnerStore,
    setProfile: (profile: RunnerProfile, units: Units) => {
      runnerStore.setProfile(profile, units);
      if (targetsStore.profile) targetsStore.linkProfile(detailsWithRunner(targetsStore.profile, profile), units);
    },
  };
  // Filled in both before they were linked: brought into line once, Daily
  // Targets' answers winning. After that they always agree.
  const { linkProfile } = targetsStore;
  const { setProfile: setRunnerProfile } = runnerStore;
  useEffect(() => {
    const d = targetsStore.profile;
    const r = runnerStore.profile;
    if (!targetsStore.hydrated || !runnerStore.hydrated || !d || !r) return;
    if (profilesAgree(d, targetsStore.units, r, runnerStore.units)) return;
    const both = reconcile(d, r);
    linkProfile(both.details, targetsStore.units);
    setRunnerProfile(both.runner, targetsStore.units);
  }, [
    targetsStore.hydrated,
    runnerStore.hydrated,
    targetsStore.profile,
    targetsStore.units,
    runnerStore.profile,
    runnerStore.units,
    linkProfile,
    setRunnerProfile,
  ]);
  // What each profile's form starts from when it's new: the other's answers.
  const detailsPrefill = runner.profile
    ? {
        sex: runner.profile.sex,
        age: runner.profile.age,
        weightKg: runner.profile.weightKg,
        bodyFat: runner.profile.bodyFat,
        goal: targetGoalFor(runner.profile.goal),
      }
    : null;
  const runnerPrefill = targets.profile
    ? {
        sex: targets.profile.sex,
        age: targets.profile.age,
        weightKg: targets.profile.weightKg,
        bodyFat: targets.profile.bodyFat,
        goal: runnerGoalFor(targets.profile.goal),
      }
    : null;

  const [page, setPage] = useState<Page | null>(null);
  // Meals & Recipes opened from the picker's New meal or New recipe starts on a new one.
  const [mealsStart, setMealsStart] = useState<'meal' | 'recipe' | null>(null);
  const [menuAnchor, setMenuAnchor] = useState<Anchor | null>(null);
  // The day whose cards are showing: 0 is today, 1 yesterday, and so on.
  const [back, setBack] = useState(0);
  const day = addDays(today, -back);
  // The page's own scroll: where it is, and how far it can go.
  const scroller = useRef<ScrollView>(null);
  const scrolled = useRef({ y: 0, content: 0, view: 0 }).current;
  // The earlier day showing when a page was opened, for the pages that add
  // food; null for today, whichever day that has become.
  const [earlierDay, setEarlierDay] = useState<DayKey | null>(null);
  const startDay = earlierDay ?? today;
  const [picking, setPicking] = useState(false);
  const [lastAdd, setLastAdd] = useState<
    { entries: { day: DayKey; id: string }[]; c: number; p: number; f: number } | null
  >(null);

  const screen = useRef<View>(null);

  /** The cards are getting shorter: up to where the page will end, if it's past that. */
  const scrollUpFor = (by: number) => {
    const end = Math.max(0, scrolled.content - by - scrolled.view);
    if (scrolled.y <= end + 1) return false;
    scroller.current?.scrollTo({ y: end, animated: true });
    return true;
  };

  /** Add these to the day showing, each its own entry. */
  const handleAdd = (items: (Totals & Partial<Pick<Picked, 'name' | 'foodId'>>)[]) => {
    const entries = items.map(({ c, p, f, name, foodId }) => {
      if (foodId) markUsed(foodId);
      // Today's goes by the clock at the moment of the tap (see useLog).
      const done = day === today ? add(c, p, f, name) : { day, entry: addOn(day, { c, p, f }, name) };
      return { day: done.day, id: done.entry.id };
    });
    const sum = (key: keyof Totals) => Math.round(items.reduce((n, i) => n + i[key], 0) * 10) / 10;
    setLastAdd({ entries, c: sum('c'), p: sum('p'), f: sum('f') });
    buzzSuccess();
  };

  /** Remember the day showing, for a page that adds food. */
  const openedFrom = () => setEarlierDay(back === 0 ? null : day);
  const openFor = (next: Page) => {
    openedFrom();
    setPage(next);
  };

  const handleUndo = () => {
    if (!lastAdd) return;
    for (const { day, id } of lastAdd.entries) remove(day, id);
    setLastAdd(null);
    buzzLight();
  };

  // A picked saved food, recipe or meal: each store marks its own.
  const { markUsed: markFoodUsed } = foods;
  const { markUsed: markMealUsed } = meals;
  const markUsed = useCallback(
    (id: string) => {
      markFoodUsed(id);
      markMealUsed(id);
    },
    [markFoodUsed, markMealUsed],
  );

  const openMenu = (menuButton: RefObject<View | null>) => {
    // The button's place relative to the screen view the menu is drawn in, so
    // nothing between that view and the window can push the menu off it.
    screen.current?.measureInWindow((sx, sy) =>
      menuButton.current?.measureInWindow((x, y, width, height) =>
        setMenuAnchor({ x: x - sx, y: y - sy, width, height }),
      ),
    );
  };

  // Runner fueling opens the paywall instead until it's unlocked, and stays
  // open to everyone who had it before Premium. Smart Search always opens its
  // own page, which shows a locked example to anyone not subscribed.
  const searchUnlocked = premium.premium;
  const runnerUnlocked = premium.premium || premium.grandfathered;
  // Turned off in Settings by someone who doesn't run: out of the menu and the
  // targets sheet, and setting no targets.
  const runnerOn = !runner.off;
  // Daily Targets is for subscribers only; grandfathering covers Runner fueling alone.
  const targetsUnlocked = premium.premium;
  // So are Meals & Recipes. Its page shows what it does to everyone else.
  const mealsUnlocked = premium.premium;

  // The day's targets under the totals, when Daily Targets says to show them:
  // Runner fueling's on a day it has a plan for, otherwise Daily Targets'.
  const canUseHealth = useMemo(healthAvailable, []);

  // Calories burned and weight from Apple Health, for Daily Targets and as
  // Runner fueling's daily life, each only when turned on. Read when the app
  // opens and whenever either page does, so it's never more than a day old.
  const canReadEnergy = useMemo(energyReadable, []);
  const energyOn = canReadEnergy && (targets.health.forTargets || targets.health.forRunner);
  const [energyBusy, setEnergyBusy] = useState(false);
  const [energyError, setEnergyError] = useState<string | null>(null);
  const { setEnergy, setHealthUse } = targets;
  const syncEnergy = useCallback(async () => {
    setEnergyBusy(true);
    setEnergyError(null);
    try {
      const [days, weight] = await Promise.all([readDailyEnergy(energyWindow(today)), readLatestWeight()]);
      setEnergy(days, weight);
    } catch {
      setEnergyError('Couldn’t read Apple Health just now. Try again in a moment.');
    } finally {
      setEnergyBusy(false);
    }
  }, [today, setEnergy]);
  // Daily Targets and Runner fueling share a sheet, a tab each; `page` says
  // which tab is open. Switching tabs isn't opening the sheet again.
  const targetsOpen = page === 'targets' || page === 'runner';
  const energyRead = useRef(false);
  useEffect(() => {
    if (!energyOn || !targets.hydrated) return;
    if (energyRead.current && !targetsOpen) return;
    energyRead.current = true;
    void syncEnergy();
  }, [energyOn, targets.hydrated, targetsOpen, syncEnergy]);
  const toggleHealthFor = async (kind: 'forTargets' | 'forRunner', on: boolean) => {
    if (on) {
      try {
        await requestEnergyAccess();
      } catch {
        setEnergyError('Couldn’t open Apple Health’s permission screen.');
        return;
      }
    }
    setHealthUse(kind, on);
  };
  const targetsEnergy = targetsHealthEnergy(targets, today, canReadEnergy);
  const runnerEnergy = runner.profile
    ? runnerHealthEnergy(targets, today, canReadEnergy, restingRate(runner.profile))
    : null;

  // A day's targets for the main screen, and whether Runner fueling set them:
  // it does when it has a plan for the day, unless the person chose Daily
  // Targets instead (which needs Daily Targets set up). Over Daily Targets, it
  // only counts in a running week: at least 3 runs in the last 7 days, or the
  // week entered in the Weekly Plan. Runner fueling's show for anyone who has
  // it, grandfathered too. Apple Health's averages are today's for every day,
  // as on Runner fueling's own page.
  const targetsFor = (day: DayKey): { goal: DayGoal | null; runnerSets: boolean } => {
    const runnerGoal =
      runnerUnlocked && runnerOn
        ? runnerGoalForDay(runner, canUseHealth, log, today, day, runnerEnergy?.kcal)
        : null;
    const sets =
      runnerGoal !== null &&
      (!targetsUnlocked ||
        targets.mode === null ||
        (targets.runnerFirst && runningWeek(runner, canUseHealth, today, day)));
    if (!targets.onMain) return { goal: null, runnerSets: sets };
    if (sets) return { goal: runnerGoal, runnerSets: true };
    if (!targetsUnlocked) return { goal: null, runnerSets: false };
    return {
      goal: targetsForDay(targets, day, targetsEnergy ? { kcal: targetsEnergy.kcal, source: 'health' } : undefined),
      runnerSets: false,
    };
  };
  const { goal: mainGoal, runnerSets } = targetsFor(today);

  // The targets button opens Runner fueling while it's setting today's targets
  // (its button shows the footsteps then). Otherwise it opens the tab that was
  // open last, or the first time, Runner fueling for a runner who hasn't set
  // up Daily Targets, and Daily Targets for everyone else.
  const [lastTab, setLastTab] = useState<TargetsTab | null>(null);
  useEffect(() => {
    if (page === 'targets' || page === 'runner') setLastTab(page);
  }, [page]);
  const openTargets = (tab?: TargetsTab) => {
    const pick: TargetsTab = !runnerOn
      ? 'targets'
      : (tab ??
        (!targetsUnlocked || runnerSets
          ? 'runner'
          : (lastTab ?? (runner.profile && targets.mode === null ? 'runner' : 'targets'))));
    const unlocked = pick === 'targets' ? targetsUnlocked : runnerUnlocked;
    setPage(unlocked ? pick : 'premium');
  };

  // The lowest a plan comes to per month, for the menu's See plans row, from
  // the store so it's in each person's own currency. Fetched up front so the
  // menu doesn't change size when it arrives.
  const [fromPrice, setFromPrice] = useState<string | null>(null);
  useEffect(() => {
    if (premium.premium) return;
    let alive = true;
    void getPlans().then(({ plans }) => {
      if (alive) setFromPrice(cheapestPerMonth(plans));
    });
    return () => {
      alive = false;
    };
  }, [premium.premium]);

  const menuItems: MenuItem[] = [
    // Scanning a label, Daily Targets and Runner fueling are here as well as beside the menu.
    { key: 'calendar', label: 'Calendar', icon: 'calendar-outline', onPress: () => setPage('calendar') },
    { key: 'label', label: 'Scan a label', icon: 'scan-outline', onPress: () => setPage('label') },
    { key: 'foods', label: 'Saved foods', icon: 'bookmark-outline', onPress: () => setPage('foods') },
    { key: 'settings', label: 'Settings', icon: 'settings-outline', onPress: () => setPage('settings') },
    {
      key: 'search',
      label: 'Smart Search',
      icon: 'sparkles-outline',
      // Everything Premium together under its own heading, below the free pages.
      group: 'Premium',
      onPress: () => setPage('search'),
    },
    {
      key: 'meals',
      label: 'Meals & Recipes',
      icon: 'restaurant-outline',
      onPress: () => setPage('meals'),
    },
    {
      key: 'targets',
      label: 'Daily Targets',
      icon: 'locate-outline',
      onPress: () => openTargets('targets'),
    },
    ...(runnerOn
      ? [
          {
            key: 'runner',
            label: 'Runner fueling',
            icon: 'footsteps-outline' as const,
            onPress: () => openTargets('runner'),
          },
        ]
      : []),
    {
      key: 'premium',
      label: premium.premium ? 'Your subscription' : 'See plans',
      icon: premium.premium ? 'star' : 'star-outline',
      detail: !premium.premium && fromPrice ? `from ${fromPrice}/mo` : undefined,
      onPress: () => setPage('premium'),
    },
  ];
  const startNew = (kind: 'meal' | 'recipe') => {
    setPicking(false);
    setMealsStart(kind);
    setPage(mealsUnlocked ? 'meals' : 'premium');
  };
  const closePage = () => {
    setPage(null);
    setMealsStart(null);
  };

  // What's new in this version, once, for people who had the app before it (not new downloads).
  // It waits until nothing else is open.
  const whatsNew = useWhatsNew(hydrated, page === null && menuAnchor === null && !picking);
  const newPages = whatsNewPages({ keys: whatsNew.keys, rings: mainGoal !== null });

  // Undo pill: fades in on an add, then fades itself back out a few seconds later.
  const toastOpacity = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!lastAdd) {
      toastOpacity.setValue(0);
      return;
    }
    const current = lastAdd;
    Animated.timing(toastOpacity, {
      toValue: 1,
      duration: 160,
      useNativeDriver: true,
    }).start();
    const timer = setTimeout(() => {
      Animated.timing(toastOpacity, {
        toValue: 0,
        duration: 220,
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) setLastAdd((prev) => (prev === current ? null : prev));
      });
    }, 4200);
    return () => clearTimeout(timer);
  }, [lastAdd, toastOpacity]);

  return (
    // The menu is positioned from the menu button's place on screen, so it's
    // drawn over this full-screen view rather than inside the safe-area padding.
    <View ref={screen} style={[styles.root, metalPage(c, isDark)]}>
    <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
      <StatusBar style={isDark ? 'light' : 'dark'} />

      <View style={styles.root}>
        <KeyboardScrollView
          scroller={scroller}
          onScroll={(e) => {
            scrolled.y = e.nativeEvent.contentOffset.y;
          }}
          onLayout={(e) => {
            scrolled.view = e.nativeEvent.layout.height;
          }}
          onContentSizeChange={(_, height) => {
            scrolled.content = height;
          }}
          directionalLockEnabled
          contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 40 }]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          showsVerticalScrollIndicator={false}
        >
          {/* Capped and centred so the fields stay thumb-sized on an iPad
              rather than stretching to a metre-wide row. */}
          <View style={styles.content}>
            <AddPanel
              day={day}
              today={today}
              runnerSets={runnerSets}
              targetsLabel={targetsUnlocked || !runnerUnlocked || !runnerOn ? 'Targets' : 'Runner fueling'}
              onAdd={(values) => handleAdd([values])}
              onSavedFoods={() => setPicking(true)}
              onScan={() => openFor('label')}
              onSearch={() => openFor('search')}
              onTargets={() => openTargets()}
              onMenu={(button) => {
                openedFrom();
                openMenu(button);
              }}
            />
            <DayPager
              today={today}
              back={back}
              onBack={setBack}
              busy={page !== null || picking || menuAnchor !== null}
              onShorten={scrollUpFor}
              gutter={GUTTER}
              maxWidth={MAX_WIDTH + 2 * GUTTER}
            >
              {(shown) => (
                <>
                  <View style={styles.totals}>
                    <TotalsPanel
                      totals={sumDay(log[shown])}
                      dayLabel={dayTitle(shown, today)}
                      goal={shown === today ? mainGoal : targetsFor(shown).goal}
                    />
                  </View>
                  <View style={styles.recent}>
                    <RecentEntries
                      entries={log[shown] ?? []}
                      past={shown !== today}
                      onSave={(id, values) => update(shown, id, values)}
                      onDelete={(id) => remove(shown, id)}
                    />
                  </View>
                </>
              )}
            </DayPager>
          </View>
        </KeyboardScrollView>
      </View>

      {lastAdd ? (
        <Animated.View
          pointerEvents="box-none"
          style={[styles.toastWrap, { bottom: insets.bottom + 20, opacity: toastOpacity }]}
        >
          <View style={[styles.toast, { backgroundColor: c.surfaceAlt, borderColor: c.border }]}>
            <Text style={[styles.toastText, { color: c.muted }]}>
              Added{' '}
              <Text style={[styles.toastMacro, { color: c.macro.c }]}>{formatGrams(lastAdd.c)}C</Text>{' '}
              <Text style={[styles.toastMacro, { color: c.macro.p }]}>{formatGrams(lastAdd.p)}P</Text>{' '}
              <Text style={[styles.toastMacro, { color: c.macro.f }]}>{formatGrams(lastAdd.f)}F</Text>
            </Text>
            <Pressable onPress={handleUndo} hitSlop={13} accessibilityRole="button">
              <Text style={[styles.toastUndo, { color: c.text }]}>Undo</Text>
            </Pressable>
          </View>
        </Animated.View>
      ) : null}

      <CalendarSheet
        visible={page === 'calendar'}
        onClose={closePage}
        log={log}
        today={today}
        goalFor={(day) => targetsFor(day).goal}
        onAdd={addOn}
        onDelete={remove}
        onSetTotals={setDayTotals}
        pantry={meals.pantry}
        onFoodUsed={markUsed}
      />

      <TargetsSheet
        tab={targetsOpen ? (page as TargetsTab) : null}
        onTab={(tab) => openTargets(tab)}
        onClose={closePage}
        targetsUnlocked={targetsUnlocked}
        runnerOn={runnerOn}
        page={(tab, shown) =>
          tab === 'runner' ? (
            <RunnerPage
              visible={page === 'runner'}
              shown={shown}
              log={log}
              today={today}
              runner={runner}
              energyReadable={canReadEnergy}
              dailyLife={runnerEnergy}
              useHealthDailyLife={targets.health.forRunner}
              energyBusy={energyBusy}
              energyError={energyError}
              onUseHealthDailyLife={(on) => void toggleHealthFor('forRunner', on)}
              dailySets={targetsUnlocked && targets.mode !== null && !targets.runnerFirst}
              idle={targetsUnlocked && targets.mode !== null && targets.runnerFirst && !runnerSets}
              onMain={mainGoal !== null}
              mainSwitch={targetsUnlocked ? null : { on: targets.onMain, set: targets.setOnMain }}
              onUseRunner={() => targets.setRunnerFirst(true)}
              prefill={runnerPrefill}
            />
          ) : (
            <DailyTargetsPage
              log={log}
              today={today}
              targets={targets}
              prefill={detailsPrefill}
              prefillUnits={runner.units}
              healthReadable={canReadEnergy}
              healthEnergy={targetsEnergy}
              healthBusy={energyBusy}
              healthError={energyError}
              onUseHealth={(on) => void toggleHealthFor('forTargets', on)}
              runnerSets={runnerSets}
              runnerInUse={runnerUnlocked && runnerOn && runner.profile !== null}
            />
          )
        }
      />

      <LabelSheet
        visible={page === 'label'}
        openCamera
        onClose={closePage}
        today={today}
        startDay={startDay}
        onAdd={addOn}
        foods={foods}
      />

      <FoodsSheet
        visible={page === 'foods'}
        onClose={closePage}
        foods={foods}
        meals={meals}
        recipesUnlocked={mealsUnlocked}
      />

      <MealsSheet
        visible={page === 'meals'}
        onClose={closePage}
        locked={!mealsUnlocked}
        foods={foods}
        meals={meals}
        onChanged={premium.refresh}
        startNew={mealsStart}
      />

      <SettingsSheet
        visible={page === 'settings'}
        onClose={closePage}
        targets={targets}
        runner={runner}
        targetsUnlocked={targetsUnlocked}
        runnerUnlocked={runnerUnlocked}
        detailsPrefill={detailsPrefill}
        runnerPrefill={runnerPrefill}
        onWhatsNew={() => {
          setPage(null);
          whatsNew.show();
        }}
      />

      <AiSearchSheet
        visible={page === 'search'}
        onClose={closePage}
        today={today}
        startDay={startDay}
        onAdd={addOn}
        foods={foods}
        onNeedPremium={premium.refresh}
        locked={!searchUnlocked}
        onChanged={premium.refresh}
      />

      <PaywallSheet
        visible={page === 'premium'}
        onClose={closePage}
        premium={premium.premium}
        managementUrl={premium.managementUrl}
        onChanged={premium.refresh}
      />

      <FoodPickerSheet
        visible={picking}
        onClose={() => setPicking(false)}
        foods={meals.pantry.foods}
        recipes={meals.pantry.recipes}
        meals={meals.pantry.meals}
        title="Saved food"
        several={{
          label: `Add to ${toDayPhrase(day, today)}`,
          store: meals,
          onAdd: (picked) => {
            setPicking(false);
            handleAdd(picked.map(({ values, name, foodId }) => ({ ...values, name, foodId })));
          },
        }}
        onNewFood={(draft) => foods.saveFood(draft)}
        onNewRecipe={() => startNew('recipe')}
        onNewMeal={() => startNew('meal')}
      />
    </SafeAreaView>

      <AppMenu anchor={menuAnchor} items={menuItems} onClose={() => setMenuAnchor(null)} />
      <WhatsNew visible={whatsNew.open} pages={newPages} onClose={whatsNew.close} />
    </View>
  );
}

/** Room at the sides of the page, and the widest its content gets. */
const GUTTER = 16;
const MAX_WIDTH = 560;

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { paddingHorizontal: GUTTER, paddingTop: 8 },
  content: { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' },
  totals: { marginTop: SPACE.section },
  recent: { marginTop: SPACE.cards },
  toastWrap: {
    position: 'absolute',
    left: 16,
    right: 16,
    alignItems: 'center',
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 999,
    borderWidth: LINE,
  },
  toastText: { fontSize: 14, fontWeight: '500' },
  toastMacro: { fontWeight: '700', fontVariant: ['tabular-nums'], fontFamily: NUMBERS },
  toastUndo: { fontSize: 14, fontWeight: '600' },
});
