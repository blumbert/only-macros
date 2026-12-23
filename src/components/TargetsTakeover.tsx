import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps, ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { inset, lift, RADIUS, SIZE, SPACE, TEXT, useTheme } from '../theme';

/**
 * Targets the other tab is setting instead: a card saying which one sets them,
 * with a button to use these instead, in the place of `children` (the numbers
 * card). It covers that card exactly and keeps its height, so the page never
 * moves when it comes and goes. The numbers card needs TAKEOVER_HEIGHT.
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
    <View style={styles.place}>
      <View
        style={active ? styles.hidden : undefined}
        pointerEvents={active ? 'none' : 'auto'}
        accessibilityElementsHidden={active}
        importantForAccessibility={active ? 'no-hide-descendants' : 'auto'}
      >
        {children}
      </View>
      {active ? (
          <View style={[styles.card, inset(c, isDark)]}>
            <Ionicons name={icon} size={22} color={c.text} />
            <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.title, { color: c.text }]}>
              {title}
            </Text>
            <Text style={[styles.body, { color: c.muted }]}>{body}</Text>
            {action && onAction ? (
            <Pressable
              onPress={onAction}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.button,
                lift(isDark),
                { opacity: pressed ? 0.7 : 1 },
              ]}
            >
              <Text style={[styles.buttonText, { color: c.text }]}>{action}</Text>
            </Pressable>
            ) : null}
          </View>
      ) : null}
    </View>
  );
}

/** The least height a numbers card under a takeover has: room for the takeover's own words. */
export const TAKEOVER_HEIGHT = 160;

const styles = StyleSheet.create({
  place: { marginTop: SPACE.cards },
  hidden: { opacity: 0 },
  card: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADIUS.card,
    paddingHorizontal: SPACE.cardX,
  },
  title: { fontSize: 17, fontWeight: '700', letterSpacing: -0.2, textAlign: 'center', marginTop: 8 },
  body: { ...TEXT.hint, textAlign: 'center', marginTop: 4 },
  button: {
    marginTop: 14,
    height: SIZE.small,
    borderRadius: RADIUS.field,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  buttonText: TEXT.link,
});
