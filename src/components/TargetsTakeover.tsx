import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps, ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { lift, LINE, useTheme } from '../theme';

const hairline = LINE;

/**
 * Targets the other tab is setting instead: `children` grayed out and out of
 * reach, under a card saying which one sets them, with a button to use these
 * instead. Daily Targets and Runner fueling each wrap their targets in one.
 */
export function TargetsTakeover({
  active,
  icon,
  title,
  body,
  action,
  onAction,
  children,
}: {
  active: boolean;
  icon: ComponentProps<typeof Ionicons>['name'];
  title: string;
  body: string;
  /** A button to use these instead; none when there's nothing to choose. */
  action?: string;
  onAction?: () => void;
  children: ReactNode;
}) {
  const { c, isDark } = useTheme();
  return (
    <View>
      <View
        style={active ? styles.grayed : undefined}
        pointerEvents={active ? 'none' : 'auto'}
        accessibilityElementsHidden={active}
        importantForAccessibility={active ? 'no-hide-descendants' : 'auto'}
      >
        {children}
      </View>
      {active ? (
        <View style={styles.wrap} pointerEvents="box-none">
          <View style={[styles.card, { backgroundColor: c.bg, borderColor: c.border }]}>
            <Ionicons name={icon} size={22} color={c.text} />
            <Text style={[styles.title, { color: c.text }]}>{title}</Text>
            <Text style={[styles.body, { color: c.muted }]}>{body}</Text>
            {action && onAction ? (
            <Pressable
              onPress={onAction}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.button,
                lift(isDark),
                { borderColor: c.border, backgroundColor: c.surface, opacity: pressed ? 0.7 : 1 },
              ]}
            >
              <Text style={[styles.buttonText, { color: c.text }]}>{action}</Text>
            </Pressable>
            ) : null}
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  grayed: { opacity: 0.3 },
  wrap: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    alignItems: 'center',
    borderRadius: 20,
    borderWidth: LINE,
    paddingHorizontal: 18,
    paddingVertical: 18,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
  },
  title: { fontSize: 17, fontWeight: '700', textAlign: 'center', marginTop: 8 },
  body: { fontSize: 13, fontWeight: '500', lineHeight: 18, textAlign: 'center', marginTop: 6 },
  button: {
    marginTop: 14,
    borderRadius: 12,
    borderWidth: hairline,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  buttonText: { fontSize: 15, fontWeight: '600' },
});
