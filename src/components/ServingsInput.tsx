import { Ionicons } from '@expo/vector-icons';
import { useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { parseMacroInput, sanitizeServingsInput } from '../macroInput';
import { LINE, lift, NUMBERS, useTheme } from '../theme';
import { DoneTextInput } from './DoneTextInput';

type Props = {
  /** As typed, so "1." can be on its way to "1.5". */
  value: string;
  /** `amount` is what counts: the number typed or, with the field empty or at 0, the one from before typing. */
  onChange: (value: string, amount: number) => void;
  /** Smaller, for sitting under the main screen's fields. */
  compact?: boolean;
  /** Leave off the "servings" after the number, when a label already says it. */
  noUnit?: boolean;
  /** For a meal's ingredients: steps of one (3 eggs to 2 in a tap), down to 0, which leaves it out. */
  allowZero?: boolean;
  /** The amount that still counts while the field is empty: shown faintly, and stepped from. */
  counts?: number;
};

const STEP = 0.5;

/** Servings, typed or stepped by halves. */
export function ServingsInput({ value, onChange, compact, noUnit, allowZero, counts }: Props) {
  const { c } = useTheme();
  const n = parseMacroInput(value) || counts || 0;
  // What to go back to when the field is emptied: not the "1" passed on the way from "12".
  const before = useRef(n);
  const step = (dir: 1 | -1) => {
    // From an in-between amount like 1.25, a step lands on the next half.
    const unit = allowZero ? 1 : STEP;
    const next = dir > 0 ? Math.floor(n / unit + 1e-9) * unit + unit : Math.ceil(n / unit - 1e-9) * unit - unit;
    if (next < 0 || (next === 0 && !allowZero) || next > 99) return;
    before.current = next;
    onChange(String(next), next);
  };
  const size = compact ? 30 : 38;

  return (
    <View style={styles.row}>
      <StepButton icon="remove" size={size} disabled={allowZero ? n <= 0 : n <= STEP} onPress={() => step(-1)} label="One less serving" />
      <View
        style={[
          styles.field,
          // A fixed width: left to size itself, the field took the whole row
          // and pushed the food's name and the "servings" label out of view.
          { height: size, width: compact ? 58 : 68, backgroundColor: c.surface, borderColor: c.border },
        ]}
      >
        <DoneTextInput
          value={value}
          onFocus={() => {
            before.current = n;
          }}
          onChangeText={(v) => {
            const typed = sanitizeServingsInput(v);
            onChange(typed, parseMacroInput(typed) || before.current);
          }}
          keyboardType="decimal-pad"
          inputMode="decimal"
          placeholder={String(Math.round((counts ?? 1) * 100) / 100)}
          placeholderTextColor={c.faint}
          selectionColor={c.text}
          maxLength={5}
          selectTextOnFocus
          accessibilityLabel="Servings"
          style={[styles.input, { color: c.text, fontSize: compact ? 15 : 17 }]}
        />
      </View>
      <StepButton icon="add" size={size} disabled={n + (allowZero ? 1 : STEP) > 99} onPress={() => step(1)} label="One more serving" />
      {noUnit ? null : (
        <Text style={[styles.unit, { color: c.muted, fontSize: compact ? 12 : 13 }]}>
          {n === 1 ? 'serving' : 'servings'}
        </Text>
      )}
    </View>
  );
}

function StepButton({
  icon,
  size,
  disabled,
  onPress,
  label,
}: {
  icon: 'add' | 'remove';
  size: number;
  disabled: boolean;
  onPress: () => void;
  label: string;
}) {
  const { c, isDark } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.step,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: c.surface,
          borderColor: c.border,
          opacity: disabled ? 0.35 : pressed ? 0.6 : 1,
        },
        lift(isDark),
      ]}
    >
      <Ionicons name={icon} size={size * 0.5} color={c.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  step: {
    borderWidth: LINE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  field: {
    borderRadius: 10,
    borderWidth: LINE,
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  input: {
    width: '100%',
    minWidth: 0,
    fontWeight: '700',
    textAlign: 'center',
    padding: 0,
    fontVariant: ['tabular-nums'],
    fontFamily: NUMBERS,
  },
  unit: { fontWeight: '600', marginLeft: 2 },
});
