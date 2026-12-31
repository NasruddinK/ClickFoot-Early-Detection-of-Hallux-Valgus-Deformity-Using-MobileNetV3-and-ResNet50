import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Screen } from '@/components/Screen';
import { CAPTURE_RULES, CaptureChecklist } from '@/components/CaptureChecklist';
import { Button, Card, T } from '@/components/ui';
import { useResponsive } from '@/hooks/useResponsive';
import { colors, fonts, gradients, radius } from '@/theme';

/** What the automatic quality check measures (backend/quality.py). */
const AUTO_CHECKS = [
  { icon: 'sunny-outline' as const, title: 'Brightness', text: 'Warns if the photo is too dark or over-exposed.' },
  { icon: 'contrast-outline' as const, title: 'Contrast', text: 'Warns if the foot blends into the background.' },
  { icon: 'scan-outline' as const, title: 'Sharpness', text: 'Warns if the photo looks blurry from camera shake or missed focus.' },
];

export default function CaptureGuide() {
  const router = useRouter();
  const { isDesktop } = useResponsive();
  const [ready, setReady] = useState(false);

  const showAgain = async () => {
    try {
      await AsyncStorage.removeItem('clickfoot.skipCaptureGuide');
    } catch {}
  };

  return (
    <Screen>
      <Animated.View entering={FadeInDown.duration(500)}>
        <LinearGradient colors={gradients.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.banner}>
          <T variant="small" color={colors.cyan} style={{ fontFamily: fonts.semibold, letterSpacing: 1.2 }}>PHOTO CAPTURE GUIDE & QUALITY CHECK</T>
          <T variant="h2" color="#fff">Take a standardised foot photo</T>
          <T color="#E0E7FF">
            The model was trained on top-down, weight-bearing foot images. Poor lighting, blur or tilted angles reduce
            accuracy — follow these steps for the most reliable result.
          </T>
        </LinearGradient>
      </Animated.View>

      {/* Ideal photo diagram */}
      <Card delay={60}>
        <T variant="h3" style={{ marginBottom: 12 }}>The ideal photo</T>
        <View style={[{ gap: 18 }, isDesktop && { flexDirection: 'row', alignItems: 'center' }]}>
          <View style={styles.diagram}>
            <View style={styles.phone}>
              <Ionicons name="phone-portrait-outline" size={30} color={colors.primary} />
              <T variant="small" style={{ fontSize: 10 }}>Phone flat, above</T>
            </View>
            <Ionicons name="arrow-down" size={26} color={colors.cyan} />
            <View style={styles.floor}>
              <Ionicons name="footsteps" size={58} color={colors.primaryDark} style={{ transform: [{ rotate: '-90deg' }] }} />
              <T variant="small" style={{ fontSize: 10 }}>Bare foot · standing · plain floor</T>
            </View>
          </View>
          <View style={{ flex: 1, gap: 8 }}>
            {[
              ['resize-outline', 'Whole forefoot and all five toes inside the frame'],
              ['sunny-outline', 'Bright, even light — no harsh shadows'],
              ['square-outline', 'Plain background that contrasts with skin'],
              ['arrow-down-circle-outline', 'Camera parallel to the floor (top-down)'],
              ['body-outline', 'Weight on the foot, toes relaxed'],
            ].map(([icon, text]) => (
              <View key={text} style={styles.ideal}>
                <Ionicons name={icon as any} size={18} color={colors.green} />
                <T variant="small" style={{ color: colors.text, flex: 1 }}>{text}</T>
              </View>
            ))}
          </View>
        </View>
      </Card>

      {/* Do / Don't */}
      <T variant="h3" style={{ marginTop: 24, marginBottom: 12 }}>Do’s and don’ts</T>
      <View style={styles.grid}>
        {CAPTURE_RULES.map((r, i) => (
          <Card key={r.title} delay={80 + i * 60} style={styles.ruleCard}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 }}>
              <View style={styles.ruleIcon}>
                <Ionicons name={r.icon} size={20} color={colors.primary} />
              </View>
              <T style={{ fontFamily: fonts.semibold, color: colors.text, flex: 1 }}>{r.title}</T>
            </View>
            <View style={[styles.dd, styles.do]}>
              <Ionicons name="checkmark-circle" size={17} color={colors.green} />
              <T variant="small" style={{ flex: 1, color: colors.text }}>{r.doText}</T>
            </View>
            <View style={[styles.dd, styles.dont]}>
              <Ionicons name="close-circle" size={17} color={colors.red} />
              <T variant="small" style={{ flex: 1, color: colors.text }}>{r.dontText}</T>
            </View>
          </Card>
        ))}
      </View>

      <View style={[{ gap: 20, marginTop: 20 }, isDesktop && { flexDirection: 'row', alignItems: 'flex-start' }]}>
        {/* Auto check */}
        <Card style={{ flex: isDesktop ? 1 : undefined }} delay={120}>
          <T variant="h3">Automatic quality check</T>
          <T variant="small" style={{ marginBottom: 12 }}>
            Every scan is checked on the server. If a problem is found you’ll see a warning with the result — retake the
            photo for a more reliable prediction.
          </T>
          {AUTO_CHECKS.map((c) => (
            <View key={c.title} style={styles.ideal}>
              <View style={styles.ruleIcon}>
                <Ionicons name={c.icon} size={18} color={colors.teal} />
              </View>
              <View style={{ flex: 1 }}>
                <T style={{ fontFamily: fonts.semibold, color: colors.text }}>{c.title}</T>
                <T variant="small">{c.text}</T>
              </View>
            </View>
          ))}
        </Card>

        {/* Interactive checklist */}
        <Card style={{ flex: isDesktop ? 1 : undefined }} delay={180}>
          <T variant="h3">Ready? Tick the checklist</T>
          <T variant="small" style={{ marginBottom: 12 }}>The same checklist appears before the camera opens.</T>
          <CaptureChecklist compact onAllChecked={setReady} />
          <Button
            title={ready ? 'Go to Detection' : 'Tick all items to continue'}
            icon="scan"
            onPress={() => router.push('/detect')}
            disabled={!ready}
            style={{ marginTop: 14 }}
          />
          <Button title="Show checklist before camera again" variant="ghost" icon="refresh" onPress={showAgain} style={{ marginTop: 4 }} />
        </Card>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  banner: { borderRadius: radius.lg, padding: 22, marginBottom: 20, gap: 4 },
  diagram: { alignItems: 'center', gap: 6, paddingVertical: 10, paddingHorizontal: 24, borderRadius: radius.md, backgroundColor: '#F5F7FF', alignSelf: 'center' },
  phone: { alignItems: 'center', padding: 8, borderRadius: 12, borderWidth: 1.5, borderColor: colors.primaryLight, backgroundColor: '#fff' },
  floor: { alignItems: 'center', paddingVertical: 14, paddingHorizontal: 28, borderRadius: 12, backgroundColor: '#E2E8F0' },
  ideal: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  ruleCard: { flexGrow: 1, flexBasis: 280, padding: 16 },
  ruleIcon: { width: 36, height: 36, borderRadius: 10, backgroundColor: '#EEF2FF', alignItems: 'center', justifyContent: 'center' },
  dd: { flexDirection: 'row', gap: 8, padding: 10, borderRadius: radius.sm, marginBottom: 6 },
  do: { backgroundColor: '#ECFDF5' },
  dont: { backgroundColor: '#FEF2F2' },
});
