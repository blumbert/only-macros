import { StyleSheet, Text, View } from 'react-native';
import { NUMBERS } from '../theme';

// The app icon's three bars (scripts/make-icons.js), in its 0–100 design
// square: 16 wide, 5 apart, flat on a baseline at 72 with round tops. The
// colours are the icon's, in either theme.
const BAR_W = 16;
const GAP = 5;
const BASELINE = 72;
const TALLEST = BASELINE - 28;
const BARS = [
  { color: '#FFB020', top: 34 }, // carbs
  { color: '#5B9BFF', top: 42 }, // protein
  { color: '#B98BFF', top: 28 }, // fat
];

/**
 * The logo standing in for the M of "Only Macros": as tall as the O of Only (its
 * first bar at the capital height, the tallest a little over), a word
 * space before it and a letter's spacing after it, as shares of the size.
 */
const LOGO_HEIGHT = 0.8;
const WORD_GAP = 0.26;
const LETTER_GAP = 0.05;

/** "Only Macros" at `size`, with the logo for the M, standing on the text's baseline. */
export function BrandTitle({ size, color }: { size: number; color: string }) {
  const text = [styles.title, { color, fontSize: size }];
  return (
    <View style={styles.brand}>
      <Text numberOfLines={1} style={[text, { marginRight: Math.round(size * WORD_GAP) }]}>
        Only
      </Text>
      <View style={{ marginRight: Math.max(1, Math.round(size * LETTER_GAP)) }}>
        <AppLogo height={Math.round(size * LOGO_HEIGHT)} />
      </View>
      <Text numberOfLines={1} style={text}>
        acros
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  brand: { flexDirection: 'row', alignItems: 'baseline' },
  // SF Pro Rounded, the face of the numbers, so the name matches them.
  title: { fontFamily: NUMBERS, fontWeight: '800', letterSpacing: -0.6 },
});

/** Width of the logo at a given height. */
export function logoWidth(height: number): number {
  return ((BARS.length * BAR_W + (BARS.length - 1) * GAP) * height) / TALLEST;
}

/** The app icon's bars, without the icon's dark ground. `height` is the tallest bar's. */
export function AppLogo({ height }: { height: number }) {
  const s = height / TALLEST;
  const w = BAR_W * s;
  return (
    <View
      style={{ flexDirection: 'row', alignItems: 'flex-end', height, gap: GAP * s }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {BARS.map((b) => (
        <View
          key={b.color}
          style={{
            width: w,
            height: (BASELINE - b.top) * s,
            backgroundColor: b.color,
            borderTopLeftRadius: w / 2,
            borderTopRightRadius: w / 2,
          }}
        />
      ))}
    </View>
  );
}
