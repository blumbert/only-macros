import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Keyboard,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  initialWindowMetrics,
  SafeAreaProvider,
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';

import { AiSearchSheet } from './src/components/AiSearchSheet';
import { AppMenu, type Anchor, type MenuItem } from './src/components/AppMenu';
import { CalendarSheet } from './src/components/CalendarSheet';
import { DailyTargetsPage } from './src/components/DailyTargetsSheet';
import { FoodPickerSheet, SavedFoodBar } from './src/components/FoodPicker';
import { FoodsSheet } from './src/components/FoodsSheet';
import { MealsSheet } from './src/components/MealsSheet';
import { TodayItems } from './src/components/TodayChanges';
import { SettingsSheet } from './src/components/SettingsSheet';
import { LabelSheet } from './src/components/LabelSheet';
import { MacroField } from './src/components/MacroField';
import { PaywallSheet } from './src/components/PaywallSheet';
import { RecentEntries } from './src/components/RecentEntries';
import { RunnerPage } from './src/components/RunnerSheet';
import { TargetsIcon, TargetsSheet, type TargetsTab } from './src/components/TargetsSheet';
import { TotalsPanel } from './src/components/TotalsPanel';
import { BrandTitle } from './src/components/AppLogo';
import { describeDay, longDate, type DayKey } from './src/date';
import { runnerGoalForToday, runningWeek } from './src/fueling/dayGoal';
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
import type { BodyProfile } from './src/targets/model';
import { servingsName, useFoods, type Food } from './src/foods';
import { rowsTotal, scaleRows, todayRows, useMeals, type Pickable, type TodayRow } from './src/meals';
import { buzzLight, buzzSuccess } from './src/haptics';
import { parseMacroInput, sanitizeMacroInput } from './src/macroInput';
import { scale } from './src/nutrition/parseLabel';
import { cheapestPerMonth, getPlans } from './src/premium/purchases';
import { usePremium } from './src/premium/usePremium';
import { sumDay } from './src/storage';
import {
  energyWindow,
  runnerHealthEnergy,
  targetsForDay,
  targetsHealthEnergy,
  useTargets,
} from './src/targets/store';
import { formatGrams, LINE, lift, type MacroKey, MACROS, NUMBERS, page as metalPage, primary, RADIUS, SIZE, SPACE, TEXT, useTheme } from './src/theme';
import { useOtaUpdates } from './src/updates';
import { useWhatsNew } from './src/whatsNew';
import { WhatsNew, whatsNewPages } from './src/components/WhatsNew';
import { useAppearanceLoaded } from './src/appearance';
import { useInbox } from './src/useInbox';
import { useLog } from './src/useLog';
import { KeyboardScrollView } from './src/components/KeyboardDone';

type Draft = Record<MacroKey, string>;

const EMPTY_DRAFT: Draft = { c: '', p: '', f: '' };
const sanitize = sanitizeMacroInput;
const parse = parseMacroInput;

type Page = 'calendar' | 'runner' | 'targets' | 'label' | 'foods' | 'meals' | 'search' | 'premium' | 'settings';

