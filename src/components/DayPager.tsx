import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  AppState,
  Keyboard,
  Platform,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ViewStyle,
} from 'react-native';

import { addDays, daysBefore, type DayKey } from '../date';

/** How far back the main screen slides. The Calendar reaches the rest. */
export const DAYS_BACK = 365;
/** Away from the app this long, it opens on today again, so food isn't added to an old day by mistake. */
const AWAY_MS = 5 * 60_000;
/** How long the page takes to scroll up before the room under a shorter day goes. */
const SCROLL_MS = 350;
/** Longer than the slide back to today takes. */
const SLIDE_MS = 700;

type Props = {
  today: DayKey;
  /** Days back from today: 0 is today. */
  back: number;
  onBack: (back: number) => void;
  /** Something is open over the page, for the day it shows: it stays put meanwhile. */
  busy: boolean;
  /**
   * The cards are about to get this much shorter. Scrolls the page up first if
   * it's further down than it will reach, and says whether it did.
   */
  onShorten: (by: number) => boolean;
  /** Room at each side of the cards, so they slide to the screen's edge. */
  gutter: number;
  maxWidth: number;
  children: (day: DayKey) => ReactNode;
};

/**
 * The main screen's cards, a day at a time, side by side: today last, and
 * earlier days to its left, a swipe each. Only today, the day showing and the
 * ones beside it are drawn, each at a fixed place, so nothing shifts as they
 * come and go. The day showing sets the height; while a slide is under way
 * there's room for the ones beside it too.
 */
