import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import type { CameraType, FlashMode } from 'expo-camera';
import Animated, { ZoomIn } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { colors, fonts, radius } from '@/theme';
import { normalise, PickedImage } from '@/lib/image';
import { Button, T } from './ui';

export const FRAME_SIZE = 300;

type FlashOption = {
  key: 'off' | 'auto' | 'on' | 'torch';
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  flash: FlashMode;
  torch: boolean;
};

// Tap the flash button to cycle: Off -> Auto -> On -> Torch (light stays on while aiming).
const FLASH_MODES: FlashOption[] = [
  { key: 'off', label: 'Off', icon: 'flash-off-outline', flash: 'off', torch: false },
  { key: 'auto', label: 'Auto', icon: 'flash-outline', flash: 'auto', torch: false },
  { key: 'on', label: 'On', icon: 'flash', flash: 'on', torch: false },
  { key: 'torch', label: 'Torch', icon: 'flashlight', flash: 'off', torch: true },
];

/** Full-screen modal with a fixed 300x300 capture frame. Works on iOS, Android and Web (getUserMedia). */
export function CameraModal({
  visible,
  onClose,
  onCapture,
  facing: initialFacing = 'back',
  title = 'Capture foot image',
}: {
  visible: boolean;
  onClose: () => void;
  onCapture: (img: PickedImage) => void;
  facing?: CameraType;
  title?: string;
}) {
  const [permission, requestPermission] = useCameraPermissions();
  const [facing, setFacing] = useState<CameraType>(initialFacing);
  const [busy, setBusy] = useState(false);
  const [flashIdx, setFlashIdx] = useState(0);
  const cam = useRef<CameraView>(null);

  // Flash is for the back camera on phones (most front cameras / browsers have none).
  const flashSupported = Platform.OS !== 'web' && facing === 'back';
  const flashMode = flashSupported ? FLASH_MODES[flashIdx] : FLASH_MODES[0];

  // Turn the light off whenever the camera closes.
  useEffect(() => {
    if (!visible) setFlashIdx(0);
  }, [visible]);

  const snap = async () => {
    if (!cam.current) return;
    setBusy(true);
    try {
      const photo = await cam.current.takePictureAsync({ quality: 0.9 });
      if (photo) {
        onCapture(normalise(photo.uri, photo.base64));
        onClose();
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Animated.View entering={ZoomIn.duration(300)} style={styles.sheet}>
          <View style={styles.headerRow}>
            <T variant="h3">{title}</T>
            <Pressable onPress={onClose}>
              <Ionicons name="close" size={24} color={colors.textMuted} />
            </Pressable>
          </View>

          {!permission ? (
            <ActivityIndicator color={colors.primary} style={{ margin: 40 }} />
          ) : !permission.granted ? (
            <View style={{ alignItems: 'center', padding: 20 }}>
              <Ionicons name="camera-outline" size={44} color={colors.primary} />
              <T style={{ textAlign: 'center', marginVertical: 12 }}>Camera access is needed to capture an image.</T>
              <Button title="Grant permission" onPress={requestPermission} />
            </View>
          ) : (
            <>
              <View style={styles.frame}>
                <CameraView
                  ref={cam}
                  style={StyleSheet.absoluteFill}
                  facing={facing}
                  flash={flashMode.flash}
                  enableTorch={flashMode.torch}
                />
                <View pointerEvents="none" style={styles.guide} />
                {flashSupported && flashMode.key !== 'off' && (
                  <View pointerEvents="none" style={styles.flashBadge}>
                    <Ionicons name={flashMode.icon} size={13} color="#0F172A" />
                    <T variant="small" style={{ fontSize: 11, color: '#0F172A', fontFamily: fonts.semibold }}>{flashMode.label}</T>
                  </View>
                )}
              </View>
              <T variant="small" style={{ textAlign: 'center', marginTop: 10 }}>
                Place the whole forefoot (top view) inside the frame
              </T>
              <View style={styles.controls}>
                <View style={styles.ctrl}>
                  <Pressable
                    onPress={() => {
                      setFlashIdx(0);
                      setFacing((f) => (f === 'back' ? 'front' : 'back'));
                    }}
                    style={styles.round}
                    accessibilityLabel="Switch camera"
                  >
                    <Ionicons name="camera-reverse-outline" size={22} color={colors.primary} />
                  </Pressable>
                  <T variant="small" style={styles.ctrlLabel}>Flip</T>
                </View>
                <Pressable onPress={snap} disabled={busy} style={styles.shutter} accessibilityLabel="Take photo">
                  {busy ? <ActivityIndicator color="#fff" /> : <Ionicons name="camera" size={28} color="#fff" />}
                </Pressable>
                <View style={[styles.ctrl, !flashSupported && { opacity: 0.35 }]}>
                  <Pressable
                    onPress={() => setFlashIdx((i) => (i + 1) % FLASH_MODES.length)}
                    disabled={!flashSupported}
                    style={[styles.round, flashSupported && flashMode.key !== 'off' && { backgroundColor: '#FEF3C7' }]}
                    accessibilityLabel={`Flash: ${flashMode.label}`}
                  >
                    <Ionicons
                      name={flashMode.icon}
                      size={22}
                      color={flashSupported && flashMode.key !== 'off' ? colors.amber : colors.primary}
                    />
                  </Pressable>
                  <T variant="small" style={styles.ctrlLabel}>
                    {flashSupported ? `Flash: ${flashMode.label}` : 'No flash'}
                  </T>
                </View>
              </View>
            </>
          )}
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.7)', alignItems: 'center', justifyContent: 'center', padding: 16 },
  sheet: { backgroundColor: '#fff', borderRadius: radius.lg, padding: 20, width: '100%', maxWidth: 380 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  frame: { width: FRAME_SIZE, height: FRAME_SIZE, alignSelf: 'center', borderRadius: radius.md, overflow: 'hidden', backgroundColor: '#000' },
  ctrl: { alignItems: 'center', gap: 4, width: 76 },
  ctrlLabel: { fontSize: 11, textAlign: 'center' },
  flashBadge: {
    position: 'absolute',
    top: 10,
    left: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FDE68A',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  guide: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, margin: 18, borderWidth: 2, borderColor: colors.cyan, borderRadius: 12, borderStyle: 'dashed' },
  controls: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 16, paddingHorizontal: 20 },
  round: { width: 46, height: 46, borderRadius: 23, backgroundColor: '#EEF2FF', alignItems: 'center', justifyContent: 'center' },
  shutter: { width: 66, height: 66, borderRadius: 33, backgroundColor: colors.coral, alignItems: 'center', justifyContent: 'center', borderWidth: 4, borderColor: '#FFD3D3' },
});
