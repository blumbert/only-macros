import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { setAppearance, useAppearance, type AppearanceChoice } from '../appearance';
import { WHATS_NEW_VERSION } from '../whatsNew';
import type { Profile } from '../fueling/model';
import type { Units, useRunner } from '../fueling/profile';
import type { useTargets } from '../targets/store';
import { useTheme } from '../theme';
import { heightText, weightText } from './DailyTargetsSheet';
import { LIFESTYLE_OPTIONS, RunnerProfileForm, type RunnerPrefill } from './RunnerProfileForm';
import { Segmented } from './Segmented';
import { Sheet } from './Sheet';
import { ACTIVITY_OPTIONS, GOAL_LABELS, TargetsProfileForm, type Prefill } from './TargetsProfileForm';

type Props = {
  visible: boolean;
  onClose: () => void;
  /** Linked to the runner store: saving the details updates the runner profile too. */
  targets: ReturnType<typeof useTargets>;
  /** Linked to the targets store, the same way round. */
  runner: ReturnType<typeof useRunner>;
  /** Daily Targets is unlocked, so its questions can be answered here. */
  targetsUnlocked: boolean;
  /** Runner fueling is unlocked, so its questions can be answered here. */
  runnerUnlocked: boolean;
  detailsPrefill: Prefill;
  runnerPrefill: RunnerPrefill;
  /** Shows the What's new popup again, over the main screen. */
  onWhatsNew: () => void;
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

const BONE: Record<Profile['bone'], string> = {
  none: 'No bone stress injuries',
  oneLowRisk: 'One bone stress injury',
  oneHighRisk: 'A hip, pelvis or sacrum bone stress injury',
  twoOrMore: 'Two or more bone stress injuries',
};

/**
 * Settings, from the menu: light or dark, the answers about you that Daily
 * Targets and Runner fueling share, Runner fueling's own questions, and
 * turning Runner fueling off for someone who doesn't run.
 */
export function SettingsSheet({
  visible,
  onClose,
  targets,
  runner,
  targetsUnlocked,
  runnerUnlocked,
  detailsPrefill,
  runnerPrefill,
  onWhatsNew,
}: Props) {
  const { c } = useTheme();
  const appearance = useAppearance();
  const [editing, setEditing] = useState<'details' | 'runner' | null>(null);

  const runnerOn = !runner.off;
  const details = targets.profile;
  const runnerProfile = runner.profile;

  // About you is edited with Daily Targets' questions where it's unlocked
  // (they include height and a typical day), otherwise Runner fueling's.
  const aboutForm = targetsUnlocked ? 'details' : 'runner';
  const showAbout = targetsUnlocked || (runnerUnlocked && runnerOn);

  const aboutLines: string[] = [];
  if (details && targetsUnlocked) {
    aboutLines.push(
      `${details.sex === 'male' ? 'Male' : 'Female'} · ${details.age} · ${heightText(details.heightCm, targets.units)} · ${weightText(details.weightKg, targets.units)}${
        details.bodyFat !== undefined ? ` · ${Math.round(details.bodyFat * 100)}% body fat` : ''
      }`,
      ACTIVITY_OPTIONS.find((a) => a.value === details.activity)?.label ?? '',
      `Goal: ${GOAL_LABELS[details.goal]}`,
    );
  } else if (runnerProfile) {
    aboutLines.push(
      `${runnerProfile.sex === 'female' ? 'Female' : 'Male'} · ${runnerProfile.age} · ${weightText(runnerProfile.weightKg, runner.units)}${
        runnerProfile.bodyFat !== undefined ? ` · ${Math.round(runnerProfile.bodyFat * 100)}% body fat` : ''
      }`,
      `Goal: ${RUNNER_GOALS[runnerProfile.goal]}`,
    );
  }

  const runnerLines = runnerProfile
    ? [
        `Outside training: ${(LIFESTYLE_OPTIONS.find((o) => o.value === runnerProfile.lifestyle)?.label ?? '').toLowerCase()}`,
        BONE[runnerProfile.bone],
      ]
    : [];
  // Without Daily Targets, About you is the runner profile, so its own
  // questions go on the same card rather than a second one.
  if (!targetsUnlocked) aboutLines.push(...runnerLines);

  const title =
    editing === 'details' ? 'About you' : editing === 'runner' ? 'Runner profile' : 'Settings';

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
          prefill={detailsPrefill}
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
          prefill={runnerPrefill}
          units={runnerProfile ? runner.units : targets.units}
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

          {showAbout && targets.hydrated && runner.hydrated ? (
            <>
              <Text style={[styles.section, { color: c.muted }]}>ABOUT YOU</Text>
              <Card
                lines={aboutLines}
                note={
                  targetsUnlocked && runnerUnlocked && runnerOn
                    ? 'Daily Targets and Runner fueling both use these. Runner fueling keeps any deficit small, to protect your training.'
                    : undefined
                }
                onEdit={() => setEditing(aboutForm)}
              />
            </>
          ) : null}

          <Text style={[styles.section, { color: c.muted }]}>RUNNER FUELING</Text>
          <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
            <View style={styles.switchRow}>
              <View style={styles.flex}>
                <Text style={[styles.switchLabel, { color: c.text }]}>Runner fueling</Text>
                <Text style={[styles.switchHint, { color: c.faint }]}>
                  {runnerOn
                    ? 'Targets that move with your runs. Turn it off if you don’t run.'
                    : 'Off: it’s gone from the menu and the targets page. Anything you entered is kept.'}
                </Text>
              </View>
              <Switch
                value={runnerOn}
                onValueChange={(on) => runner.setOff(!on)}
                accessibilityLabel="Runner fueling"
              />
            </View>
          </View>
          {runnerOn && runnerUnlocked && targetsUnlocked && runner.hydrated ? (
            <Card
              heading="RUNNER PROFILE"
              lines={runnerLines}
              onEdit={() => setEditing('runner')}
            />
          ) : null}

          <Text style={[styles.section, { color: c.muted }]}>ONLY MACROS</Text>
          <Pressable
            onPress={onWhatsNew}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.card,
              styles.linkRow,
              { backgroundColor: c.surface, borderColor: c.border, opacity: pressed ? 0.6 : 1 },
            ]}
          >
            <Text style={[styles.switchLabel, styles.flex, { color: c.text }]}>
              What’s new in {WHATS_NEW_VERSION}
            </Text>
            <Ionicons name="chevron-forward" size={18} color={c.faint} />
          </Pressable>
        </>
      )}
    </Sheet>
  );
}