export function DayPager({ today, back, onBack, busy, onShorten, gutter, maxWidth, children }: Props) {
  const window = useWindowDimensions();
  const [measured, setMeasured] = useState<number | null>(null);
  const width = measured ?? Math.min(window.width, maxWidth);
  const scroll = useRef<ScrollView>(null);
  // Where it opens: today. Only ever the first width's, as a change to it would move the pages.
  const [start] = useState(() => ({ x: DAYS_BACK * width, y: 0 }));
  // `back`, as of the last scroll rather than the last render.
  const backRef = useRef(back);
  // The width the pages were last put in place for. Until then, a scroll
  // position says nothing about which day is showing.
  const placed = useRef(0);

  // Each drawn day's height, and the room held for the tallest while sliding.
  const heights = useRef(new Map<string, number>()).current;
  const [room, setRoom] = useState(0);
  const letGo = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(letGo.current), []);
  // Today's page stays today's when the date changes; an earlier one belongs to its date.
  const pageKey = (b: number) => (b === 0 ? 'today' : addDays(today, -b));
  const heightOf = (b: number) => heights.get(pageKey(b)) ?? 0;

  const show = (next: number) => {
    if (next === backRef.current) return;
    backRef.current = next;
    onBack(next);
  };

  const goTo = (b: number, animated: boolean) =>
    scroll.current?.scrollTo({ x: (DAYS_BACK - b) * width, y: 0, animated });

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (placed.current !== width) return;
    // An iPad's window changed size, and the pages aren't in their new places yet.
    if (Math.abs(e.nativeEvent.layoutMeasurement.width - width) > 1) return;
    const at = Math.round(e.nativeEvent.contentOffset.x / width);
    show(Math.max(0, Math.min(DAYS_BACK, DAYS_BACK - at)));
  };

  /** Whether a scroll position is right on a day, not between two. */
  const onPage = (x: number) => Math.abs(x / width - Math.round(x / width)) < 0.005;

  const holdRoom = (...days: number[]) => {
    clearTimeout(letGo.current);
    setRoom(Math.max(...days.map(heightOf)));
  };
  const settle = () => {
    clearTimeout(letGo.current);
    const spare = room - heightOf(backRef.current);
    if (spare > 0 && onShorten(spare)) letGo.current = setTimeout(() => setRoom(0), SCROLL_MS);
    else setRoom(0);
  };

  const goToday = () => {
    Keyboard.dismiss();
    holdRoom(backRef.current, 0);
    // In case the slide's end isn't reported.
    letGo.current = setTimeout(() => latest.current.settle(), SLIDE_MS);
    // A slide from the day before; from further back, straight there.
    const near = backRef.current === 1;
    if (!near) show(0);
    goTo(0, near);
  };
  const latest = useRef({ goToday, goTo, show, settle, busy });
  latest.current = { goToday, goTo, show, settle, busy };

  // A new day, or a while away: back to today.
  const lastToday = useRef(today);
  useEffect(() => {
    if (lastToday.current === today) return;
    const passed = daysBefore(lastToday.current, today);
    lastToday.current = today;
    if (backRef.current === 0) return;
    if (!latest.current.busy) return latest.current.goToday();
    // Stay on the same date, now that much further back.
    const same = Math.max(0, Math.min(DAYS_BACK, backRef.current + passed));
    latest.current.show(same);
    latest.current.goTo(same, false);
  }, [today]);
  useEffect(() => {
    let left: number | null = null;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background') left = Date.now();
      if (state !== 'active') return;
      const away = left !== null && Date.now() - left > AWAY_MS;
      if (away && backRef.current !== 0 && !latest.current.busy) latest.current.goToday();
      left = null;
    });
    return () => subscription.remove();
  }, []);

  // Today stays drawn, so going back is instant. In date order, so it comes last.
  const shown = [...new Set([0, back - 1, back, back + 1])]
    .filter((b) => b >= 0 && b <= DAYS_BACK)
    .sort((a, b) => b - a);

  return (
    <ScrollView
      ref={scroll}
      horizontal
      pagingEnabled={!WEB}
      directionalLockEnabled
      showsHorizontalScrollIndicator={false}
      scrollsToTop={false}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      contentOffset={start}
      contentContainerStyle={[styles.row, { width: (DAYS_BACK + 1) * width }]}
      onLayout={(e) => setMeasured(e.nativeEvent.layout.width || null)}
      onContentSizeChange={() => {
        if (placed.current === width) return;
        goTo(backRef.current, false);
        placed.current = width;
      }}
      scrollEventThrottle={16}
      onScroll={onScroll}
      onScrollBeginDrag={() => {
        const b = backRef.current;
        holdRoom(b - 1, b, b + 1);
      }}
      onScrollEndDrag={(e) => {
        onScroll(e);
        // Let go right on a day and staying there: nothing is left to slide, so no slide ends.
        const { contentOffset, targetContentOffset } = e.nativeEvent;
        const stays = Math.abs((targetContentOffset?.x ?? contentOffset.x) - contentOffset.x) < 1;
        if (stays && onPage(contentOffset.x)) settle();
      }}
      onMomentumScrollEnd={(e) => {
        onScroll(e);
        // Between days, a finger caught it: that drag's end settles it.
        if (onPage(e.nativeEvent.contentOffset.x)) settle();
      }}
      style={[{ marginHorizontal: -gutter, minHeight: room }, snap.pager]}
    >
      {shown.map((b) => {
        const day = addDays(today, -b);
        const left = (DAYS_BACK - b) * width;
        return (
          <View
            key={pageKey(b)}
            collapsable={false}
            aria-hidden={b !== back}
            onLayout={(e) => heights.set(pageKey(b), e.nativeEvent.layout.height)}
            // The day showing is laid out in the row, giving it its height; the rest sit beside it.
            style={[
              { width, paddingHorizontal: gutter },
              b === back ? { marginLeft: left } : [styles.beside, { left }],
              snap.page,
            ]}
          >
            {children(day)}
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { alignItems: 'flex-start' },
  beside: { position: 'absolute', top: 0 },
});

// The web copy (the store screenshots) wraps each child to page it, which loses
// their places, so there the browser snaps to the pages itself.
const WEB = Platform.OS === 'web';
const snap = (WEB
  ? { pager: { scrollSnapType: 'x mandatory' }, page: { scrollSnapAlign: 'start' } }
  : { pager: null, page: null }) as { pager: ViewStyle | null; page: ViewStyle | null };
