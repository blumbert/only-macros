import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { useTheme } from '../theme';
import { SheetFrame } from './Sheet';

export type TargetsTab = 'targets' | 'runner';

const TABS: { value: TargetsTab; label: string; icon: ComponentProps<typeof Ionicons>['name'] }[] = [
  // The same icons as the menu's rows.
  { value: 'targets', label: 'Daily Targets', icon: 'locate-outline' },
  { value: 'runner', label: 'Runner fueling', icon: 'footsteps-outline' },
];

const ICON = 28;
/** The ring's distance in from the icon's edge, and the ring's and ticks' thickness. */
const RING_INSET = 3.5;
const STROKE = 1.6;
const TICK = RING_INSET + STROKE;

/**
 * The main screen button's icon for the sheet: the usual target, or while
 * today's targets come from Runner fueling, a larger drawn one (a thin ring
 * with a tick at each side) with Runner fueling's footsteps in the middle.
 * Drawn rather than taken from the icon font so the ring can be thinner and
 * wider than "locate" is.
 */
export function TargetsIcon({ color, runner }: { color: string; runner: boolean }) {
  // Without the footsteps, the plain target at its usual size.
  if (!runner) return <Ionicons name="locate-outline" size={20} color={color} />;
  const mid = ICON / 2 - STROKE / 2;
  return (
    <View style={styles.iconBox}>
      <View style={[styles.ring, { borderColor: color }]} />
      <View style={[styles.tick, { backgroundColor: color, left: mid, top: 0, width: STROKE, height: TICK }]} />
      <View style={[styles.tick, { backgroundColor: color, left: mid, bottom: 0, width: STROKE, height: TICK }]} />
      <View style={[styles.tick, { backgroundColor: color, top: mid, left: 0, height: STROKE, width: TICK }]} />
      <View style={[styles.tick, { backgroundColor: color, top: mid, right: 0, height: STROKE, width: TICK }]} />
      <Ionicons name="footsteps-outline" size={11} color={color} />
    </View>
  );
}

/**
 * Daily Targets and Runner fueling, one sheet with a tab for each at the top.
 * Switching tabs swaps the page inside without closing the sheet. Without
 * Daily Targets (Runner fueling kept from before Premium), it's Runner
 * fueling alone, titled as before; with Runner fueling turned off in
 * Settings, it's Daily Targets alone.
 *
 * `page` draws a tab's page, and is told whether the sheet has finished
 * sliding up.
 */
export function TargetsSheet({
  tab,
  onTab,
  onClose,
  targetsUnlocked,
  runnerOn,
  page,
}: {
  /** The open tab, or null while the sheet is closed. */
  tab: TargetsTab | null;
  onTab: (tab: TargetsTab) => void;
  onClose: () => void;
  targetsUnlocked: boolean;
  /** Runner fueling hasn't been turned off in Settings. */
  runnerOn: boolean;
  page: (tab: TargetsTab, shown: boolean) => ReactNode;
}) {
  const { c } = useTheme();
  // The smallest phones fit both names beside Done only without their icons.
  const icons = useWindowDimensions().width >= 360;
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (tab === null) setShown(false);
  }, [tab]);
  // The last tab open, so the page stays put while the sheet slides away.
  const last = useRef<TargetsTab>(tab ?? 'targets');
  if (tab) last.current = tab;
  const showing = last.current;

  // Folder tabs: the open one is the page's own colour, outlined, and runs
  // into the page below; the other is just its label. With only one of the
  // two to show, its name is the title instead.
  const both = targetsUnlocked && runnerOn;
  const header = both ? (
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
            {icons ? <Ionicons name={t.icon} size={15} color={color} /> : null}
            <Text numberOfLines={1} style={[styles.tabLabel, { color }]}>
              {t.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  ) : (
    <Text style={[styles.title, { color: c.text }]}>
      {showing === 'runner' ? 'Runner fueling' : 'Daily Targets'}
    </Text>
  );

  return (
    <SheetFrame
      visible={tab !== null}
      onClose={onClose}
      onShow={() => setShown(true)}
      header={header}
      tabs={both}
    >
      {page(showing, shown)}
    </SheetFrame>
  );
}

const styles = StyleSheet.create({
  iconBox: { width: ICON, height: ICON, alignItems: 'center', justifyContent: 'center' },
  ring: {
    position: 'absolute',
    left: RING_INSET,
    top: RING_INSET,
    width: ICON - RING_INSET * 2,
    height: ICON - RING_INSET * 2,
    borderRadius: ICON,
    borderWidth: STROKE,
  },
  tick: { position: 'absolute', borderRadius: STROKE / 2 },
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
  tabLabel: { fontSize: 15, fontWeight: '600' },
});
