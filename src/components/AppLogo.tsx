import { View } from 'react-native';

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
