import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from 'react-native';

import type { Totals } from '../storage';
import { TotalsPanel } from './TotalsPanel';

const GOAL = { c: 250, p: 150, f: 70, kcal: 2230 };
const DAYS: { label: string; totals: Totals }[] = [
  { label: 'Yesterday', totals: { c: 238, p: 151, f: 64 } },
  { label: 'Today', totals: { c: 120, p: 82, f: 31 } },
];

/**
 * What's New's picture of sliding between days: the main screen's own totals
 * card, going from today to yesterday and back by itself. `width` is the
 * popup's, so the cards come in from its edges. Held partway for someone who
 * has motion turned down.
 */
export function DaysShot({ width, gutter, rings }: { width: number; gutter: number; rings: boolean }) {
  // 0 is today, 1 yesterday.
  const back = useRef(new Animated.Value(0)).current;
  const [still, setStill] = useState<boolean | null>(null);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled().then(
      (on) => alive && setStill(on),
      () => alive && setStill(false),
    );
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (still === null) return;
    if (still) return back.setValue(0.35);
    const slide = (toValue: number, delay: number) =>
      Animated.timing(back, {
        toValue,
        delay,
        duration: 650,
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver: true,
      });
    const loop = Animated.loop(Animated.sequence([slide(1, 1100), slide(0, 1900)]));
    loop.start();
    return () => loop.stop();
  }, [still, back]);

  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden
      style={[styles.window, { width }]}
    >
      <Animated.View
        style={[
          styles.row,
          {
            width: DAYS.length * width,
            transform: [{ translateX: back.interpolate({ inputRange: [0, 1], outputRange: [-width, 0] }) }],
          },
        ]}
      >
        {DAYS.map((d) => (
          <View key={d.label} style={{ width, paddingHorizontal: gutter }}>
            <TotalsPanel
              totals={d.totals}
              dayLabel={d.label}
              goal={rings ? GOAL : null}
              width={width - 2 * gutter}
            />
          </View>
        ))}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  window: { overflow: 'hidden' },
  row: { flexDirection: 'row' },
});
