import { StyleSheet, View, type ViewStyle } from 'react-native';
import type { ReactNode } from 'react';

type Props = {
  /** 0 to 1: how far round the ring is filled, clockwise from the top. */
  progress: number;
  size: number;
  thickness: number;
  color: string;
  track: string;
  children?: ReactNode;
};

/**
 * A progress ring drawn from plain views, so it needs no drawing library: two
 * half-rings, each clipped to one side, turned to the right angle, with a dot
 * at each end for rounded caps.
 */
export function MacroRing({ progress, size, thickness, color, track, children }: Props) {
  const p = Math.max(0, Math.min(1, progress));
  const angle = p * 360;
  const half = size / 2;

  // A ring coloured on its right half only (the top and right sides of the
  // border, turned 45°). Turned a further `deg`, it covers deg-180 to deg.
  const halfRing = (deg: number): ViewStyle => ({
    position: 'absolute',
    top: 0,
    width: size,
    height: size,
    borderRadius: half,
    borderWidth: thickness,
    borderTopColor: color,
    borderRightColor: color,
    borderBottomColor: 'transparent',
    borderLeftColor: 'transparent',
    transform: [{ rotate: `${45 + deg}deg` }],
  });

  const cap: ViewStyle = {
    position: 'absolute',
    top: 0,
    left: half - thickness / 2,
    width: thickness,
    height: thickness,
    borderRadius: thickness / 2,
    backgroundColor: color,
  };

  return (
    <View style={{ width: size, height: size }}>
      <View
        style={[
          StyleSheet.absoluteFill,
          { borderRadius: half, borderWidth: thickness, borderColor: track },
        ]}
      />
      {p > 0 ? (
        <>
          {/* The right side, 0° to 180°. */}
          <View style={[styles.clip, { left: half, width: half, height: size }]}>
            <View style={[halfRing(Math.min(angle, 180) - 180), { left: -half }]} />
          </View>
          {/* The left side, 180° to 360°, once past halfway. */}
          {angle > 180 ? (
            <View style={[styles.clip, { left: 0, width: half, height: size }]}>
              <View style={[halfRing(angle - 180), { left: 0 }]} />
            </View>
          ) : null}
          <View style={cap} />
          <View style={[StyleSheet.absoluteFill, { transform: [{ rotate: `${angle}deg` }] }]}>
            <View style={cap} />
          </View>
        </>
      ) : null}
      <View style={[StyleSheet.absoluteFill, styles.center]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  clip: { position: 'absolute', top: 0, overflow: 'hidden' },
  center: { alignItems: 'center', justifyContent: 'center' },
});
