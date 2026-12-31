import React, { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { colors, fonts, radius } from '@/theme';
import { Button, T } from './ui';

export type CaptureRule = {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  doText: string;
  dontText: string;
};

/** Standardised dorsal, weight-bearing foot photo — the conditions the model was trained for. */
export const CAPTURE_RULES: CaptureRule[] = [
  {
    icon: 'footsteps-outline',
    title: 'Stand on the foot (weight-bearing)',
    doText: 'Stand normally with weight on both feet, toes relaxed and pointing forward.',
    dontText: 'Don’t sit or lift the foot — the big-toe angle changes when the foot is unloaded.',
  },
  {
    icon: 'arrow-down-circle-outline',
    title: 'Top-down (dorsal) view',
    doText: 'Hold the phone flat, directly above the foot, so the whole forefoot and all toes fit inside the frame.',
    dontText: 'Don’t shoot from the side or at a slant — skewed angles distort the toe alignment.',
  },
  {
    icon: 'sunny-outline',
    title: 'Bright, even lighting',
    doText: 'Use daylight or a bright room light. Turn on Torch mode in the camera if the room is dim.',
    dontText: 'Avoid dark rooms, strong shadows across the toes, or harsh glare on the skin.',
  },
  {
    icon: 'square-outline',
    title: 'Flat, plain background',
    doText: 'Stand on a plain floor or sheet of paper that contrasts with your skin tone.',
    dontText: 'Avoid patterned rugs, tiles with strong lines, or clutter around the foot.',
  },
  {
    icon: 'hand-left-outline',
    title: 'Bare foot, held steady',
    doText: 'Remove socks, plasters and toe rings. Tap the screen to focus and hold still.',
    dontText: 'Don’t take the photo while moving — blur hides the joint outline.',
  },
];

/** Checkbox list. `onAllChecked` fires whenever the "everything ticked" state changes. */
export function CaptureChecklist({ onAllChecked, compact }: { onAllChecked?: (all: boolean) => void; compact?: boolean }) {
  const [checked, setChecked] = useState<boolean[]>(CAPTURE_RULES.map(() => false));
  useEffect(() => onAllChecked?.(checked.every(Boolean)), [checked]);

  return (
    <View style={{ gap: 8 }}>
      {CAPTURE_RULES.map((r, i) => {
        const on = checked[i];
        return (
          <Animated.View key={r.title} entering={FadeInDown.delay(i * 70).duration(400)}>
            <Pressable
              onPress={() => setChecked((c) => c.map((v, j) => (j === i ? !v : v)))}
              style={[styles.item, on && styles.itemOn]}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
            >
              <Ionicons name={on ? 'checkbox' : 'square-outline'} size={22} color={on ? colors.green : colors.textMuted} />
              <Ionicons name={r.icon} size={20} color={colors.primary} />
              <View style={{ flex: 1 }}>
                <T variant="small" style={{ fontFamily: fonts.semibold, color: colors.text }}>{r.title}</T>
                {!compact && <T variant="small">{r.doText}</T>}
              </View>
            </Pressable>
          </Animated.View>
        );
      })}
    </View>
  );
}

const SKIP_KEY = 'clickfoot.skipCaptureGuide';

export async function shouldShowCaptureGuide() {
  try {
    return (await AsyncStorage.getItem(SKIP_KEY)) !== '1';
  } catch {
    return true;
  }
}

/** Pre-scan modal shown before the camera opens. */
export function CaptureGuideModal({
  visible,
  onCancel,
  onContinue,
  onOpenFullGuide,
}: {
  visible: boolean;
  onCancel: () => void;
  onContinue: () => void;
  onOpenFullGuide: () => void;
}) {
  const [ready, setReady] = useState(false);
  const [dontShow, setDontShow] = useState(false);

  const proceed = async () => {
    if (dontShow) {
      try {
        await AsyncStorage.setItem(SKIP_KEY, '1');
      } catch {}
    }
    onContinue();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.backdrop}>
        <Animated.View entering={ZoomIn.duration(250)} style={styles.sheet}>
          <ScrollView contentContainerStyle={{ padding: 20 }}>
            <View style={styles.header}>
              <T variant="h3">Before you take the photo</T>
              <Pressable onPress={onCancel} accessibilityLabel="Close">
                <Ionicons name="close" size={24} color={colors.textMuted} />
              </Pressable>
            </View>
            <T variant="small" style={{ marginBottom: 12 }}>
              Tick each item. The model is most accurate with a standardised top-down, weight-bearing photo.
            </T>
            {visible && <CaptureChecklist compact onAllChecked={setReady} />}

            <Pressable onPress={() => setDontShow((v) => !v)} style={styles.dontShow}>
              <Ionicons name={dontShow ? 'checkbox' : 'square-outline'} size={18} color={colors.textMuted} />
              <T variant="small">Don’t show this again</T>
            </Pressable>

            <Button title={ready ? 'Open camera' : 'Tick all items to continue'} icon="camera" onPress={proceed} disabled={!ready} />
            <Pressable onPress={onOpenFullGuide} style={{ alignSelf: 'center', marginTop: 12 }}>
              <T variant="small" color={colors.primary} style={{ fontFamily: fonts.semibold }}>See full photo guide with do’s & don’ts →</T>
            </Pressable>
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.7)', alignItems: 'center', justifyContent: 'center', padding: 16 },
  sheet: { backgroundColor: '#fff', borderRadius: radius.lg, width: '100%', maxWidth: 440, maxHeight: '90%' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: '#fff',
  },
  itemOn: { borderColor: colors.green, backgroundColor: '#ECFDF5' },
  dontShow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginVertical: 14 },
});
