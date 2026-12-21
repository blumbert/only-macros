import { Ionicons } from '@expo/vector-icons';
import { CameraView } from 'expo-camera';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Modal,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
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
  const { width, height } = useWindowDimensions();
  const box = guideBox(width, height, insets.top + 64, insets.bottom + BAR_HEIGHT);

  // Pinch to zoom, so the phone can be held back far enough to focus.
  const [zoom, setZoom] = useState(0);
  const zoomRef = useRef(0);
  const touch = useRef({ startZoom: 0, startDist: 0 });
  const gestures = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => {
          touch.current = { startZoom: zoomRef.current, startDist: 0 };
        },
        onPanResponderMove: (e) => {
          const t = e.nativeEvent.touches;
          if (t.length < 2) {
            // A finger lifted: the next pinch starts from where this one left off.
            touch.current.startDist = 0;
            return;
          }
          const dist = Math.hypot(t[0].pageX - t[1].pageX, t[0].pageY - t[1].pageY);
          if (!touch.current.startDist) {
            touch.current.startDist = dist;
            touch.current.startZoom = zoomRef.current;
            return;
          }
          // The camera's zoom grows exponentially, so the pinch works in logs.
          const next = Math.min(
            MAX_ZOOM,
            Math.max(0, touch.current.startZoom + Math.log(dist / touch.current.startDist) * ZOOM_PER_LOG),
          );
          zoomRef.current = next;
          setZoom(next);
        },
      }),
    [],
  );

  useEffect(() => {
    if (!visible) {
      setReady(false);
      setBusy(false);
      setZoom(0);
      zoomRef.current = 0;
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
            // The iPhone's full photo mode (12 MP, its own sharpening). The
            // default is video quality, 1920x1080, too soft for small print.
            pictureSize="Photo"
            zoom={zoom}
            onCameraReady={() => setReady(true)}
          />
        ) : null}

        {/* Takes pinches over the picture; the buttons sit above it. */}
        <View style={StyleSheet.absoluteFill} {...gestures.panHandlers} />

        <LabelGuide box={box} />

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
const CAPTION = 64;
/** Zoom is 0 to 1 of the camera's range, which runs far past useful: stop at half. */
const MAX_ZOOM = 0.5;
/** How far the zoom moves for a pinch that doubles the fingers' distance, per log unit. */
const ZOOM_PER_LOG = 0.3;

type Box = { x: number; y: number; w: number; h: number };

/**
 * The label-shaped box, tall like a Nutrition Facts panel and as wide as
 * fits. `top` and `bottom` are the space the close button and the shutter
 * bar take.
 */
function guideBox(width: number, height: number, top: number, bottom: number): Box {
  const room = height - top - bottom - CAPTION - 24;
  const w = Math.min(width * 0.78, 360, room / 1.4);
  const h = w * 1.4;
  return { x: (width - w) / 2, y: top + CAPTION + (room - h) / 2, w, h };
}

/**
 * Grays out everything but the box, with a line above it, so it's plain the
 * camera is for a Nutrition Facts label and not a plate of food. Only a
 * guide: the whole photo is still read.
 */
function LabelGuide({ box }: { box: Box }) {
  const { x, y, w, h } = box;
  const caption = CAPTION;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <View style={[styles.dim, { left: 0, right: 0, top: 0, height: y }]} />
      <View style={[styles.dim, { left: 0, right: 0, top: y + h, bottom: 0 }]} />
      <View style={[styles.dim, { left: 0, width: x, top: y, height: h }]} />
      <View style={[styles.dim, { left: x + w, right: 0, top: y, height: h }]} />

      <View style={[styles.caption, { top: y - caption, height: caption }]}>
        <Text style={styles.captionTitle}>Nutrition Facts label</Text>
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
