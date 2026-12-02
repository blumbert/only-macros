import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../theme';
import { SheetFrame } from './Sheet';

export type TargetsTab = 'targets' | 'runner';

const TABS: { value: TargetsTab; label: string; icon: ComponentProps<typeof Ionicons>['name'] }[] = [
  // The same icons as the menu's rows.
  { value: 'targets', label: 'Daily Targets', icon: 'locate-outline' },
  { value: 'runner', label: 'Runner fueling', icon: 'footsteps-outline' },
];

/**
 * The main screen button's icon for the sheet: Daily Targets' target in the
 * top left, then a slash, then Runner fueling's footsteps in the bottom right.
 */
export function TargetsIcon({ color, size = 24 }: { color: string; size?: number }) {
  const icon = Math.round(size * 0.54);
  const line = size * 0.75;
  return (
    <View style={{ width: size, height: size }}>
      <Ionicons name="locate-outline" size={icon} color={color} style={styles.iconTopLeft} />
      <View
        style={[
          styles.iconSlash,
          { backgroundColor: color, height: line, top: (size - line) / 2, left: size / 2 - 0.75 },
        ]}
      />
      <Ionicons name="footsteps-outline" size={icon} color={color} style={styles.iconBottomRight} />
    </View>
  );
}

/**
 * Daily Targets and Runner fueling, one sheet with a tab for each at the top.
 * Switching tabs swaps the page inside without closing the sheet. Without
 * Daily Targets (Runner fueling kept from before Premium), it's Runner
 * fueling alone, titled as before.
 *
 * `page` draws a tab's page, and is told whether the sheet has finished
 * sliding up.
 */
export function TargetsSheet({
  tab,
  onTab,
  onClose,
  targetsUnlocked,
  page,
}: {
  /** The open tab, or null while the sheet is closed. */
  tab: TargetsTab | null;
  onTab: (tab: TargetsTab) => void;
  onClose: () => void;
  targetsUnlocked: boolean;
  page: (tab: TargetsTab, shown: boolean) => ReactNode;
}) {
  const { c } = useTheme();
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (tab === null) setShown(false);
  }, [tab]);
  // The last tab open, so the page stays put while the sheet slides away.
  const last = useRef<TargetsTab>(tab ?? 'targets');
  if (tab) last.current = tab;
  const showing = last.current;

  // Folder tabs: the open one is the page's own colour, outlined, and runs
  // into the page below; the other is just its label.
  const header = targetsUnlocked ? (
    <View style={styles.tabs} accessibilityRole="tablist">
      {TABS.map((t) => {
        const selected = t.value === showing;
        const color = selected ? c.text : c.muted;
        return (
          <Pressable
            key={t.value}
            onPress={() => onTab(t.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={t.label}
            style={({ pressed }) => [
              styles.tab,
              selected
                ? [styles.tabOpen, { backgroundColor: c.bg, borderColor: c.border }]
                : { opacity: pressed ? 0.6 : 1 },
            ]}
          >
            <Ionicons name={t.icon} size={15} color={color} />
            <Text numberOfLines={1} style={[styles.tabLabel, { color }]}>
              {t.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  ) : (
    <Text style={[styles.title, { color: c.text }]}>Runner fueling</Text>
  );

  return (
    <SheetFrame
      visible={tab !== null}
      onClose={onClose}
      onShow={() => setShown(true)}
      header={header}
      tabs={targetsUnlocked}
    >
      {page(showing, shown)}
    </SheetFrame>
  );
}

const styles = StyleSheet.create({
  iconTopLeft: { position: 'absolute', left: 0, top: 0 },
  iconBottomRight: { position: 'absolute', right: 0, bottom: 0 },
  // A "/" between them: a thin upright line turned 45° clockwise.
  iconSlash: { position: 'absolute', width: 1.5, borderRadius: 1, transform: [{ rotate: '45deg' }] },
  // Runner fueling alone: a plain title, as every sheet has.
  title: { fontSize: 18, fontWeight: '700' },
  tabs: { flexDirection: 'row' },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 40,
    paddingHorizontal: 10,
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
  },
  // Outlined on three sides; its bottom covers the bar's line.
  tabOpen: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderRightWidth: StyleSheet.hairlineWidth,
  },
  tabLabel: { fontSize: 15, fontWeight: '700' },
});