function Card({
  heading,
  lines,
  note,
  onEdit,
}: {
  heading?: string;
  lines: string[];
  note?: string;
  onEdit: () => void;
}) {
  const { c } = useTheme();
  const empty = lines.length === 0;
  return (
    <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
      <View style={styles.cardHead}>
        <View style={styles.flex}>
          {heading ? <Text style={[styles.eyebrow, { color: c.muted }]}>{heading}</Text> : null}
          {empty ? (
            <Text style={[styles.line, { color: c.muted }]}>Not filled in yet.</Text>
          ) : (
            lines.map((l) => (
              <Text key={l} style={[styles.line, { color: c.text }]}>
                {l}
              </Text>
            ))
          )}
        </View>
        <Pressable onPress={onEdit} hitSlop={10} accessibilityRole="button">
          <Text style={[styles.edit, { color: c.text }]}>{empty ? 'Set up' : 'Edit'}</Text>
        </Pressable>
      </View>
      {note ? <Text style={[styles.note, { color: c.faint }]}>{note}</Text> : null}
    </View>
  );
}

const hairline = StyleSheet.hairlineWidth * 2;

const styles = StyleSheet.create({
  flex: { flex: 1 },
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
  cardHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  eyebrow: { fontSize: 10, fontWeight: '700', letterSpacing: 1, marginBottom: 6 },
  edit: { fontSize: 14, fontWeight: '700' },
  line: { fontSize: 14, fontWeight: '600', lineHeight: 20 },
  note: { fontSize: 12, fontWeight: '500', lineHeight: 16, marginTop: 10 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  switchLabel: { fontSize: 15, fontWeight: '600' },
  switchHint: { fontSize: 12, fontWeight: '500', lineHeight: 16, marginTop: 3 },
});
