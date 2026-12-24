import React, { useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { T } from './ui';
import { colors, fonts, radius } from '@/theme';
import { FRAME_SIZE } from './CameraModal';

type Mode = 'original' | 'gradcam' | 'heatmap';
const TABS: { key: Mode; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: 'original', label: 'Original', icon: 'image-outline' },
  { key: 'gradcam', label: 'Grad-CAM', icon: 'layers-outline' },
  { key: 'heatmap', label: 'Heatmap', icon: 'thermometer-outline' },
];

/** Fixed-size viewer that switches between the input image, Grad-CAM overlay and raw heatmap. */
export function GradCamViewer({ original, gradcam, heatmap }: { original: string; gradcam?: string; heatmap?: string }) {
  const [mode, setMode] = useState<Mode>(gradcam ? 'gradcam' : 'original');
  if (!gradcam) return null;
  const src = mode === 'gradcam' ? gradcam : mode === 'heatmap' ? heatmap ?? gradcam : original;

  return (
    <View style={{ marginTop: 18 }}>
      <T variant="label">Model attention (Grad-CAM)</T>
      <View style={styles.tabs}>
        {TABS.map((t) => {
          const active = t.key === mode;
          return (
            <Pressable key={t.key} onPress={() => setMode(t.key)} style={[styles.tab, active && styles.tabActive]}>
              <Ionicons name={t.icon} size={15} color={active ? '#fff' : colors.primary} />
              <T variant="small" style={{ fontFamily: fonts.medium }} color={active ? '#fff' : colors.primary}>
                {t.label}
              </T>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.frame}>
        <Animated.View key={mode} entering={FadeIn.duration(350)} style={StyleSheet.absoluteFill}>
          <Image source={{ uri: src }} style={StyleSheet.absoluteFill} resizeMode="cover" />
        </Animated.View>
      </View>

      {mode !== 'original' && (
        <Animated.View entering={FadeIn.duration(300)} style={{ marginTop: 10 }}>
          <LinearGradient
            colors={['#00007F', '#0000FF', '#00FFFF', '#FFFF00', '#FF0000', '#7F0000']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.legend}
          />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 }}>
            <T variant="small">Low attention</T>
            <T variant="small">High attention</T>
          </View>
        </Animated.View>
      )}
      <T variant="small" style={{ marginTop: 6 }}>
        Red areas had the most influence on the predicted class.
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  tabs: { flexDirection: 'row', backgroundColor: '#EEF2FF', borderRadius: 999, padding: 4, marginBottom: 12, alignSelf: 'flex-start' },
  tab: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 6, paddingHorizontal: 12, borderRadius: 999 },
  tabActive: { backgroundColor: colors.primary },
  frame: {
    width: FRAME_SIZE,
    aspectRatio: 1,
    maxWidth: '100%',
    alignSelf: 'center',
    borderRadius: radius.md,
    overflow: 'hidden',
    backgroundColor: '#0F172A',
  },
  legend: { height: 10, borderRadius: 5 },
});
