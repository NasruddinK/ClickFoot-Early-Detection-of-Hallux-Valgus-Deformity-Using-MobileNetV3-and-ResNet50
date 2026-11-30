import React, { useRef, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, View } from 'react-native';
import { CameraView, CameraType, useCameraPermissions } from 'expo-camera';
import Animated, { ZoomIn } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius } from '@/theme';
import { normalise, PickedImage } from '@/lib/image';
import { Button, T } from './ui';

export const FRAME_SIZE = 300;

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
  const cam = useRef<CameraView>(null);

  const snap = async () => {
    if (!cam.current) return;
    setBusy(true);
    try {
      const photo = await cam.current.takePictureAsync({ base64: true, quality: 0.8 });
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
                <CameraView ref={cam} style={StyleSheet.absoluteFill} facing={facing} />
                <View pointerEvents="none" style={styles.guide} />
              </View>
              <T variant="small" style={{ textAlign: 'center', marginTop: 10 }}>
                Place the whole forefoot (top view) inside the frame
              </T>
              <View style={styles.controls}>
                <Pressable onPress={() => setFacing((f) => (f === 'back' ? 'front' : 'back'))} style={styles.round}>
                  <Ionicons name="camera-reverse-outline" size={22} color={colors.primary} />
                </Pressable>
                <Pressable onPress={snap} disabled={busy} style={styles.shutter}>
                  {busy ? <ActivityIndicator color="#fff" /> : <Ionicons name="camera" size={28} color="#fff" />}
                </Pressable>
                <View style={{ width: 46 }} />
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
  guide: { ...StyleSheet.absoluteFillObject, margin: 18, borderWidth: 2, borderColor: colors.cyan, borderRadius: 12, borderStyle: 'dashed' },
  controls: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 16, paddingHorizontal: 20 },
  round: { width: 46, height: 46, borderRadius: 23, backgroundColor: '#EEF2FF', alignItems: 'center', justifyContent: 'center' },
  shutter: { width: 66, height: 66, borderRadius: 33, backgroundColor: colors.coral, alignItems: 'center', justifyContent: 'center', borderWidth: 4, borderColor: '#FFD3D3' },
});
