import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import {
  Animated,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { NewsKey } from '../whatsNew';
import { inset, lift, LINE, page, RADIUS, SIZE, SPACE, TEXT, useTheme } from '../theme';
import { DaysShot } from './DaysShot';
import { CardLook } from './FeatureShots';
import { MonthShot } from './MonthShot';
import { PickShot } from './PickShot';

type IconName = ComponentProps<typeof Ionicons>['name'];

export type WhatsNewPage = {
  key: string;
  title: string;
  body?: string;
  /** Marked as part of Premium. */
  premium?: boolean;
  /** A picture of it, drawn like the app (see FeatureShots). */
  picture?: ReactNode;
  /** Or one that runs to the popup's edges, drawn for its width and side room. */
  wide?: (width: number, gutter: number) => ReactNode;
  /** Smaller things, a line each, in place of a picture. */
  list?: { icon: IconName; text: string }[];
  /** Somewhere to try it. Pressing it closes the popup. */
  action?: { label: string; onPress: () => void; detail?: string };
};

const STAGE_PADDING = 0;

/**
 * The pictures are drawn small, for the narrower places they also go; here one
 * is drawn at SHOT_WIDTH and scaled up to fill the page's width. Each gets at
 * least SHOT_HEIGHT (the tallest, about), centred, so the text under them
 * starts at the same place on every page.
 */
const SHOT_WIDTH = 270;
const SHOT_HEIGHT = 192;
const PAGE_PADDING = 20;

function Stage({ width, children }: { width: number; children: ReactNode }) {
  const [natural, setNatural] = useState(SHOT_HEIGHT);
  const scale = width / SHOT_WIDTH;
  const height = Math.round(Math.max(natural, SHOT_HEIGHT) * scale);
  return (
    <View style={{ width, height }}>
      <View
        onLayout={(e) => setNatural(e.nativeEvent.layout.height)}
        style={{
          position: 'absolute',
          width: SHOT_WIDTH,
          // Scaling is about the centre, so centre the unscaled picture first.
          left: (width - SHOT_WIDTH) / 2,
          top: (height - natural) / 2,
          transform: [{ scale }],
        }}
      >
        {children}
      </View>
    </View>
  );
}

/**
 * What's new in 1.0.13, a page for each of `keys`: the main screen's cards
 * slide back to earlier days, several saved foods can be added at once, and the
 * Calendar has the month's average macros.
 */
export function whatsNewPages(o: {
  keys: NewsKey[];
  /** Whether the person's own totals show targets, so it reads and looks like theirs. */
  rings: boolean;
}): WhatsNewPage[] {
  // Two short lines each, so the pages come out the same height.
  const pages: Record<NewsKey, WhatsNewPage> = {
    days: {
      key: 'days',
      title: 'Past Days',
      body: 'Swipe to yesterday and earlier.\nAdd what you missed.',
      wide: (width, gutter) => <DaysShot width={width} gutter={gutter} rings={o.rings} />,
    },
    several: {
      key: 'several',
      title: 'Select Multiple Foods',
      body: 'Set the servings for each.\nAdd them all at once.',
      wide: (width, gutter) => <PickShot width={width} gutter={gutter} />,
    },
    calendar: {
      key: 'calendar',
      title: 'Monthly Averages',
      body: o.rings
        ? 'See them in the Calendar.\nTap a day for its targets.'
        : 'Carbs, protein and fat.\nSee them in the Calendar.',
      wide: (width, gutter) => <MonthShot width={width} gutter={gutter} />,
    },
  };
  return o.keys.map((k) => pages[k]);
}

/**
 * The What's new popup: a card over the main screen with a page for each new
 * thing, swiped through or stepped with Next. Deliberately not a `<Modal>`,
 * like the menu: its links open page sheets, and on iOS a sheet presented
 * while another modal is still closing never appears.
 */
export function WhatsNew({
  visible,
  pages,
  onClose,
}: {
  visible: boolean;
  pages: WhatsNewPage[];
  onClose: () => void;
}) {
  const { c, isDark } = useTheme();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const cardWidth = Math.min(width - 32, 400);

  // Kept on screen while it fades out.
  const [shown, setShown] = useState(visible);
  const appear = useRef(new Animated.Value(0)).current;
  const scrollX = useRef(new Animated.Value(0)).current;
  const pager = useRef<ScrollView>(null);
  const [index, setIndex] = useState(0);
  // The tallest wide picture's height: each gets that, so the titles line up.
  const [tallest, setTallest] = useState(0);
  const measured = (h: number) => setTallest((t) => Math.max(t, h));
  /** The page Next is sliding to, until it's there. */
  const heading = useRef<number | null>(null);

  useEffect(() => {
    if (visible) {
      Keyboard.dismiss();
      setShown(true);
      setIndex(0);
      setTallest(0);
      heading.current = null;
      scrollX.setValue(0);
      appear.setValue(0);
      Animated.spring(appear, { toValue: 1, useNativeDriver: true, speed: 11, bounciness: 7 }).start();
      return;
    }
    Animated.timing(appear, { toValue: 0, duration: 160, useNativeDriver: true }).start(({ finished }) => {
      if (finished) setShown(false);
    });
  }, [visible, appear, scrollX]);

  if (!shown) return null;

  const last = index >= pages.length - 1;
  const next = () => {
    // From the page it's heading to, so a quick second tap isn't lost mid-slide.
    const from = Math.max(index, heading.current ?? index);
    if (from >= pages.length - 1) {
      // Done only once the last page is showing, not while it's sliding in.
      if (last) onClose();
      return;
    }
    heading.current = from + 1;
    pager.current?.scrollTo({ x: (from + 1) * cardWidth, animated: true });
  };
  const onScroll = Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], {
    useNativeDriver: false,
    listener: (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const i = Math.round(e.nativeEvent.contentOffset.x / cardWidth);
      if (i === heading.current) heading.current = null;
      setIndex((prev) => (prev === i ? prev : i));
    },
  });

  const fade = appear.interpolate({ inputRange: [0, 1], outputRange: [0, 1], extrapolate: 'clamp' });
  const scale = appear.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] });
  const rise = appear.interpolate({ inputRange: [0, 1], outputRange: [28, 0] });

  return (
    <View style={StyleSheet.absoluteFill} accessibilityViewIsModal>
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: isDark ? 'rgba(0,0,0,0.6)' : 'rgba(13,17,23,0.42)', opacity: fade },
        ]}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessible={false} />
      </Animated.View>

      <View
        pointerEvents="box-none"
        style={[styles.center, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 12 }]}
      >
        <Animated.View
          accessibilityLabel="What’s new"
          style={[
            styles.card,
            {
              width: cardWidth,
              maxHeight: height - insets.top - insets.bottom - 24,
              ...page(c, isDark),
              opacity: fade,
              transform: [{ translateY: rise }, { scale }],
            },
          ]}
        >
          <View style={styles.top}>
            <Text style={[styles.newLabel, { color: c.text }]} accessibilityRole="header">
              What’s New
            </Text>
            <Pressable
              onPress={onClose}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel="Close"
              style={[styles.close, { backgroundColor: c.surface, borderColor: c.border }, lift(isDark)]}
            >
              <Ionicons name="close" size={16} color={c.muted} />
            </Pressable>
          </View>

          <Animated.ScrollView
            ref={pager}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onScroll={onScroll}
            onScrollBeginDrag={() => {
              heading.current = null;
            }}
            scrollEventThrottle={16}
            style={{ width: cardWidth }}
            // Every page as tall as the tallest, so a shorter one can centre itself.
            contentContainerStyle={styles.pages}
          >
            {pages.map((p) => (
              <Page
                key={p.key}
                page={p}
                width={cardWidth}
                badge={pages.some((o) => o.premium)}
                tallest={tallest}
                onPicture={measured}
              />
            ))}
          </Animated.ScrollView>

          <View style={styles.footer}>
            {pages.length > 1 ? (
              <View style={styles.dots} accessibilityLabel={`Page ${index + 1} of ${pages.length}`}>
                {pages.map((p, i) => {
                  const range = [(i - 1) * cardWidth, i * cardWidth, (i + 1) * cardWidth];
                  return (
                    <Animated.View
                      key={p.key}
                      style={[
                        styles.dot,
                        {
                          backgroundColor: c.text,
                          width: scrollX.interpolate({ inputRange: range, outputRange: [6, 20, 6], extrapolate: 'clamp' }),
                          opacity: scrollX.interpolate({ inputRange: range, outputRange: [0.25, 1, 0.25], extrapolate: 'clamp' }),
                        },
                      ]}
                    />
                  );
                })}
              </View>
            ) : null}
            <Pressable
              onPress={next}
              accessibilityRole="button"
              style={({ pressed }) => [styles.button, { backgroundColor: c.accent, opacity: pressed ? 0.8 : 1 }]}
            >
              <Text style={[styles.buttonLabel, { color: c.onAccent }]}>{last ? 'Done' : 'Next'}</Text>
            </Pressable>
          </View>

          {/* The edge, drawn over the card so it doesn't narrow the pages. */}
          <View pointerEvents="none" style={[styles.edge, { borderColor: c.border }]} />
        </Animated.View>
      </View>
    </View>
  );
}

