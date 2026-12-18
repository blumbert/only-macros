import { forwardRef, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { LINE, lift, NUMBERS, RADIUS, useTheme } from '../theme';
import { DoneTextInput } from './DoneTextInput';

type Props = {
  letter: string;
  name: string;
  color: string;
  value: string;
  onChangeText: (value: string) => void;
};

export const MacroField = forwardRef<TextInput, Props>(function MacroField(
  { letter, name, color, value, onChangeText },
  ref,
) {
  const { c, isDark } = useTheme();
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.wrap}>
      <View
        style={[
          styles.card,
          lift(isDark),
          { backgroundColor: c.surface, borderColor: c.border },
        ]}
      >
        {/* The focus ring sits over the edge, so nothing inside moves. */}
        {focused ? (
          <View pointerEvents="none" style={[styles.ring, { borderColor: color }]} />
        ) : null}
        <Text style={[styles.letter, { color }]}>{letter}</Text>
        <DoneTextInput
          ref={ref}
          value={value}
          onChangeText={onChangeText}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          keyboardType="decimal-pad"
          inputMode="decimal"
          placeholder="0"
          placeholderTextColor={c.faint}
          selectionColor={color}
          maxLength={6}
          returnKeyType="done"
          accessibilityLabel={`${name} in grams`}
          style={[styles.input, { color: c.text }]}
        />
        <Text style={[styles.unit, { color: c.faint }]}>grams</Text>
      </View>
    </View>
  );
});


const styles = StyleSheet.create({
  wrap: { flex: 1 },
  card: {
    borderRadius: RADIUS.card - 2,
    borderWidth: LINE,
    paddingTop: 14,
    paddingBottom: 12,
    alignItems: 'center',
  },
  ring: {
    ...StyleSheet.absoluteFillObject,
    margin: -LINE,
    borderRadius: RADIUS.card - 2,
    borderWidth: 1.5,
  },
  letter: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  input: {
    width: '100%',
    fontSize: 34,
    fontWeight: '600',
    letterSpacing: -0.4,
    textAlign: 'center',
    paddingVertical: 4,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
    fontFamily: NUMBERS,
  },
  unit: {
    fontSize: 12,
    fontWeight: '500',
  },
});
