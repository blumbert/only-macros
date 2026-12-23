import { Ionicons } from '@expo/vector-icons';
import { useState, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type TextStyle } from 'react-native';

import { RADIUS, SPACE, useTheme } from '../theme';

/**
 * A small circled question mark that sits beside a heading and opens the
 * explanation behind it in a card over the page, so the page itself stays
 * short. Tap outside the card, or Done, to close it.
 */
export function InfoButton({
  title,
  children,
  label,
}: {
  /** The card's heading, e.g. "How it's worked out". */
  title: string;
  children: ReactNode;
  /** What VoiceOver reads for the button; defaults to the title. */
  label?: string;
}) {
  const { c, isDark } = useTheme();
  const [open, setOpen] = useState(false);

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel={label ?? title}
        style={styles.button}
      >
        <Ionicons name="help-circle-outline" size={19} color={c.muted} />
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)} accessibilityLabel="Close">
          <Pressable
            // Taps on the card stay on the card.
            onPress={() => {}}
            style={[styles.card, { backgroundColor: isDark ? c.surface : c.bg }]}
            accessibilityViewIsModal
          >
            <View style={styles.header}>
              <Text style={[styles.title, { color: c.text }]}>{title}</Text>
              <Pressable onPress={() => setOpen(false)} hitSlop={10} accessibilityRole="button">
                <Text style={[styles.done, { color: c.text }]}>Done</Text>
              </Pressable>
            </View>
            <ScrollView style={styles.scroll} contentContainerStyle={styles.body}>
              {children}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

/** A heading with an InfoButton beside it, centered like the page's other headings. */
export function HeadingWithInfo({
  heading,
  headingStyle,
  info,
}: {
  heading: ReactNode;
  headingStyle?: StyleProp<TextStyle>;
  info: ReactNode;
}) {
  return (
    <View style={styles.headingRow}>
      <View style={styles.balance} />
      <Text style={[headingStyle, styles.heading]}>{heading}</Text>
      {info}
    </View>
  );
}

/** The question mark and the space before it. */
const INFO_ROOM = 25;

const styles = StyleSheet.create({
  button: { width: INFO_ROOM, alignItems: 'flex-end' },
  // As wide as the button, on the heading's other side, so the heading itself
  // stays centered on the page.
  balance: { width: INFO_ROOM },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center',
    padding: 20,
  },
  card: { borderRadius: RADIUS.card, maxHeight: '80%', overflow: 'hidden' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 6,
  },
  title: { fontSize: 17, fontWeight: '700', letterSpacing: -0.3, flex: 1, marginRight: 12 },
  done: { fontSize: 16, fontWeight: '600' },
  scroll: { flexGrow: 0 },
  body: { paddingHorizontal: 20, paddingBottom: 20, paddingTop: 6 },
  // The row takes the space above a heading, so the button lines up with the words.
  headingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: SPACE.section },
  heading: { marginTop: 0, marginBottom: 0 },
});
