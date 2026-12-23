import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps, ComponentType } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { inset, LINE, NUMBERS, RADIUS, SPACE, TEXT, useTheme } from '../theme';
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
    lede: 'No label? Describe it, get the macros.',
    steps: [
      {
        title: 'Describe it',
        body: 'Brand or restaurant, and how much.',
        Shot: SearchDescribeShot,
      },
      {
        title: 'It finds the real numbers',
        body: 'Real nutrition from the web, or a clear estimate.',
        Shot: SearchFindShot,
      },
      {
        title: 'Check it and add it',
        body: 'Adjust servings, add it, or save it.',
        Shot: SearchAddShot,
      },
    ],
    notes: [
      '60 searches a month.',
      'About 30 seconds each.',
      'Only what you type is sent.',
    ],
  },
  meals: {
    title: 'Meals & Recipes',
    icon: 'restaurant',
    summary: 'Your usual meals, added in one tap.',
    lede: 'Save your usual meals. Log them in one tap.',
    steps: [
      {
        title: 'Make a recipe',
        body: 'Macros per serving.',
        Shot: RecipeShot,
      },
      {
        title: 'Build a meal',
        body: 'Foods and recipes, in one.',
        Shot: MealShot,
      },
      {
        title: 'Add it in one tap',
        body: 'Meals are at the top of Saved food.',
        Shot: MealPickShot,
      },
    ],
    notes: [],
  },
  targets: {
    title: 'Daily Targets',
    icon: 'locate',
    summary: 'Targets for your goal, every day.',
    lede: 'Macro targets for your goal.',
    steps: [
      {
        title: 'Pick your goal',
        body: 'Lose, maintain, recomp or gain.',
        Shot: TargetsGoalShot,
      },
      {
        title: 'Or set your own',
        body: 'Type in your coach’s numbers.',
        Shot: TargetsManualShot,
      },
      {
        title: 'See what’s left',
        body: 'Right under your totals.',
        Shot: TargetsLeftShot,
      },
    ],
    notes: [
      'Never below a safe minimum.',
      'Runner fueling wins on planned days.',
      'Estimates, not medical advice.',
    ],
  },
  runner: {
    title: 'Runner fueling',
    icon: 'footsteps',
    summary: 'Targets that move with your runs.',
    lede: 'Daily macros for your training.',
    steps: [
      {
        title: 'Tell it about you',
        body: 'Age, weight, activity, goal.',
        Shot: RunnerProfileShot,
      },
      {
        title: 'Add your training',
        body: 'Mileage, long run, rest days. Or Apple Health.',
        Shot: RunnerTrainingShot,
      },
      {
        title: 'Get targets for each day',
        body: 'More carbs on big days, fewer on rest.',
        Shot: RunnerTargetsShot,
      },
      {
        title: 'See what’s left',
        body: 'Know how much more to eat.',
        Shot: RunnerLeftShot,
      },
    ],
    notes: [
      'Weight loss is slow on purpose.',
      'Backed by sports-nutrition research.',
      'Estimates, not medical advice.',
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
      style={({ pressed }) => [styles.row, { opacity: pressed ? 0.6 : 1 }]}
    >
      {first ? null : <View style={[styles.separator, { backgroundColor: c.border }]} />}
      <View style={styles.rowIcon}>
        <Ionicons name={f.icon} size={20} color={c.macro.p} />
      </View>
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
  const { c, isDark } = useTheme();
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

      <Text style={[styles.section, { color: c.muted }]}>How It Works</Text>
      <View style={[styles.card, inset(c, isDark)]}>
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

      {f.notes.length > 0 ? (
        <>
          <Text style={[styles.section, { color: c.muted }]}>Good to Know</Text>
          <View style={[styles.card, inset(c, isDark)]}>
            {f.notes.map((n, i) => (
              <View key={n} style={[styles.note, i > 0 && styles.noteGap]}>
                <Text style={[styles.bullet, { color: c.faint }]}>•</Text>
                <Text style={[styles.noteText, { color: c.muted }]}>{n}</Text>
              </View>
            ))}
          </View>
        </>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: SPACE.cardX, paddingVertical: 14 },
  // Starts where the words do: the card's side, the icon's column, the gap.
  separator: { position: 'absolute', top: 0, left: SPACE.cardX + 24 + 12, right: SPACE.cardX, height: LINE },
  // One width for every icon, so they share a center line.
  rowIcon: { width: 24, alignItems: 'center' },
  rowText: { flex: 1 },
  rowTitle: TEXT.row,
  rowSummary: { ...TEXT.hint, marginTop: 2 },
  back: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 2, paddingVertical: 4 },
  backLabel: TEXT.link,
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12, paddingHorizontal: 4 },
  title: { fontSize: 24, fontWeight: '700', letterSpacing: -0.4 },
  lede: { fontSize: 15, fontWeight: '500', lineHeight: 21, marginTop: 8, paddingHorizontal: 4 },
  section: { ...TEXT.label, marginTop: SPACE.section, paddingHorizontal: 4 },
  card: {
    marginTop: 8,
    borderRadius: RADIUS.card,
    paddingHorizontal: SPACE.cardX,
    paddingVertical: SPACE.cardY,
  },
  step: { flexDirection: 'row', gap: 12 },
  stepGap: { marginTop: 16 },
  // Lifted so its center meets the center of the step's title.
  num: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: -2 },
  numLabel: { fontSize: 13, fontWeight: '600', fontVariant: ['tabular-nums'], fontFamily: NUMBERS },
  stepText: { flex: 1 },
  stepTitle: TEXT.row,
  stepBody: { ...TEXT.hint, marginTop: 2 },
  note: { flexDirection: 'row', gap: 8 },
  noteGap: { marginTop: 10 },
  bullet: TEXT.hint,
  noteText: { ...TEXT.hint, flex: 1 },
});
