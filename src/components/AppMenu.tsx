import { Ionicons } from '@expo/vector-icons';
import { Fragment, useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { LINE, useTheme } from '../theme';

export type MenuItem = {
  key: string;
  label: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
  /** Starts a new group under this heading, e.g. "PREMIUM". */
  group?: string;
  /** Quieter text at the end of the row, e.g. a starting price. */
  detail?: string;
  onPress: () => void;
};

/** Where the menu button is, relative to the full-screen view the menu is drawn in. */
export type Anchor = { x: number; y: number; width: number; height: number };

/**
 * A dropdown under the menu button. Deliberately not a `<Modal>`: every item
 * opens a page sheet, and on iOS a sheet presented while another modal is
 * still dismissing never appears. As a plain overlay, closing the menu and
 * opening the page can happen in the same tap.
 */
export function AppMenu({
  anchor,
  items,
  onClose,
}: {
  anchor: Anchor | null;
  items: MenuItem[];
  onClose: () => void;
}) {
  const { c, isDark } = useTheme();
  const { width } = useWindowDimensions();
  const fade = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!anchor) {
      fade.setValue(0);
      return;
    }
    Animated.timing(fade, { toValue: 1, duration: 140, useNativeDriver: true }).start();
  }, [anchor, fade]);

  if (!anchor) return null;

  return (
    <View style={StyleSheet.absoluteFill}>
      {/* The page dims a little behind the menu, and a tap there closes it. */}
      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: isDark ? 'rgba(0,0,0,0.45)' : 'rgba(13,17,23,0.12)', opacity: fade },
        ]}
      />
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel="Close menu"
      />
      <Animated.View
        accessibilityRole="menu"
        // The shadow lives on this outer view and the clipping on the inner
        // one: on iOS a view that clips its corners also clips its own shadow.
        style={[
          styles.card,
          {
            top: anchor.y + anchor.height + 8,
            right: Math.max(width - (anchor.x + anchor.width), 12),
            shadowOpacity: isDark ? 0.5 : 0.18,
            opacity: fade,
            transform: [
              { translateY: fade.interpolate({ inputRange: [0, 1], outputRange: [-6, 0] }) },
            ],
          },
        ]}
      >
        <View style={[styles.inner, { backgroundColor: c.surface, borderColor: c.border }]}>
        {items.map((item, i) => (
          <Fragment key={item.key}>
            {item.group ? (
              <View
                accessibilityRole="header"
                style={[
                  styles.groupHead,
                  i > 0 && styles.groupHeadBorder,
                  { backgroundColor: c.bg, borderColor: c.border },
                ]}
              >
                <Text style={[styles.groupTitle, { color: c.muted }]}>{item.group}</Text>
              </View>
            ) : null}
            <Pressable
              onPress={() => {
                onClose();
                item.onPress();
              }}
              accessibilityRole="menuitem"
              style={({ pressed }) => [styles.item, pressed && { backgroundColor: c.surfaceAlt }]}
            >
              {/* Lines between items start at the labels, past the icons. */}
              {i > 0 && !item.group ? (
                <View style={[styles.separator, { backgroundColor: c.border }]} />
              ) : null}
              <Ionicons name={item.icon} size={19} color={c.muted} />
              <Text style={[styles.label, { color: c.text }]}>{item.label}</Text>
              {item.detail ? (
                <Text style={[styles.detail, { color: c.muted }]}>{item.detail}</Text>
              ) : null}
            </Pressable>
          </Fragment>
        ))}
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    position: 'absolute',
    minWidth: 230,
    borderRadius: 16,
    shadowColor: '#000',
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 8,
  },
  inner: {
    borderRadius: 16,
    borderWidth: LINE,
    overflow: 'hidden',
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  separator: { position: 'absolute', top: 0, left: 49, right: 0, height: LINE },
  label: { fontSize: 16, fontWeight: '500' },
  detail: { marginLeft: 'auto', paddingLeft: 12, fontSize: 13, fontWeight: '500' },
  groupHead: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 6, borderBottomWidth: LINE },
  groupHeadBorder: { borderTopWidth: LINE },
  groupTitle: { fontSize: 12, fontWeight: '600', letterSpacing: 0.6 },
});
