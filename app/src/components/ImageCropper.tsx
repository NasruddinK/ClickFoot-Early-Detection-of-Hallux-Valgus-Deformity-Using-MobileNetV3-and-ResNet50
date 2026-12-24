import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, Modal, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import {
  GestureDetector,
  GestureHandlerRootView,
  usePanGesture,
  usePinchGesture,
  useSimultaneousGestures,
} from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming, ZoomIn } from 'react-native-reanimated';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Ionicons } from '@expo/vector-icons';
import { colors, fonts, radius } from '@/theme';
import { PickedImage } from '@/lib/image';
import { Button, T } from './ui';

const MIN_ZOOM = 1;
const MAX_ZOOM = 5;

/**
 * Cross-platform crop screen (iOS, Android, Web) — react-native-gesture-handler v3 hook API.
 * Drag to move · pinch / mouse-wheel / +- to zoom · rotate 90° left/right · crop to a square JPEG.
 */
export function ImageCropper({
  uri,
  shape = 'square',
  outputSize = 512,
  title = 'Adjust & crop',
  onCancel,
  onDone,
}: {
  uri: string | null;
  shape?: 'square' | 'circle';
  outputSize?: number;
  title?: string;
  onCancel: () => void;
  onDone: (img: PickedImage) => void;
}) {
  const { width: screenW } = useWindowDimensions();
  const F = Math.min(320, screenW - 64); // crop frame size on screen (px)

  const [rotation, setRotation] = useState(0); // 0 | 90 | 180 | 270, applied to the original
  const [workingUri, setWorkingUri] = useState<string | null>(null); // original, rotated
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [rotating, setRotating] = useState(false);
  const [error, setError] = useState('');
  const frameRef = useRef<React.ComponentRef<typeof View>>(null);

  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const savedTx = useSharedValue(0);
  const savedTy = useSharedValue(0);
  const imgW = useSharedValue(1);
  const imgH = useSharedValue(1);
  const frame = useSharedValue(F);

  const resetView = () => {
    scale.value = 1;
    savedScale.value = 1;
    tx.value = ty.value = savedTx.value = savedTy.value = 0;
  };

  const applySize = (w: number, h: number) => {
    imgW.value = w;
    imgH.value = h;
    setSize({ w, h });
  };

  // New image opened: start un-rotated.
  useEffect(() => {
    setSize(null);
    setError('');
    setRotation(0);
    setWorkingUri(uri);
    resetView();
    if (!uri) return;
    Image.getSize(uri, applySize, () => setError('Could not load this image.'));
  }, [uri]);

  useEffect(() => {
    frame.value = F;
  }, [F]);

  /** Rotates the ORIGINAL image by the new total angle (avoids quality loss from repeated rotations). */
  const rotate = async (delta: 90 | -90) => {
    if (!uri || rotating) return;
    const next = (((rotation + delta) % 360) + 360) % 360;
    setRotating(true);
    setError('');
    try {
      if (next === 0) {
        setWorkingUri(uri);
        await new Promise<void>((resolve, reject) =>
          Image.getSize(uri, (w, h) => { applySize(w, h); resolve(); }, reject),
        );
      } else {
        const ctx = ImageManipulator.manipulate(uri);
        ctx.rotate(next);
        const rendered = await ctx.renderAsync();
        const out = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: 0.95 });
        setWorkingUri(out.uri);
        applySize(out.width, out.height);
      }
      setRotation(next);
      resetView();
    } catch (e: any) {
      setError(e?.message ?? 'Could not rotate the image.');
    } finally {
      setRotating(false);
    }
  };

  // Max translation that keeps the frame fully covered by the image.
  const bounds = (s: number) => {
    'worklet';
    const base = frame.value / Math.min(imgW.value, imgH.value); // "cover" scale
    return {
      x: Math.max(0, (imgW.value * base * s - frame.value) / 2),
      y: Math.max(0, (imgH.value * base * s - frame.value) / 2),
    };
  };
  const clamp = (v: number, m: number) => {
    'worklet';
    return Math.min(m, Math.max(-m, v));
  };

  // ---- Gestures (Gesture Handler 3 hooks) ----
  const pan = usePanGesture({
    onActivate: () => {
      'worklet';
      savedTx.value = tx.value;
      savedTy.value = ty.value;
    },
    onUpdate: (e) => {
      'worklet';
      const b = bounds(scale.value);
      tx.value = clamp(savedTx.value + e.translationX, b.x);
      ty.value = clamp(savedTy.value + e.translationY, b.y);
    },
  });

  const pinch = usePinchGesture({
    onActivate: () => {
      'worklet';
      savedScale.value = scale.value;
    },
    onUpdate: (e) => {
      'worklet';
      scale.value = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, savedScale.value * e.scale));
      const b = bounds(scale.value);
      tx.value = clamp(tx.value, b.x);
      ty.value = clamp(ty.value, b.y);
    },
  });

  const gestures = useSimultaneousGestures(pan, pinch);

  const zoomTo = (next: number) => {
    const s = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, next));
    scale.value = withTiming(s, { duration: 180 });
    const b = bounds(s);
    tx.value = withTiming(clamp(tx.value, b.x), { duration: 180 });
    ty.value = withTiming(clamp(ty.value, b.y), { duration: 180 });
  };

  const reset = () => {
    scale.value = withTiming(1);
    tx.value = withTiming(0);
    ty.value = withTiming(0);
  };

  // Mouse-wheel zoom on web.
  useEffect(() => {
    if (Platform.OS !== 'web' || !size) return;
    const el = frameRef.current as unknown as HTMLElement | null;
    if (!el?.addEventListener) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const s = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, scale.value * (e.deltaY < 0 ? 1.1 : 0.9)));
      scale.value = s;
      const b = bounds(s);
      tx.value = clamp(tx.value, b.x);
      ty.value = clamp(ty.value, b.y);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [size]);

  const imageStyle = useAnimatedStyle(() => {
    const base = frame.value / Math.min(imgW.value, imgH.value);
    return {
      width: imgW.value * base,
      height: imgH.value * base,
      transform: [{ translateX: tx.value }, { translateY: ty.value }, { scale: scale.value }],
    };
  });

  const crop = async () => {
    if (!workingUri || !size) return;
    setBusy(true);
    setError('');
    try {
      // On-screen frame -> pixel coordinates of the (rotated) working image.
      const pxPerScreen = 1 / ((F / Math.min(size.w, size.h)) * scale.value);
      const side = Math.min(size.w, size.h, Math.round(F * pxPerScreen));
      const cx = size.w / 2 - tx.value * pxPerScreen;
      const cy = size.h / 2 - ty.value * pxPerScreen;
      const originX = Math.round(Math.min(size.w - side, Math.max(0, cx - side / 2)));
      const originY = Math.round(Math.min(size.h - side, Math.max(0, cy - side / 2)));

      const ctx = ImageManipulator.manipulate(workingUri);
      ctx.crop({ originX, originY, width: side, height: side });
      if (side > outputSize) ctx.resize({ width: outputSize, height: outputSize });
      const rendered = await ctx.renderAsync();
      const out = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: 0.9, base64: true });
      onDone({ uri: out.uri, base64: out.base64 ?? '', mimeType: 'image/jpeg' });
    } catch (e: any) {
      setError(e?.message ?? 'Cropping failed.');
    } finally {
      setBusy(false);
    }
  };

  const ready = !!size && !!workingUri && !rotating;

  return (
    <Modal visible={!!uri} transparent animationType="fade" onRequestClose={onCancel}>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <View style={styles.backdrop}>
          <Animated.View entering={ZoomIn.duration(250)} style={styles.sheet}>
            <View style={styles.header}>
              <T variant="h3">{title}</T>
              <Pressable onPress={onCancel} accessibilityLabel="Close">
                <Ionicons name="close" size={24} color={colors.textMuted} />
              </Pressable>
            </View>

            <View ref={frameRef} style={[styles.frame, { width: F, height: F }]}>
              {!ready ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <GestureDetector gesture={gestures}>
                  <View style={[StyleSheet.absoluteFill, styles.center]}>
                    <Animated.Image key={workingUri} source={{ uri: workingUri! }} style={imageStyle} resizeMode="cover" />
                  </View>
                </GestureDetector>
              )}

              {/* Overlay: circle mask (profile) or rule-of-thirds grid (detection) */}
              {shape === 'circle' ? (
                <View
                  pointerEvents="none"
                  style={[styles.circleMask, { width: F + 400, height: F + 400, borderRadius: (F + 400) / 2, top: -200, left: -200 }]}
                />
              ) : (
                <View pointerEvents="none" style={StyleSheet.absoluteFill}>
                  {[1, 2].map((i) => (
                    <React.Fragment key={i}>
                      <View style={[styles.gridV, { left: (F / 3) * i }]} />
                      <View style={[styles.gridH, { top: (F / 3) * i }]} />
                    </React.Fragment>
                  ))}
                </View>
              )}
              <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.border, shape === 'circle' && { borderRadius: F / 2 }]} />
            </View>

            <T variant="small" style={{ textAlign: 'center', marginTop: 10 }}>
              Drag to move · {Platform.OS === 'web' ? 'scroll' : 'pinch'} or use + / − to zoom
            </T>

            {/* Tools: rotate left · zoom out · reset · zoom in · rotate right */}
            <View style={styles.toolRow}>
              <Tool icon="arrow-undo-outline" label="Rotate" onPress={() => rotate(-90)} disabled={!ready} />
              <Tool icon="remove" label="Zoom out" onPress={() => zoomTo(scale.value / 1.25)} disabled={!ready} />
              <Tool icon="refresh" label="Reset" onPress={reset} disabled={!ready} />
              <Tool icon="add" label="Zoom in" onPress={() => zoomTo(scale.value * 1.25)} disabled={!ready} />
              <Tool icon="arrow-redo-outline" label="Rotate" onPress={() => rotate(90)} disabled={!ready} />
            </View>

            {!!error && <T variant="small" color={colors.red} style={{ textAlign: 'center', marginTop: 8 }}>{error}</T>}

            <View style={styles.actions}>
              <Button title="Cancel" variant="ghost" onPress={onCancel} style={{ flex: 1 }} />
              <Button title="Crop & use" icon="crop" onPress={crop} loading={busy} disabled={!ready} style={{ flex: 1.4 }} />
            </View>
          </Animated.View>
        </View>
      </GestureHandlerRootView>
    </Modal>
  );
}