/** The grams for `servings` of a saved food, as the fields show them. */
const draftFor = (food: Food, servings: number): Draft => {
  const t = scale(food, servings);
  return { c: String(t.c), p: String(t.p), f: String(t.f) };
};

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
  const [titleRoom, setTitleRoom] = useState(0);
  const [titleFull, setTitleFull] = useState(0);
  const titleSize = fitTitle(titleRoom, titleFull);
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

  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [page, setPage] = useState<Page | null>(null);
  // Meals & Recipes opened from the picker's New meal or New recipe starts on a new one.
  const [mealsStart, setMealsStart] = useState<'meal' | 'recipe' | null>(null);
  const [menuAnchor, setMenuAnchor] = useState<Anchor | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  // A saved food chosen under the fields. The fields then hold the grams for
  // `servings` of it; typing in a field yourself drops the food.
  const [picked, setPicked] = useState<{ food: Pickable; servings: string } | null>(null);
  // A picked meal or recipe: what's in it, each amount changeable just for
  // today. The fields hold their total.
  const [rows, setRows] = useState<TodayRow[] | null>(null);
  // The last real servings, so going "" then "2" still scales the amounts from it.
  const lastServings = useRef(1);
  const [lastAdd, setLastAdd] = useState<
    { day: DayKey; id: string; c: number; p: number; f: number } | null
  >(null);

  const menuButton = useRef<View>(null);
  const screen = useRef<View>(null);
  const carbRef = useRef<TextInput>(null);
  const proteinRef = useRef<TextInput>(null);
  const fatRef = useRef<TextInput>(null);
  const refs: Record<MacroKey, React.RefObject<TextInput | null>> = {
    c: carbRef,
    p: proteinRef,
    f: fatRef,
  };

  const totals = useMemo(() => sumDay(log[today]), [log, today]);
  const canAdd = parse(draft.c) + parse(draft.p) + parse(draft.f) > 0;

  const handleAdd = () => {
    if (!canAdd) return;
    const values = { c: parse(draft.c), p: parse(draft.p), f: parse(draft.f) };
    const name = picked
      ? servingsName(picked.food.name, parse(picked.servings))
      : undefined;
    const { day, entry } = add(values.c, values.p, values.f, name);
    if (picked) markUsed(picked.food.id);
    setDraft(EMPTY_DRAFT);
    setPicked(null);
    setRows(null);
    Keyboard.dismiss();
    setLastAdd({ day, id: entry.id, ...values });
    buzzSuccess();
  };

  const handleUndo = () => {
    if (!lastAdd) return;
    remove(lastAdd.day, lastAdd.id);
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

  const recipeIds = useMemo(() => new Set(meals.recipes.map((r) => r.id)), [meals.recipes]);
  const showRows = (next: TodayRow[]) => {
    setRows(next);
    const t = rowsTotal(next, meals.lookup);
    setDraft({ c: String(t.c), p: String(t.p), f: String(t.f) });
  };

  const pickFood = (food: Pickable) => {
    setPickerOpen(false);
    setPicked({ food, servings: '1' });
    lastServings.current = 1;
    const meal = food.kind ? meals.meals.find((m) => m.id === food.id) : undefined;
    if (meal) {
      showRows(todayRows(meal, 1, meals.recipes, meals.lookup));
    } else {
      setRows(null);
      setDraft(draftFor(food, 1));
    }
  };

  const changeRow = (key: string, amount: string) => {
    if (!rows) return;
    showRows(rows.map((r) => (r.key === key ? { ...r, amount } : r)));
  };

  const changeServings = (servings: string) => {
    if (!picked) return;
    setPicked({ ...picked, servings });
    const n = parse(servings);
    // Mid-typing ("" or "0.") there's no amount yet; keep the last one showing.
    if (n <= 0) return;
    if (rows) showRows(scaleRows(rows, n / lastServings.current));
    else setDraft(draftFor(picked.food, n));
    lastServings.current = n;
  };

  const clearPicked = () => {
    setPicked(null);
    setRows(null);
    setDraft(EMPTY_DRAFT);
  };

  const openMenu = () => {
    Keyboard.dismiss();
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

  const runnerGoal = useMemo(
    () => runnerGoalForToday(runner, canUseHealth, log, today, runnerEnergy?.kcal),
    [runner, canUseHealth, log, today, runnerEnergy],
  );
  // Over Daily Targets, Runner fueling only counts in a running week: at
  // least 3 runs in the last 7 days, or this week entered in the Weekly Plan.
  const runnerActive = useMemo(
    () => runningWeek(runner, canUseHealth, today),
    [runner, canUseHealth, today],
  );
  // Runner fueling sets today's targets when it has a plan for today, unless
  // the person chose Daily Targets instead (which needs Daily Targets set up).
  const runnerSets =
    runnerUnlocked &&
    runnerOn &&
    runnerGoal !== null &&
    (!targetsUnlocked || targets.mode === null || (targets.runnerFirst && runnerActive));
  // Runner fueling's show there for anyone who has it, grandfathered too.
  const mainGoal = useMemo(() => {
    if (!targets.onMain) return null;
    if (runnerSets) return runnerGoal;
    if (!targetsUnlocked) return null;
    return targetsForDay(targets, today, targetsEnergy ? { kcal: targetsEnergy.kcal, source: 'health' } : undefined);
  }, [targetsUnlocked, targets, runnerSets, runnerGoal, today, targetsEnergy]);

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
    setPickerOpen(false);
    setMealsStart(kind);
    setPage(mealsUnlocked ? 'meals' : 'premium');
  };
  const closePage = () => {
    setPage(null);
    setMealsStart(null);
  };

  // What's new in this version, once, for people who had the app before it (not new downloads).
  // It waits until nothing else is open. Its links close it and open the page.
  const whatsNew = useWhatsNew(hydrated, page === null && menuAnchor === null && !pickerOpen);
  const newPages = whatsNewPages({
    mealsUnlocked,
    fromPrice,
    open: {
      premium: () => {
        whatsNew.close();
        setPage('premium');
      },
      meals: () => {
        whatsNew.close();
        setPage('meals');
      },
      foods: () => {
        whatsNew.close();
        setPage('foods');
      },
    },
  });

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

  const addColors = primary(c, canAdd);

  return (
    // The menu is positioned from the menu button's place on screen, so it's
    // drawn over this full-screen view rather than inside the safe-area padding.
    <View ref={screen} style={[styles.root, metalPage(c, isDark)]}>
    <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
      <StatusBar style={isDark ? 'light' : 'dark'} />

      <View style={styles.root}>
        <KeyboardScrollView
          contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 40 }]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          showsVerticalScrollIndicator={false}
        >
          {/* Capped and centred so the fields stay thumb-sized on an iPad
              rather than stretching to a metre-wide row. */}
          <View style={styles.content}>
          <View style={styles.header}>
          {/* The date sits below the title and buttons, so it has the full
              width and stays on one line on a small phone. */}
          <View style={styles.headerRow}>
            {/* "Only Macros", with the logo for the M, as big as fits beside
                the buttons up to TITLE_SIZE. A hidden copy at full size is
                measured against the room there is, so it's the phone's own
                font deciding: only a phone too narrow for it gets it smaller. */}
            <View
              style={styles.titleRoom}
              onLayout={(e) => setTitleRoom(e.nativeEvent.layout.width)}
            >
              <View
                style={{ opacity: titleSize ? 1 : 0, alignSelf: 'flex-start' }}
                accessible
                accessibilityRole="header"
                accessibilityLabel="Only Macros"
              >
                <BrandTitle size={titleSize || TITLE_SIZE} color={c.text} />
              </View>
              <View
                style={styles.titleMeasure}
                pointerEvents="none"
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
              >
                <View onLayout={(e) => setTitleFull(e.nativeEvent.layout.width)}>
                  <BrandTitle size={TITLE_SIZE} color="transparent" />
                </View>
              </View>
            </View>
            {/* Scanning a label, and the targets sheet (Daily Targets and Runner
                fueling), also get their own buttons, so each is one tap from the
                main screen instead of two. */}
            <Pressable
              onPress={() => {
                Keyboard.dismiss();
                setPage('label');
              }}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Scan a label"
              style={({ pressed }) => [
                styles.menuButton,
                styles.headerGap,
                lift(isDark),
                { backgroundColor: c.surface, borderColor: c.border, opacity: pressed ? 0.6 : 1 },
              ]}
            >
              <Ionicons name="scan-outline" size={20} color={c.text} />
            </Pressable>
            <Pressable
              onPress={() => {
                Keyboard.dismiss();
                openTargets();
              }}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel={targetsUnlocked || !runnerUnlocked || !runnerOn ? 'Targets' : 'Runner fueling'}
              style={({ pressed }) => [
                styles.menuButton,
                styles.headerGap,
                lift(isDark),
                { backgroundColor: c.surface, borderColor: c.border, opacity: pressed ? 0.6 : 1 },
              ]}
            >
              {/* The target, with footsteps in it while today's targets are Runner fueling's. */}
              <TargetsIcon color={c.text} runner={runnerSets} />
            </Pressable>
            <Pressable
              ref={menuButton}
              onPress={openMenu}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Menu"
              style={({ pressed }) => [
                styles.menuButton,
                lift(isDark),
                { backgroundColor: c.surface, borderColor: c.border, opacity: pressed ? 0.6 : 1 },
              ]}
            >
              <Ionicons name="menu" size={22} color={c.text} />
            </Pressable>
          </View>
          <Text style={[styles.subtitle, { color: c.muted }]}>{longDate(today)}</Text>
          </View>

          <View style={styles.fields}>
            {MACROS.map((m, i) => (
              <View key={m.key} style={[styles.field, i < MACROS.length - 1 && styles.fieldGap]}>
                <MacroField
                  ref={refs[m.key]}
                  letter={m.name}
                  name={m.name}
                  color={c.macro[m.key]}
                  value={draft[m.key]}
                  onChangeText={(value) => {
                    setDraft((prev) => ({ ...prev, [m.key]: sanitize(value) }));
                    // Typed by hand, it's no longer that food's numbers.
                    if (picked) {
                      setPicked(null);
                      setRows(null);
                    }
                  }}
                />
              </View>
            ))}
          </View>

          <View style={[styles.savedFood, !picked && styles.quickRow]}>
            <SavedFoodBar
              picked={picked?.food ?? null}
              servings={picked?.servings ?? '1'}
              onOpen={() => {
                Keyboard.dismiss();
                setPickerOpen(true);
              }}
              onServingsChange={changeServings}
              onClear={clearPicked}
            />
            {/* A picked food fills the row with its name and servings, so the
                link steps aside until it's added or cleared. */}
            {!picked ? (
              <Pressable
                onPress={() => {
                  Keyboard.dismiss();
                  setPage('search');
                }}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Smart Search"
                style={({ pressed }) => [styles.searchLink, { opacity: pressed ? 0.6 : 1 }]}
              >
                <Ionicons name="sparkles-outline" size={15} color={c.muted} />
                <Text style={[styles.searchLabel, { color: c.muted }]}>Smart Search</Text>
                <Ionicons name="chevron-forward" size={13} color={c.faint} />
              </Pressable>
            ) : null}
          </View>

          {picked && rows ? (
            <TodayItems
              rows={rows}
              onChange={changeRow}
              lookup={meals.lookup}
              foods={foods.foods}
              recipeIds={recipeIds}
            />
          ) : null}

          <Pressable
            onPress={handleAdd}
            disabled={!canAdd}
            accessibilityRole="button"
            accessibilityLabel="Add to daily totals"
            style={({ pressed }) => [
              styles.addButton,
              { backgroundColor: addColors.fill, opacity: pressed ? 0.8 : 1 },
            ]}
          >
            <Ionicons name="add" size={21} color={addColors.ink} />
            <Text style={[styles.addLabel, { color: addColors.ink }]}>Add to today</Text>
          </Pressable>

          <View style={styles.totals}>
            <TotalsPanel totals={totals} dayLabel={describeDay(today, today)} goal={mainGoal} />
          </View>

          <View style={styles.recent}>
            <RecentEntries
              entries={log[today] ?? []}
              onSave={(id, values) => update(today, id, values)}
              onDelete={(id) => remove(today, id)}
            />
          </View>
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
        visible={pickerOpen}
        onClose={() => setPickerOpen(false)}
        foods={meals.pantry.foods}
        recipes={meals.pantry.recipes}
        meals={meals.pantry.meals}
        onPick={pickFood}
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

