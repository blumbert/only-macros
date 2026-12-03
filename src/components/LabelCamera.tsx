import { Ionicons } from '@expo/vector-icons';
import { CameraView } from 'expo-camera';
import { useEffect, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { pickPhoto } from '../nutrition/useLabelScan';

type Props = {
  visible: boolean;
  /** A photo to read: one just taken, or one chosen from the library. */
  onPhoto: (uri: string) => void;
  onClose: () => void;
};

/**
 * The app's own camera for a nutrition label: full screen, with a shutter, an
 * X to close, and Choose photo for a picture already on the phone. Apple's
 * built-in camera can't take extra buttons, which is why this exists.
 * Assumes camera permission has already been granted.
 */
export function LabelCamera({ visible, onPhoto, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const camera = useRef<CameraView>(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!visible) {
      setReady(false);
      setBusy(false);
    }
  }, [visible]);

  const shoot = async () => {
    if (!ready || busy || !camera.current) return;
    setBusy(true);
    try {
      const photo = await camera.current.takePictureAsync({ quality: 1 });
      if (photo?.uri) onPhoto(photo.uri);
    } catch {
      // Nothing to show: the shutter just comes back for another try.
    } finally {
      setBusy(false);
    }
  };

  const choose = async () => {
    if (busy) return;
    setBusy(true);
    try {
      // The library opens over the camera; backing out of it lands back here.
      const uri = await pickPhoto();
      if (uri) onPhoto(uri);
    } catch {
      // Same: stay on the camera.
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.root}>
        {visible ? (
          <CameraView
            ref={camera}
            style={StyleSheet.absoluteFill}
            facing="back"
            mode="picture"
            onCameraReady={() => setReady(true)}
          />
        ) : null}

        <LabelGuide top={insets.top + 64} bottom={insets.bottom + BAR_HEIGHT} />

        <Pressable
          onPress={onClose}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Close the camera"
          style={({ pressed }) => [
            styles.close,
            { top: insets.top + 12, opacity: pressed ? 0.6 : 1 },
          ]}
        >
          <Ionicons name="close" size={26} color="#fff" />
        </Pressable>

        <View style={[styles.bar, { paddingBottom: insets.bottom + 24 }]}>
          <Pressable
            onPress={() => void choose()}
            disabled={busy}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Choose a photo"
            style={({ pressed }) => [styles.side, { opacity: busy ? 0.4 : pressed ? 0.6 : 1 }]}
          >
            <Ionicons name="images-outline" size={26} color="#fff" />
            <Text style={styles.sideLabel}>Choose photo</Text>
          </Pressable>

          <Pressable
            onPress={() => void shoot()}
            disabled={!ready || busy}
            accessibilityRole="button"
            accessibilityLabel="Take the photo"
            style={({ pressed }) => [
              styles.shutter,
              { opacity: !ready || busy ? 0.4 : pressed ? 0.7 : 1 },
            ]}
          >
            <View style={styles.shutterInner} />
          </Pressable>

          {/* Balances Choose photo, so the shutter sits in the middle. */}
          <View style={styles.side} />
        </View>
      </View>
    </Modal>
  );
}

/** The shutter bar's height above the home indicator: its padding and the shutter. */
const BAR_HEIGHT = 20 + 76 + 24;
const DIM = 'rgba(0,0,0,0.55)';
const CORNER = 26;

/**
 * Grays out everything but a label-shaped box, with a line above it, so it's
 * plain the camera is for a Nutrition Facts label and not a plate of food.
 * Only a guide: the whole photo is still read. `top` and `bottom` are the
 * space the close button and the shutter bar take.
 */
function LabelGuide({ top, bottom }: { top: number; bottom: number }) {
  const { width, height } = useWindowDimensions();
  const caption = 64;
  const room = height - top - bottom - caption - 24;
  // Tall like a Nutrition Facts panel, as wide as fits.
  const w = Math.min(width * 0.78, 360, room / 1.4);
  const h = w * 1.4;
  const x = (width - w) / 2;
  const y = top + caption + (room - h) / 2;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <View style={[styles.dim, { left: 0, right: 0, top: 0, height: y }]} />
      <View style={[styles.dim, { left: 0, right: 0, top: y + h, bottom: 0 }]} />
      <View style={[styles.dim, { left: 0, width: x, top: y, height: h }]} />
      <View style={[styles.dim, { left: x + w, right: 0, top: y, height: h }]} />

      <View style={[styles.caption, { top: y - caption, height: caption }]}>
        <Text style={styles.captionTitle}>Nutrition Facts label</Text>
        <Text style={styles.captionText}>
          Fit the label in the box. This reads food labels, not plates of food.
        </Text>
      </View>

      {/* Corner brackets marking the box. */}
      <View style={[styles.corner, styles.cornerTL, { left: x, top: y }]} />
      <View style={[styles.corner, styles.cornerTR, { left: x + w - CORNER, top: y }]} />
      <View style={[styles.corner, styles.cornerBL, { left: x, top: y + h - CORNER }]} />
      <View style={[styles.corner, styles.cornerBR, { left: x + w - CORNER, top: y + h - CORNER }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  dim: { position: 'absolute', backgroundColor: DIM },
  caption: {
    position: 'absolute',
    left: 24,
    right: 24,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 8,
  },
  captionTitle: { color: '#fff', fontSize: 17, fontWeight: '700' },
  captionText: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 13,
    fontWeight: '500',
    textAlign: 'center',
    marginTop: 3,
  },
  corner: { position: 'absolute', width: CORNER, height: CORNER, borderColor: '#fff' },
  cornerTL: { borderTopWidth: 4, borderLeftWidth: 4, borderTopLeftRadius: 6 },
  cornerTR: { borderTopWidth: 4, borderRightWidth: 4, borderTopRightRadius: 6 },
  cornerBL: { borderBottomWidth: 4, borderLeftWidth: 4, borderBottomLeftRadius: 6 },
  cornerBR: { borderBottomWidth: 4, borderRightWidth: 4, borderBottomRightRadius: 6 },
  close: {
    position: 'absolute',
    left: 16,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: 20,
    paddingHorizontal: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  side: { width: 96, alignItems: 'center', gap: 4 },
  sideLabel: { color: '#fff', fontSize: 12, fontWeight: '600' },
  shutter: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 4,
    borderColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterInner: { width: 60, height: 60, borderRadius: 30, backgroundColor: '#fff' },
});
