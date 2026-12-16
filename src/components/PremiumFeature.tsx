import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps, ComponentType } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../theme';
import {
  MealPickShot,
  MealShot,
  RecipeShot,
  RunnerLeftShot,
  RunnerProfileShot,
  RunnerTargetsShot,
  RunnerTrainingShot,
  SearchAddShot,
  SearchDescribeShot,
  SearchFindShot,
  TargetsGoalShot,
  TargetsLeftShot,
  TargetsManualShot,
} from './FeatureShots';

export type FeatureKey = 'search' | 'meals' | 'targets' | 'runner';

type Feature = {
  title: string;
  icon: ComponentProps<typeof Ionicons>['name'];
  /** One line under the name in the Premium page's list. */
  summary: string;
  /** Opens the feature's own page, under its name. */
  lede: string;
  /** Each step with a small picture of that part of the app. */
  steps: { title: string; body: string; Shot: ComponentType }[];
  notes: string[];
};

/**
 * What each Premium feature does, in the words its page uses. Every claim here
 * should match the app: the search limit and what's sent are the Worker's
 * (server/ai-search), the targets numbers src/targets/rules.ts, the fueling
 * numbers src/fueling/rules.ts.
 */
export const FEATURES: Record<FeatureKey, Feature> = {
  search: {
    title: 'Smart Search',
    icon: 'sparkles',
    summary: 'Describe a meal, get its macros.',
    lede: 'No label to scan? Say what you ate in your own words and get its macros, from the real nutrition label when there is one.',
    steps: [
      {
        title: 'Describe it',
        body: 'Type what you had in your own words, with the restaurant or brand and the amount if you know them.',
        Shot: SearchDescribeShot,
      },
      {
        title: 'It finds the real numbers',
        body: 'Smart Search looks up the restaurant’s or brand’s published nutrition on the web. When there’s nothing to find, it estimates from similar products or typical values, and tells you which it did.',
        Shot: SearchFindShot,
      },
      {
        title: 'Check it and add it',
        body: 'You see the macros, how they were worked out and links to the sources. Change the servings if you need to, then add it to your day or save it to your foods.',
        Shot: SearchAddShot,
      },
    ],
    notes: [
      '60 searches a month. A search that finds nothing doesn’t count.',
      'A search takes about half a minute, since it reads the web.',
      'Only what you type is sent. Your log and everything else stay on your phone.',
    ],
  },
  meals: {
    title: 'Meals & Recipes',
    icon: 'restaurant',
    summary: 'Your usual meals, added in one tap.',
    lede: 'Save the meals you eat again and again, and the dishes you make, from your saved foods. Then add a whole meal to your day at once.',
    steps: [
      {
        title: 'Make a recipe',
        body: 'Put together a dish from your saved foods, like scrambled eggs from three eggs and a splash of milk, and say how many servings it makes. It’s worked out per serving and sits with your saved foods.',
        Shot: RecipeShot,
      },
      {
        title: 'Build a meal',
        body: 'Pick the foods and recipes you usually have together and how much of each. Missing one? Add it right there, and it’s saved to your foods too.',
        Shot: MealShot,
      },
      {
        title: 'Add it in one tap',
        body: 'Your meals are at the top when you pick a saved food on the main screen, or tap + beside one in Meals & Recipes.',
        Shot: MealPickShot,
      },
    ],
    notes: [
      'Change a saved food and every recipe and meal with it follows.',
      'Delete a food and the recipes and meals with it keep its numbers as they were.',
      'Meals and recipes stay on this phone, like the rest of your log.',
    ],
  },
  targets: {
    title: 'Daily Targets',
    icon: 'locate',
    summary: 'Targets for your goal, every day.',
    lede: 'Calorie and macro targets for whatever you’re working toward, worked out for you or set by you.',
    steps: [
      {
        title: 'Pick your goal',
        body: 'Answer a few questions about you and how active your days are, then pick a goal: lose at one of three speeds, maintain, recomp or gain.',
        Shot: TargetsGoalShot,
      },
      {
        title: 'Or set your own',
        body: 'Already have numbers from a coach or another app? Type them in, the same every day or different for each day of the week.',
        Shot: TargetsManualShot,
      },
      {
        title: 'See what’s left',
        body: 'Your targets sit next to what you’ve logged, on their own page or right under your totals on the main screen.',
        Shot: TargetsLeftShot,
      },
    ],
    notes: [
      'Weight change is set as a share of your body weight, so it suits any size. A deficit never takes your day below a safe minimum.',
      'On days Runner fueling has a plan, its targets show on the main screen instead.',
      'Tap “How it’s worked out” to see why your targets are what they are. Everything stays on this phone. Estimates, not medical advice.',
    ],
  },
  runner: {
    title: 'Runner fueling',
    icon: 'footsteps',
    summary: 'Targets that move with your runs.',
    lede: 'Calorie and macro targets for every day of your training week, from published sports-nutrition research.',
    steps: [
      {
        title: 'Tell it about you',
        body: 'Your age, sex, weight, how active your days are and your goal: maintain, lose or recomp. A few health questions let it spot the warning signs of under-fueling.',
        Shot: RunnerProfileShot,
      },
      {
        title: 'Add your training',
        body: 'Enter your weekly mileage, your long run and which days are workouts or rest. Connect Apple Health and your runs and other workouts fill in on their own.',
        Shot: RunnerTrainingShot,
      },
      {
        title: 'Get targets for each day',
        body: 'Calories and macros sized to that day. Carbs go up on workout and long-run days and down on rest days, protein stays steady and fat fills in the rest.',
        Shot: RunnerTargetsShot,
      },
      {
        title: 'See what’s left',
        body: 'Each day shows its targets next to what you’ve logged, so you know how much more to eat.',
        Shot: RunnerLeftShot,
      },
    ],
    notes: [
      'Losing weight is slow on purpose: a small deficit on rest and easy days only, and none at all if there are signs of under-fueling.',
      'Tap “How it’s worked out” under a day’s targets to see why they are what they are. The research behind them is listed under Sources.',
      'Your profile and training stay on this phone. Estimates, not medical advice.',
    ],
  },
};