/** The main screen title's size wherever it fits. */
const TITLE_SIZE = 34;
/** The least space kept between the title and the first button. */
const TITLE_GAP = 10;

/**
 * The title's size: TITLE_SIZE, or smaller in proportion where `room` (the
 * width beside the buttons) is less than its width at TITLE_SIZE (`full`)
 * plus the gap. 0 until both are measured.
 */
function fitTitle(room: number, full: number): number {
  if (room <= 0 || full <= 0) return 0;
  return Math.max(20, Math.min(TITLE_SIZE, Math.floor((TITLE_SIZE * (room - TITLE_GAP)) / full)));
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { paddingHorizontal: 16, paddingTop: 8 },
  content: { width: '100%', maxWidth: 560, alignSelf: 'center' },
  header: {
    paddingHorizontal: 4,
    paddingBottom: 20,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  // All the row's width beside the buttons; clipped so the measuring copy
  // never widens the page.
  titleRoom: { flex: 1, overflow: 'hidden' },
  titleMeasure: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: 1000,
    opacity: 0,
    alignItems: 'flex-start',
  },
  headerGap: { marginRight: 8 },
  subtitle: { fontSize: 15, fontWeight: '500', marginTop: 0 },
  menuButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: LINE,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  fields: { flexDirection: 'row' },
  field: { flex: 1 },
  fieldGap: { marginRight: SPACE.cards },
  // As tall as a picked food's row, so picking one doesn't move the page.
  savedFood: { marginTop: 12, minHeight: 34 },
  quickRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  // Matches the Saved food button beside it.
  searchLink: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6, paddingHorizontal: 4 },
  searchLabel: { fontSize: 14, fontWeight: '600' },
  addButton: {
    marginTop: 12,
    height: SIZE.button,
    borderRadius: RADIUS.button,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  addLabel: TEXT.button,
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
