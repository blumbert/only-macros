import { Ionicons } from '@expo/vector-icons';
import { Fragment, useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { inset, lift, LINE, RADIUS, SPACE, TEXT, useTheme } from '../theme';

export type MenuItem = {
  key: string;
  label: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
  /** Starts a new group under this heading, e.g. "Premium". */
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
        {/* One flat card, like the pages' sections: no frame around the groups. */}
        <View
          style={[
            styles.inner,
            inset(c, isDark),
            // A shadow can't show on a black page, so in dark mode the menu is a
            // step lighter than the cards behind it, with a thin edge that keeps
            // the black Premium strip from cutting it in two.
            isDark && [lift(isDark), { borderWidth: LINE, borderColor: c.border }],
          ]}
        >
        {groups.map((group, g) => (
          <Fragment key={group.items[0].key}>
            {group.title ? (
              <Text
                accessibilityRole="header"
                // A darker strip, the page's own color, sets the heading apart.
                style={[styles.groupTitle, { color: c.muted, backgroundColor: c.bg }]}
              >
                {group.title}
              </Text>
            ) : null}
            <View style={[g === groups.length - 1 && styles.wellLast, !group.title && styles.wellUntitled]}>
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
    borderRadius: RADIUS.card,
    shadowColor: '#000',
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 8,
  },
  inner: {
    borderRadius: RADIUS.card,
    overflow: 'hidden',
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: SPACE.cardX,
    paddingVertical: 14,
  },
  separator: { position: 'absolute', top: 0, left: 49, right: SPACE.cardX, height: LINE },
  label: TEXT.row,
  detail: { ...TEXT.hint, marginLeft: 'auto', paddingLeft: 12 },
  wellUntitled: { marginTop: 4 },
  wellLast: { marginBottom: 4 },
  // Starts where the icons do.
  groupTitle: { ...TEXT.label, paddingHorizontal: SPACE.cardX, paddingVertical: 8 },
});