function Page({
  page,
  width,
  badge,
  tallest,
  onPicture,
}: {
  page: WhatsNewPage;
  width: number;
  badge: boolean;
  tallest: number;
  onPicture: (height: number) => void;
}) {
  const { c, isDark } = useTheme();
  return (
    // A page of smaller things has no picture, so it sits in the middle of the space.
    <View style={[styles.page, !page.picture && !page.wide && styles.pageCentered, { width }]}>
      {page.picture ? (
        // The picture sits on the same flat card as the app's own sections, no frame.
        <View style={[styles.stage, inset(c, isDark)]}>
          <CardLook.Provider value={styles.shotCard}>
            <Stage width={width - PAGE_PADDING * 2 - STAGE_PADDING * 2}>{page.picture}</Stage>
          </CardLook.Provider>
        </View>
      ) : null}
      {page.wide ? (
        <View style={[styles.wide, { minHeight: tallest }]}>
          <View onLayout={(e) => onPicture(e.nativeEvent.layout.height)}>{page.wide(width, PAGE_PADDING)}</View>
        </View>
      ) : null}
      {/* Held in place on every page if any has it, so the titles line up as you swipe. */}
      {badge ? (
        <View
          style={[styles.premium, !page.premium && styles.hidden]}
          accessibilityElementsHidden={!page.premium}
          importantForAccessibility={page.premium ? 'auto' : 'no-hide-descendants'}
        >
          <Ionicons name="star" size={11} color={c.macro.p} />
          <Text style={[styles.premiumText, { color: c.macro.p }]}>Premium</Text>
        </View>
      ) : null}
      <Text style={[styles.title, !badge && styles.titleAlone, { color: c.text }]} maxFontSizeMultiplier={1.4}>
        {page.title}
      </Text>
      <Text style={[styles.body, { color: c.muted }]} maxFontSizeMultiplier={1.4}>
        {page.body ?? ''}
      </Text>
      {page.list?.length ? (
        // The rows together in one well, a line between each.
        <View style={[styles.list, inset(c, isDark)]}>
          {page.list.map((item, i) => (
            <View
              key={item.text}
              style={[styles.item, i > 0 && { borderTopWidth: LINE, borderTopColor: c.border }]}
            >
              <View style={[styles.itemIcon, { backgroundColor: c.surface }]}>
                <Ionicons name={item.icon} size={18} color={c.text} />
              </View>
              <Text style={[styles.itemText, { color: c.text }]} maxFontSizeMultiplier={1.4}>
                {item.text}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
      {page.action ? (
        <Pressable onPress={page.action.onPress} hitSlop={8} accessibilityRole="button" style={styles.action}>
          <Text style={[styles.actionLabel, { color: c.macro.p }]}>{page.action.label}</Text>
          <Ionicons name="arrow-forward" size={15} color={c.macro.p} />
          {page.action.detail ? (
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
              style={[styles.actionDetail, { color: c.muted }]}
            >
              {page.action.detail}
            </Text>
          ) : null}
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  card: {
    borderRadius: 28,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 10 },
  },
  edge: { ...StyleSheet.absoluteFillObject, borderRadius: 28, borderWidth: LINE },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 12,
  },
  newLabel: { fontSize: 34, fontWeight: '800', lineHeight: 40, letterSpacing: -0.8 },
  close: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: LINE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pages: { alignItems: 'stretch' },
  // flexGrow for the web, which wraps each page of a paging scroll in a box of its own.
  page: { flexGrow: 1, paddingHorizontal: PAGE_PADDING },
  pageCentered: { justifyContent: 'center', paddingBottom: 12 },
  premium: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 14 },
  hidden: { opacity: 0 },
  wide: { marginHorizontal: -PAGE_PADDING, justifyContent: 'center' },
  stage: { borderRadius: RADIUS.card, padding: STAGE_PADDING, overflow: 'hidden' },
  // The picture's cards take the display's own look: no frame of their own.
  shotCard: { borderRadius: 0, borderWidth: 0, padding: SPACE.cardX, backgroundColor: 'transparent', boxShadow: 'none' },
  premiumText: { fontSize: 12, fontWeight: '700', letterSpacing: 0 },
  title: { fontSize: 22, fontWeight: '700', letterSpacing: -0.4, marginTop: 4 },
  titleAlone: { marginTop: 18 },
  body: { fontSize: 15, fontWeight: '500', lineHeight: 21, marginTop: 4, minHeight: 21 },
  list: { marginTop: 10, borderRadius: RADIUS.card, overflow: 'hidden' },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  itemIcon: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  itemText: { flex: 1, fontSize: 15, fontWeight: '600', lineHeight: 20 },
  // At the foot of the page, so it's as far from the dots on every one.
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    maxWidth: '100%',
    gap: 5,
    marginTop: 'auto',
    paddingTop: 14,
    paddingBottom: 4,
  },
  actionLabel: TEXT.link,
  actionDetail: { ...TEXT.hint, flexShrink: 1, marginLeft: 6 },
  footer: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 20 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginBottom: 14 },
  dot: { height: 6, borderRadius: 3 },
  button: { height: SIZE.button, borderRadius: RADIUS.button, alignItems: 'center', justifyContent: 'center' },
  buttonLabel: TEXT.button,
});
