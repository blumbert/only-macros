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

import { useTheme, type MacroKey } from '../theme';
import { WHATS_NEW_VERSION } from '../whatsNew';
import { HealthShot, RunnerOutsideShot, SettingsShot, TargetsLeftShot } from './FeatureShots';

type IconName = ComponentProps<typeof Ionicons>['name'];

export type WhatsNewPage = {
  key: string;
  title: string;
  body?: string;
  /** Marked as part of Premium. */
  premium?: boolean;
  /** A picture of it, drawn like the app (see FeatureShots). */
  picture?: ReactNode;
  /** The colour the picture sits on: a macro's, or Apple Health's. */
  tint?: MacroKey | 'health';
  /** Smaller things, a line each, in place of a picture. */
  list?: { icon: IconName; text: string }[];
  /** Somewhere to try it. Pressing it closes the popup. */
  action?: { label: string; onPress: () => void };
};

/** Apple Health's heart. */
const HEALTH_RED = '#FF2D55';

/** The pictures fill the stage they're on, with no gap above. */
const ON_STAGE = { marginTop: 0, alignSelf: 'stretch' } as const;

/**
 * What's new in 1.0.11, for this person. Runner fueling's page is only for
 * people using it. The actions are left out when it's opened from Settings.
 */
export function whatsNewPages(o: {
  targetsUnlocked: boolean;
  runnerUnlocked: boolean;
  runnerOn: boolean;
  targetsSetUp: boolean;
  open?: { targets: () => void; runner: () => void; settings: () => void };
}): WhatsNewPage[] {
  const runner = o.runnerUnlocked && o.runnerOn;
  const pages: WhatsNewPage[] = [
    {
      key: 'targets',
      premium: true,
      tint: 'p',
      title: 'Daily Targets',
      body: 'Answer a few questions about you and your goal, or type in your own numbers, and get daily calorie and macro targets. Show them under your daily totals to see what’s left.',
      picture: <TargetsLeftShot goal style={ON_STAGE} />,
      action: o.open && {
        label: !o.targetsUnlocked ? 'See Premium' : o.targetsSetUp ? 'Open Daily Targets' : 'Set up Daily Targets',
        onPress: o.open.targets,
      },
    },
    {
      key: 'health',
      premium: true,
      tint: 'health',
      title: 'Calories burned, from Apple Health',
      body: 'Daily Targets can follow what you really burn, from your last week in Apple Health, and keep your weight up to date from it too.',
      picture: <HealthShot style={ON_STAGE} />,
    },
    {
      key: 'settings',
      tint: 'f',
      title: 'Settings',
      body: [
        'Light, dark, or the same as your iPhone.',
        o.targetsUnlocked ? 'Your details are in one place, shared by Daily Targets and Runner fueling.' : null,
        'Don’t run? Turn Runner fueling off and it’s out of the way.',
      ]
        .filter(Boolean)
        .join(' '),
      picture: <SettingsShot about={o.targetsUnlocked || runner} style={ON_STAGE} />,
      action: o.open && { label: 'Open Settings', onPress: o.open.settings },
    },
  ];
  if (runner) {
    pages.push({
      key: 'runner',
      tint: 'c',
      title: 'Runner fueling',
      body: o.targetsUnlocked
        ? 'On days your training plan covers, it sets your targets, and you can switch that off. Plus a new Gain goal for building back, and a clearer question about how active you are outside training.'
        : 'A new Gain goal for building back, and a clearer question about how active you are outside training, which Apple Health’s calories burned can answer for you.',
      picture: <RunnerOutsideShot style={ON_STAGE} />,
      action: o.open && { label: 'Open Runner fueling', onPress: o.open.runner },
    });
  }
  pages.push({
    key: 'more',
    title: 'Also new',
    list: [
      ...(o.targetsUnlocked && runner
        ? [{ icon: 'locate-outline' as const, text: 'Daily Targets and Runner fueling share one button at the top of the main screen.' }]
        : []),
      { icon: 'scan-outline', text: 'Scan a label: the camera shows where to fit the label.' },
      { icon: 'text-outline', text: 'A new title on the main screen.' },
    ],
  });
  return pages;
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
  /** The page Next is sliding to, until it's there. */
  const heading = useRef<number | null>(null);

  useEffect(() => {
    if (visible) {
      Keyboard.dismiss();
      setShown(true);
      setIndex(0);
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
          accessibilityLabel={`What’s new in ${WHATS_NEW_VERSION}`}
          style={[
            styles.card,
            {
              width: cardWidth,
              maxHeight: height - insets.top - insets.bottom - 24,
              backgroundColor: c.surface,
              opacity: fade,
              transform: [{ translateY: rise }, { scale }],
            },
          ]}
        >
          <View style={styles.top}>
            <View style={[styles.pill, { backgroundColor: c.surfaceAlt }]}>
              <Text style={[styles.pillText, { color: c.text }]}>NEW IN {WHATS_NEW_VERSION}</Text>
            </View>
            <Pressable
              onPress={onClose}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel="Close"
              style={[styles.close, { backgroundColor: c.surfaceAlt }]}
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
              <Page key={p.key} page={p} width={cardWidth} />
            ))}
          </Animated.ScrollView>

          <View style={styles.footer}>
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

function Page({ page, width }: { page: WhatsNewPage; width: number }) {
  const { c } = useTheme();
  const tint = page.tint === 'health' ? HEALTH_RED : page.tint ? c.macro[page.tint] : null;
  return (
    // A page of smaller things has no picture, so it sits in the middle of the space.
    <View style={[styles.page, !page.picture && styles.pageCentered, { width }]}>
      {page.picture ? (
        <View style={[styles.stage, { backgroundColor: tint ? tint + '24' : c.surfaceAlt }]}>{page.picture}</View>
      ) : null}
      {page.premium ? (
        <View style={styles.premium}>
          <Ionicons name="star" size={11} color={c.macro.p} />
          <Text style={[styles.premiumText, { color: c.macro.p }]}>PREMIUM</Text>
        </View>
      ) : null}
      <Text
        style={[
          styles.title,
          !page.premium && (page.picture ? styles.titleAlone : styles.titleTop),
          { color: c.text },
        ]}
        maxFontSizeMultiplier={1.4}
      >
        {page.title}
      </Text>
      {page.body ? (
        <Text style={[styles.body, { color: c.muted }]} maxFontSizeMultiplier={1.4}>
          {page.body}
        </Text>
      ) : null}
      {page.list?.map((item) => (
        <View key={item.text} style={[styles.item, { backgroundColor: c.surfaceAlt }]}>
          <View style={[styles.itemIcon, { backgroundColor: c.surface }]}>
            <Ionicons name={item.icon} size={18} color={c.text} />
          </View>
          <Text style={[styles.itemText, { color: c.text }]} maxFontSizeMultiplier={1.4}>
            {item.text}
          </Text>
        </View>
      ))}
      {page.action ? (
        <Pressable onPress={page.action.onPress} hitSlop={8} accessibilityRole="button" style={styles.action}>
          <Text style={[styles.actionLabel, { color: c.macro.p }]}>{page.action.label}</Text>
          <Ionicons name="arrow-forward" size={15} color={c.macro.p} />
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
  edge: { ...StyleSheet.absoluteFillObject, borderRadius: 28, borderWidth: StyleSheet.hairlineWidth * 2 },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 12,
  },
  pill: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  pillText: { fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  close: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  pages: { alignItems: 'stretch' },
  page: { paddingHorizontal: 20 },
  // flexGrow for the web, which wraps each page of a paging scroll in a box of its own.
  pageCentered: { flexGrow: 1, justifyContent: 'center', paddingBottom: 12 },
  stage: {
    height: 216,
    borderRadius: 20,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  premium: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 16 },
  premiumText: { fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  title: { fontSize: 22, fontWeight: '800', letterSpacing: -0.4, marginTop: 4 },
  titleAlone: { marginTop: 16 },
  titleTop: { marginTop: 0, marginBottom: 4 },
  body: { fontSize: 15, fontWeight: '500', lineHeight: 21, marginTop: 6 },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 10,
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  itemIcon: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  itemText: { flex: 1, fontSize: 15, fontWeight: '600', lineHeight: 20 },
  action: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 5, marginTop: 12, paddingVertical: 4 },
  actionLabel: { fontSize: 15, fontWeight: '700' },
  footer: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 20 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginBottom: 14 },
  dot: { height: 6, borderRadius: 3 },
  button: { height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  buttonLabel: { fontSize: 16, fontWeight: '700' },
});
