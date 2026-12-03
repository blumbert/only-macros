import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { setAppearance, useAppearance, type AppearanceChoice } from '../appearance';
import type { Profile } from '../fueling/model';
import type { Units, useRunner } from '../fueling/profile';
import type { useTargets } from '../targets/store';
import { useTheme } from '../theme';
import { heightText, weightText } from './DailyTargetsSheet';
import { RunnerProfileForm } from './RunnerProfileForm';
import { Segmented } from './Segmented';
import { Sheet } from './Sheet';
import { ACTIVITY_OPTIONS, GOAL_LABELS, TargetsProfileForm, type Prefill } from './TargetsProfileForm';

type Props = {
  visible: boolean;
  onClose: () => void;
  targets: ReturnType<typeof useTargets>;
  runner: ReturnType<typeof useRunner>;
  /** Daily Targets is unlocked, so its details can be filled in here. */
  targetsUnlocked: boolean;
  /** Runner fueling is unlocked, so its profile can be filled in here. */
  runnerUnlocked: boolean;
};

const APPEARANCE: { value: AppearanceChoice; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

const RUNNER_GOALS: Record<Profile['goal'], string> = {
  maintain: 'Maintain',
  lose: 'Lose',
  recomp: 'Recomp',
  gain: 'Gain',
};

/**
 * Settings, from the menu: light or dark, and the two profiles the targets
 * pages use, each edited here with the same form as on its own page.
 */
export function SettingsSheet({ visible, onClose, targets, runner, targetsUnlocked, runnerUnlocked }: Props) {
  const { c } = useTheme();
  const appearance = useAppearance();
  const [editing, setEditing] = useState<'details' | 'runner' | null>(null);

  // Daily Targets' questionnaire starts from the runner profile, as on its own page.
  const prefill: Prefill = runner.profile
    ? {
        sex: runner.profile.sex,
        age: runner.profile.age,
        weightKg: runner.profile.weightKg,
        bodyFat: runner.profile.bodyFat,
      }
    : null;

  const details = targets.profile;
  const detailsLines = details
    ? [
        `${details.sex === 'male' ? 'Male' : 'Female'} · ${details.age} · ${heightText(details.heightCm, targets.units)} · ${weightText(details.weightKg, targets.units)}`,
        ACTIVITY_OPTIONS.find((a) => a.value === details.activity)?.label ?? '',
        `Goal: ${GOAL_LABELS[details.goal]}`,
      ]
    : [];
  const runnerProfile = runner.profile;
  const runnerLines = runnerProfile
    ? [
        `${runnerProfile.sex === 'female' ? 'Female' : 'Male'} · ${runnerProfile.age} · ${weightText(runnerProfile.weightKg, runner.units)}`,
        `Goal: ${RUNNER_GOALS[runnerProfile.goal]}`,
      ]
    : [];

  const title =
    editing === 'details' ? 'Your details' : editing === 'runner' ? 'Runner profile' : 'Settings';

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      onShow={() => setEditing(null)}
      title={title}
      contentKey={editing ?? 'settings'}
    >
      {editing === 'details' ? (
        <TargetsProfileForm
          initial={details}
          prefill={prefill}
          units={details ? targets.units : runner.units}
          onSave={(profile, units: Units) => {
            targets.setDetails(profile, units);
            setEditing(null);
          }}
          onCancel={() => setEditing(null)}
        />
      ) : editing === 'runner' ? (
        <RunnerProfileForm
          initial={runnerProfile}
          units={runner.units}
          onSave={(profile, units) => {
            runner.setProfile(profile, units);
            setEditing(null);
          }}
          onCancel={() => setEditing(null)}
        />
      ) : (
        <>
          <Text style={[styles.section, { color: c.muted }]}>APPEARANCE</Text>
          <Segmented
            options={APPEARANCE}
            value={appearance}
            onChange={setAppearance}
            accessibilityLabel="Appearance"
          />
          <Text style={[styles.hint, { color: c.faint }]}>
            {appearance === 'system'
              ? 'Light or dark, the same as your iPhone.'
              : `Always ${appearance}, whatever your iPhone is set to.`}
          </Text>

          {targetsUnlocked || runnerUnlocked ? (
            <Text style={[styles.section, { color: c.muted }]}>PROFILES</Text>
          ) : null}
          {targetsUnlocked && targets.hydrated ? (
            <ProfileCard
              heading="YOUR DETAILS"
              usedBy="For Daily Targets."
              lines={detailsLines}
              onEdit={() => setEditing('details')}
            />
          ) : null}
          {runnerUnlocked && runner.hydrated ? (
            <ProfileCard
              heading="RUNNER PROFILE"
              usedBy="For Runner fueling."
              lines={runnerLines}
              onEdit={() => setEditing('runner')}
            />
          ) : null}
        </>
      )}
    </Sheet>
  );
}

function ProfileCard({
  heading,
  usedBy,
  lines,
  onEdit,
}: {
  heading: string;
  usedBy: string;
  lines: string[];
  onEdit: () => void;
}) {
  const { c } = useTheme();
  const empty = lines.length === 0;
  return (
    <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
      <View style={styles.cardHead}>
        <Text style={[styles.eyebrow, { color: c.muted }]}>{heading}</Text>
        <Pressable onPress={onEdit} hitSlop={10} accessibilityRole="button">
          <Text style={[styles.edit, { color: c.text }]}>{empty ? 'Set up' : 'Edit'}</Text>
        </Pressable>
      </View>
      {empty ? (
        <Text style={[styles.line, { color: c.muted }]}>Not filled in yet.</Text>
      ) : (
        lines.map((l) => (
          <Text key={l} style={[styles.line, { color: c.text }]}>
            {l}
          </Text>
        ))
      )}
      <Text style={[styles.usedBy, { color: c.faint }]}>{usedBy}</Text>
    </View>
  );
}

const hairline = StyleSheet.hairlineWidth * 2;

const styles = StyleSheet.create({
  section: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
    marginTop: 18,
    marginBottom: 8,
    paddingHorizontal: 4,
  },
  hint: { fontSize: 12, fontWeight: '500', lineHeight: 16, marginTop: 8, paddingHorizontal: 4 },
  card: {
    borderRadius: 20,
    borderWidth: hairline,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: 12,
  },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  eyebrow: { fontSize: 10, fontWeight: '700', letterSpacing: 1 },
  edit: { fontSize: 14, fontWeight: '700' },
  line: { fontSize: 14, fontWeight: '600', lineHeight: 20 },
  usedBy: { fontSize: 12, fontWeight: '500', marginTop: 8 },
});
