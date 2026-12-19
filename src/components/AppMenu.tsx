import { Ionicons } from '@expo/vector-icons';
import { Fragment, useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { inset, LINE, page, RADIUS, useTheme } from '../theme';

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

  // Items run in groups: a new one starts at each item with a heading.
  const groups: { title?: string; items: MenuItem[] }[] = [];
  for (const item of items) {
    if (item.group || groups.length === 0) groups.push({ title: item.group, items: [item] });
    else groups[groups.length - 1].items.push(item);
  }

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
        <View style={[styles.inner, page(c, isDark)]}>
        {groups.map((group, g) => (
          <Fragment key={group.items[0].key}>
            {group.title ? (
              <Text
                accessibilityRole="header"
                style={[styles.groupTitle, { color: c.muted }]}
              >
                {group.title}
              </Text>
            ) : null}
            {/* Each group's rows sit sunk into one well, like the pages' sections. */}
            <View
              style={[
                inset(c, isDark),
                styles.well,
                g === groups.length - 1 && styles.wellLast,
                !group.title && styles.wellUntitled,
              ]}
            >
              {group.items.map((item, i) => (
                <Pressable
                  key={item.key}
                  onPress={() => {
                    onClose();
                    item.onPress();
                  }}
                  accessibilityRole="menuitem"
                  style={({ pressed }) => [styles.item, pressed && { backgroundColor: c.track }]}
                >
                  {/* Lines between items start at the labels, past the icons. */}
                  {i > 0 ? (
                    <View style={[styles.separator, { backgroundColor: c.border }]} />
                  ) : null}
                  <Ionicons name={item.icon} size={19} color={c.muted} />
                  <Text style={[styles.label, { color: c.text }]}>{item.label}</Text>
                  {item.detail ? (
                    <Text style={[styles.detail, { color: c.muted }]}>{item.detail}</Text>
                  ) : null}
                </Pressable>
              ))}
            </View>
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
  well: { marginHorizontal: 8, borderRadius: RADIUS.field, overflow: 'hidden' },
  wellUntitled: { marginTop: 8 },
  wellLast: { marginBottom: 8 },
  groupTitle: {
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 6,
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.6,
  },
});
