import { Pressable, StyleSheet, Text, View } from 'react-native';

import { LINE, useTheme } from '../theme';

/** `detail` is a second, smaller line under the label, in stacked rows only. */
type Option<T extends string> = { value: T; label: string; detail?: string };

type Props<T extends string> = {
  options: Option<T>[];
  value: T | null;
  onChange: (value: T) => void;
  /** Stacked full-width rows, for options too long to sit side by side. */
  vertical?: boolean;
  accessibilityLabel: string;
};

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  vertical,
  accessibilityLabel,
}: Props<T>) {
  const { c, isDark } = useTheme();
  if (!vertical) {
    // Side by side: one track with the picked option raised in it, like the
    // iPhone's own segmented controls.
    return (
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={accessibilityLabel}
        style={[styles.track, { backgroundColor: c.surfaceAlt }]}
      >
        {options.map((o) => {
          const selected = o.value === value;
          return (
            <Pressable
              key={o.value}
              onPress={() => onChange(o.value)}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              style={({ pressed }) => [
                styles.segment,
                selected && [styles.thumb, { backgroundColor: isDark ? c.faint : c.well }],
                { opacity: pressed && !selected ? 0.6 : 1 },
              ]}
            >
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.75}
                style={[styles.label, { color: selected ? c.text : c.muted }]}
              >
                {o.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    );
  }
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      style={styles.column}
    >
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            style={({ pressed }) => [
              styles.option,
              styles.optionVertical,
              {
                backgroundColor: selected ? c.accent : c.surfaceAlt,
                borderColor: selected ? c.accent : c.border,
                opacity: pressed ? 0.7 : 1,
              },
            ]}
          >
            <Text style={[styles.label, styles.labelVertical, { color: selected ? c.onAccent : c.text }]}>
              {o.label}
            </Text>
            {o.detail ? (
              <Text style={[styles.detail, { color: selected ? c.onAccent : c.muted }]}>{o.detail}</Text>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    height: 40,
    padding: 3,
    borderRadius: 12,
  },
  segment: {
    flex: 1,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  thumb: {
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  column: { gap: 6 },
  option: {
    borderRadius: 12,
    borderWidth: LINE,
    justifyContent: 'center',
  },
  optionVertical: { minHeight: 42, paddingHorizontal: 14, paddingVertical: 10 },
  label: { fontSize: 14, fontWeight: '600', textAlign: 'center' },
  labelVertical: { textAlign: 'left' },
  detail: { fontSize: 12, fontWeight: '500', marginTop: 2, opacity: 0.85 },
});
