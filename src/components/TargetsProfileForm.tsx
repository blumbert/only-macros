import { useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import type { Sex } from '../fueling/model';
import type { Units } from '../fueling/profile';
import type { BodyProfile } from '../targets/model';
import { TARGET_RULES, type ActivityLevel, type TargetGoal } from '../targets/rules';
import { inset, LINE, NUMBERS, RADIUS, SIZE, SPACE, TEXT, useTheme } from '../theme';
import { DoneTextInput } from './DoneTextInput';
import { Segmented } from './Segmented';

const KG_PER_LB = 0.45359237;
const CM_PER_IN = 2.54;

/** What can be carried over from Runner fueling, so it isn't typed twice. */
export type Prefill = { sex: Sex; age: number; weightKg: number; bodyFat?: number; goal?: TargetGoal } | null;

type Props = {
  initial: BodyProfile | null;
  prefill: Prefill;
  units: Units;
  onSave: (profile: BodyProfile, units: Units) => void;
  onCancel?: () => void;
};

export const ACTIVITY_OPTIONS: { value: ActivityLevel; label: string; detail: string }[] = [
  { value: 'sedentary', label: 'Mostly sitting', detail: 'Desk job, little exercise' },
  { value: 'light', label: 'Lightly active', detail: 'Some walking, or exercise 1–3 days a week' },
  { value: 'moderate', label: 'Moderately active', detail: 'On your feet a lot, or exercise 3–5 days a week' },
  { value: 'active', label: 'Very active', detail: 'Physical job, or hard exercise most days' },
  { value: 'veryActive', label: 'Extremely active', detail: 'Physical job and hard training' },
];

export const GOAL_LABELS: Record<TargetGoal, string> = {
  loseFaster: 'Lose, faster',
  loseSteady: 'Lose, steady',
  loseGently: 'Lose, gently',
  maintain: 'Maintain',
  recomp: 'Recomp',
  gainLean: 'Gain, lean',
  gainFaster: 'Gain, faster',
};

const GOAL_ORDER: TargetGoal[] = [
  'loseFaster',
  'loseSteady',
  'loseGently',
  'maintain',
  'recomp',
  'gainLean',
  'gainFaster',
];

const trim = (n: number) => String(Math.round(n * 10) / 10);

/** "about 0.85 lb a week" for a goal, from the weight typed so far. */
export function weeklyText(goal: TargetGoal, weightKg: number | null, units: Units): string {
  const share = TARGET_RULES.weeklyChange[goal];
  if (goal === 'maintain') return 'Stay where you are';
  if (goal === 'recomp') return 'Same weight, more muscle';
  if (!weightKg) return `${trim(Math.abs(share) * 100)}% of your weight a week`;
  const amount = Math.abs(share) * (units === 'imperial' ? weightKg / KG_PER_LB : weightKg);
  const shown = amount >= 1 ? trim(amount) : String(Math.round(amount * 20) / 20);
  return `About ${shown} ${units === 'imperial' ? 'lb' : 'kg'} a week`;
}

export function TargetsProfileForm({ initial, prefill, units: initialUnits, onSave, onCancel }: Props) {
  const { c, isDark } = useTheme();
  const from = initial ?? prefill;
  const imperialStart = initialUnits === 'imperial';

  const [units, setUnits] = useState<Units>(initialUnits);
  const [sex, setSex] = useState<Sex | null>(from?.sex ?? null);
  const [age, setAge] = useState(from ? String(from.age) : '');
  const [weight, setWeight] = useState(
    from ? trim(imperialStart ? from.weightKg / KG_PER_LB : from.weightKg) : '',
  );
  const startIn = initial ? initial.heightCm / CM_PER_IN : null;
  const [feet, setFeet] = useState(startIn !== null ? String(Math.floor(Math.round(startIn) / 12)) : '');
  const [inches, setInches] = useState(startIn !== null ? String(Math.round(startIn) % 12) : '');
  const [cm, setCm] = useState(initial ? String(Math.round(initial.heightCm)) : '');
  const [bodyFat, setBodyFat] = useState(from?.bodyFat ? trim(from.bodyFat * 100) : '');
  const [activity, setActivity] = useState<ActivityLevel | null>(initial?.activity ?? null);
  const [goal, setGoal] = useState<TargetGoal>(from?.goal ?? 'maintain');
  const [pregnant, setPregnant] = useState(initial?.pregnant ?? false);
  const [error, setError] = useState<string | null>(null);

  const weightN = parseFloat(weight);
  const weightKg =
    Number.isFinite(weightN) && weightN > 0 ? (units === 'imperial' ? weightN * KG_PER_LB : weightN) : null;

  const heightCm = (): number | null => {
    if (units === 'metric') {
      const n = parseFloat(cm);
      return Number.isFinite(n) && n > 0 ? n : null;
    }
    const ft = parseInt(feet, 10);
    const inch = inches.trim() ? parseFloat(inches) : 0;
    if (!Number.isFinite(ft) || ft <= 0 || !Number.isFinite(inch) || inch < 0 || inch >= 12) return null;
    return (ft * 12 + inch) * CM_PER_IN;
  };

  // Switching units converts what's already typed rather than reinterpreting it.
  const changeUnits = (next: Units) => {
    if (next === units) return;
    const h = heightCm();
    if (weightKg) setWeight(trim(next === 'imperial' ? weightKg / KG_PER_LB : weightKg));
    if (h) {
      if (next === 'metric') setCm(String(Math.round(h)));
      else {
        const total = Math.round(h / CM_PER_IN);
        setFeet(String(Math.floor(total / 12)));
        setInches(String(total % 12));
      }
    }
    setUnits(next);
  };

  const submit = () => {
    const ageN = parseInt(age, 10);
    const h = heightCm();
    const fatN = bodyFat.trim() ? parseFloat(bodyFat) : null;

    if (!sex) return setError('Choose male or female.');
    if (!Number.isFinite(ageN) || ageN < 10 || ageN > 100) return setError('Enter your age.');
    if (!h) return setError('Enter your height.');
    if (h < 100 || h > 250) return setError('That height looks off. Check the units.');
    if (!weightKg) return setError('Enter your weight.');
    if (weightKg < 25 || weightKg > 300) return setError('That weight looks off. Check the units.');
    if (fatN !== null && (!Number.isFinite(fatN) || fatN < 3 || fatN > 60)) {
      return setError('Body fat should be between 3 and 60%, or left blank.');
    }
    if (!activity) return setError('Choose how active a typical day is.');

    setError(null);
    onSave(
      {
        sex,
        age: ageN,
        heightCm: h,
        weightKg,
        ...(fatN !== null ? { bodyFat: fatN / 100 } : {}),
        activity,
        goal,
        pregnant: sex === 'female' && pregnant,
      },
      units,
    );
  };

  const field = (
    value: string,
    onChange: (v: string) => void,
    label: string,
    suffix: string,
    placeholder: string,
    spoken = label,
  ) => (
    <View style={styles.fieldWrap}>
      <Text style={[styles.fieldLabel, { color: c.muted }]}>{label}</Text>
      <View style={[styles.field, { backgroundColor: c.surface, borderColor: c.border }]}>
        <DoneTextInput
          value={value}
          onChangeText={(v) => {
            onChange(v.replace(/[^0-9.]/g, ''));
            setError(null);
          }}
          keyboardType="decimal-pad"
          inputMode="decimal"
          placeholder={placeholder}
          placeholderTextColor={c.faint}
          maxLength={5}
          accessibilityLabel={spoken}
          style={[styles.fieldInput, { color: c.text }]}
        />
        <Text style={[styles.suffix, { color: c.faint }]}>{suffix}</Text>
      </View>
    </View>
  );

  return (
    <View style={[styles.card, inset(c, isDark)]}>
      <Section first label="Units" color={c.muted} />
      <Segmented
        accessibilityLabel="Units"
        value={units}
        onChange={changeUnits}
        options={[
          { value: 'imperial', label: 'ft · lb' },
          { value: 'metric', label: 'cm · kg' },
        ]}
      />

      <Section label="About You" color={c.muted} />
      <Segmented
        accessibilityLabel="Sex"
        value={sex}
        onChange={(v) => {
          setSex(v);
          setError(null);
        }}
        options={[
          { value: 'female', label: 'Female' },
          { value: 'male', label: 'Male' },
        ]}
      />
      <View style={styles.fieldRow}>
        {field(age, setAge, 'Age', 'yrs', '35')}
        {field(weight, setWeight, 'Weight', units === 'imperial' ? 'lb' : 'kg', units === 'imperial' ? '170' : '77')}
      </View>
      <View style={styles.fieldRow}>
        {units === 'imperial' ? (
          // Feet and inches share one half, so body fat sits under weight.
          <View style={styles.fieldPair}>
            {field(feet, setFeet, 'Height', 'ft', '5', 'Height, feet')}
            {field(inches, setInches, ' ', 'in', '10', 'Height, inches')}
          </View>
        ) : (
          field(cm, setCm, 'Height', 'cm', '178')
        )}
        {field(bodyFat, setBodyFat, 'Body fat', '%', 'optional')}
      </View>

      <Section label="A Typical Day" color={c.muted} />
      <Segmented
        vertical
        accessibilityLabel="How active a typical day is"
        value={activity}
        onChange={(v) => {
          setActivity(v);
          setError(null);
        }}
        options={ACTIVITY_OPTIONS}
      />

      <Section label="Goal" color={c.muted} />
      <Segmented
        vertical
        accessibilityLabel="Goal"
        value={goal}
        onChange={setGoal}
        options={GOAL_ORDER.map((g) => ({
          value: g,
          label: GOAL_LABELS[g],
          detail: weeklyText(g, weightKg, units),
        }))}
      />

      {sex === 'female' ? (
        <View style={styles.switchRow}>
          <Text style={[styles.switchLabel, { color: c.text }]}>Pregnant or breastfeeding</Text>
          <Switch
            value={pregnant}
            onValueChange={setPregnant}
            accessibilityLabel="Pregnant or breastfeeding"
          />
        </View>
      ) : null}
      {sex === 'female' && pregnant ? (
        <Text style={[styles.hint, { color: c.muted }]}>
          Maintenance only. Check with your doctor.
        </Text>
      ) : null}

      {error ? <Text style={[styles.error, { color: c.macro.c }]}>{error}</Text> : null}

      <Pressable
        onPress={submit}
        accessibilityRole="button"
        style={({ pressed }) => [styles.save, { backgroundColor: c.accent, opacity: pressed ? 0.75 : 1 }]}
      >
        <Text style={[styles.saveLabel, { color: c.onAccent }]}>{initial ? 'Save' : 'See my targets'}</Text>
      </Pressable>
      {onCancel ? (
        <Pressable onPress={onCancel} accessibilityRole="button" style={styles.cancel} hitSlop={8}>
          <Text style={[styles.cancelLabel, { color: c.muted }]}>Cancel</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function Section({ label, color, first }: { label: string; color: string; first?: boolean }) {
  return <Text style={[styles.section, first && styles.sectionFirst, { color }]}>{label}</Text>;
}

const styles = StyleSheet.create({
  card: {
    borderRadius: RADIUS.card,
    borderWidth: LINE,
    paddingHorizontal: SPACE.cardX,
    paddingVertical: SPACE.cardY,
  },
  section: { ...TEXT.label, marginTop: SPACE.section, marginBottom: 8 },
  sectionFirst: { marginTop: 0 },
  fieldRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
  fieldPair: { flex: 1, flexDirection: 'row', gap: 8 },
  fieldWrap: { flex: 1 },
  fieldLabel: { ...TEXT.label, marginBottom: 6 },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADIUS.field,
    borderWidth: LINE,
    paddingHorizontal: 10,
    height: SIZE.field,
  },
  // minWidth 0 lets the box shrink to its share of the row on the web too.
  fieldInput: { flex: 1, minWidth: 0, fontSize: 15, fontWeight: '600', fontVariant: ['tabular-nums'], fontFamily: NUMBERS, padding: 0 },
  suffix: { fontSize: 12, fontWeight: '600', marginLeft: 4 },
  hint: { ...TEXT.hint, marginTop: 8 },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginTop: 16,
  },
  switchLabel: { ...TEXT.row, flex: 1 },
  error: { ...TEXT.label, marginTop: 14 },
  save: {
    marginTop: SPACE.section,
    height: SIZE.button,
    borderRadius: RADIUS.button,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveLabel: { ...TEXT.button },
  // Its tap area runs a little into the card's bottom padding, so the word sits evenly.
  cancel: {
    alignSelf: 'center',
    height: SIZE.small,
    paddingHorizontal: 20,
    justifyContent: 'center',
    marginTop: 8,
    marginBottom: -8,
  },
  cancelLabel: { ...TEXT.link },
});