function Tool({
  icon,
  label,
  onPress,
  disabled,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable onPress={onPress} disabled={disabled} style={[styles.tool, disabled && { opacity: 0.4 }]} accessibilityLabel={label}>
      <View style={styles.round}>
        <Ionicons name={icon} size={20} color={colors.primary} />
      </View>
      <T variant="small" style={{ fontSize: 10, fontFamily: fonts.medium }}>{label}</T>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.75)', alignItems: 'center', justifyContent: 'center', padding: 16 },
  sheet: { backgroundColor: '#fff', borderRadius: radius.lg, padding: 20, width: '100%', maxWidth: 400 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  frame: { alignSelf: 'center', overflow: 'hidden', backgroundColor: '#0F172A', borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  center: { alignItems: 'center', justifyContent: 'center' },
  border: { borderWidth: 2, borderColor: colors.cyan, borderRadius: radius.md },
  circleMask: { position: 'absolute', borderWidth: 200, borderColor: 'rgba(15,23,42,0.55)' },
  gridV: { position: 'absolute', top: 0, bottom: 0, width: 1, backgroundColor: 'rgba(255,255,255,0.35)' },
  gridH: { position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: 'rgba(255,255,255,0.35)' },
  toolRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 12, paddingHorizontal: 4 },
  tool: { alignItems: 'center', gap: 3, minWidth: 54 },
  round: { width: 42, height: 42, borderRadius: 21, backgroundColor: '#EEF2FF', alignItems: 'center', justifyContent: 'center' },
  actions: { flexDirection: 'row', gap: 10, marginTop: 18 },
});