/** A feature's row in the Premium page's list. Tapping it opens how it works. */
export function FeatureRow({ feature, onPress, first }: { feature: FeatureKey; onPress: () => void; first: boolean }) {
  const { c } = useTheme();
  const f = FEATURES[feature];
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${f.title}. ${f.summary}`}
      accessibilityHint="Shows how it works"
      style={({ pressed }) => [
        styles.row,
        !first && { borderTopWidth: StyleSheet.hairlineWidth * 2, borderTopColor: c.border },
        { opacity: pressed ? 0.6 : 1 },
      ]}
    >
      <Ionicons name={f.icon} size={20} color={c.macro.p} />
      <View style={styles.rowText}>
        <Text style={[styles.rowTitle, { color: c.text }]}>{f.title}</Text>
        <Text style={[styles.rowSummary, { color: c.muted }]}>{f.summary}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={c.faint} />
    </Pressable>
  );
}

/** How a feature works: what it's for, the steps, and the small print. */
export function FeatureDetail({ feature, onBack }: { feature: FeatureKey; onBack: () => void }) {
  const { c } = useTheme();
  const f = FEATURES[feature];
  return (
    <>
      <Pressable onPress={onBack} hitSlop={10} accessibilityRole="button" style={styles.back}>
        <Ionicons name="chevron-back" size={18} color={c.muted} />
        <Text style={[styles.backLabel, { color: c.muted }]}>Back</Text>
      </Pressable>

      <View style={styles.head}>
        <Ionicons name={f.icon} size={24} color={c.macro.p} />
        <Text style={[styles.title, { color: c.text }]}>{f.title}</Text>
      </View>
      <Text style={[styles.lede, { color: c.muted }]}>{f.lede}</Text>

      <Text style={[styles.section, { color: c.muted }]}>HOW IT WORKS</Text>
      <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
        {f.steps.map((s, i) => (
          <View key={s.title} style={[styles.step, i > 0 && styles.stepGap]}>
            <View style={[styles.num, { backgroundColor: c.accent }]}>
              <Text style={[styles.numLabel, { color: c.onAccent }]}>{i + 1}</Text>
            </View>
            <View style={styles.stepText}>
              <Text style={[styles.stepTitle, { color: c.text }]}>{s.title}</Text>
              <Text style={[styles.stepBody, { color: c.muted }]}>{s.body}</Text>
              <s.Shot />
            </View>
          </View>
        ))}
      </View>

      <Text style={[styles.section, { color: c.muted }]}>GOOD TO KNOW</Text>
      <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
        {f.notes.map((n, i) => (
          <View key={n} style={[styles.note, i > 0 && styles.noteGap]}>
            <Text style={[styles.bullet, { color: c.faint }]}>•</Text>
            <Text style={[styles.noteText, { color: c.muted }]}>{n}</Text>
          </View>
        ))}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 14 },
  rowText: { flex: 1 },
  rowTitle: { fontSize: 15, fontWeight: '700' },
  rowSummary: { fontSize: 13, fontWeight: '500', lineHeight: 18, marginTop: 2 },
  back: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 2, paddingVertical: 4 },
  backLabel: { fontSize: 15, fontWeight: '600' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12, paddingHorizontal: 4 },
  title: { fontSize: 24, fontWeight: '800', letterSpacing: -0.4 },
  lede: { fontSize: 15, fontWeight: '500', lineHeight: 21, marginTop: 8, paddingHorizontal: 4 },
  section: { fontSize: 10, fontWeight: '700', letterSpacing: 1, marginTop: 22, paddingHorizontal: 4 },
  card: {
    marginTop: 8,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth * 2,
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  step: { flexDirection: 'row', gap: 12 },
  stepGap: { marginTop: 16 },
  num: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  numLabel: { fontSize: 13, fontWeight: '800' },
  stepText: { flex: 1 },
  stepTitle: { fontSize: 15, fontWeight: '700' },
  stepBody: { fontSize: 13, fontWeight: '500', lineHeight: 19, marginTop: 3 },
  note: { flexDirection: 'row', gap: 8 },
  noteGap: { marginTop: 10 },
  bullet: { fontSize: 13, fontWeight: '700', lineHeight: 19 },
  noteText: { flex: 1, fontSize: 13, fontWeight: '500', lineHeight: 19 },
});
