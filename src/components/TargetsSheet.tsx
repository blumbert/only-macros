import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../theme';
import { SheetFrame } from './Sheet';

export type TargetsTab = 'targets' | 'runner';

const TABS: { value: TargetsTab; label: string }[] = [
  { value: 'targets', label: 'Daily Targets' },
  { value: 'runner', label: 'Runner fueling' },
];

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

  const header = targetsUnlocked ? (
    <View
      style={[styles.tabs, { backgroundColor: c.surfaceAlt, borderColor: c.border }]}
      accessibilityRole="tablist"
    >
      {TABS.map((t) => {
        const selected = t.value === showing;
        return (
          <Pressable
            key={t.value}
            onPress={() => onTab(t.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            style={({ pressed }) => [
              styles.tab,
              selected && [styles.tabSelected, { backgroundColor: c.surface, borderColor: c.border }],
              { opacity: pressed && !selected ? 0.6 : 1 },
            ]}
          >
            <Text
              numberOfLines={1}
              style={[styles.tabLabel, { color: selected ? c.text : c.muted }]}
            >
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
    <SheetFrame visible={tab !== null} onClose={onClose} onShow={() => setShown(true)} header={header}>
      {page(showing, shown)}
    </SheetFrame>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 18, fontWeight: '700' },
  // Sized so the bar is no taller than a titled sheet's.
  tabs: {
    flexDirection: 'row',
    borderRadius: 11,
    borderWidth: StyleSheet.hairlineWidth * 2,
    padding: 2,
    marginVertical: -6,
  },
  tab: {
    height: 30,
    paddingHorizontal: 12,
    borderRadius: 9,
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabSelected: {
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 2,
    shadowOffset: { width: 0, height: 1 },
  },
  tabLabel: { fontSize: 14, fontWeight: '700' },
});
