import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import Animated, { FadeIn, FadeInDown, useAnimatedStyle, useSharedValue, withSpring, ZoomIn } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Screen } from '@/components/Screen';
import { Alert, Badge, Button, Card, Input, T } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useResponsive } from '@/hooks/useResponsive';
import { bmiColor, bmiStatus, BmiStatus, calculateBmi } from '@/lib/bmi';
import { supabase } from '@/lib/supabase';
import { colors, fonts, gradients, radius } from '@/theme';

const SCALE: { label: BmiStatus; range: string; flex: number }[] = [
  { label: 'Underweight', range: '< 18.5', flex: 18.5 - 10 },
  { label: 'Normal', range: '18.5 – 24.9', flex: 25 - 18.5 },
  { label: 'Overweight', range: '25 – 29.9', flex: 30 - 25 },
  { label: 'Obese', range: '≥ 30', flex: 40 - 30 },
];

export default function BmiPage() {
  const router = useRouter();
  const { session, profile, refreshProfile } = useAuth();
  const { isDesktop } = useResponsive();
  const [weight, setWeight] = useState('');
  const [height, setHeight] = useState('');
  const [errors, setErrors] = useState<{ w?: string; h?: string }>({});
  const [result, setResult] = useState<{ bmi: number; status: BmiStatus } | null>(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const marker = useSharedValue(0);

  useEffect(() => {
    if (profile?.weight_kg && !weight) setWeight(String(profile.weight_kg));
    if (profile?.height_cm && !height) setHeight(String(profile.height_cm));
  }, [profile]);

  const markerStyle = useAnimatedStyle(() => ({ left: `${marker.value}%` }));

  const calculate = () => {
    const w = parseFloat(weight.replace(',', '.'));
    const h = parseFloat(height.replace(',', '.'));
    const e: typeof errors = {};
    if (!(w >= 2 && w <= 400)) e.w = 'Enter weight between 2 and 400 kg.';
    if (!(h >= 50 && h <= 260)) e.h = 'Enter height between 50 and 260 cm.';
    setErrors(e);
    setMsg('');
    setError('');
    if (Object.keys(e).length) return;
    const bmi = calculateBmi(w, h);
    setResult({ bmi, status: bmiStatus(bmi) });
    marker.value = withSpring(Math.max(0, Math.min(100, ((bmi - 10) / 30) * 100)), { damping: 14 });
  };

  const save = async () => {
    if (!result || !session) return;
    setSaving(true);
    const values = {
      weight_kg: parseFloat(weight.replace(',', '.')),
      height_cm: parseFloat(height.replace(',', '.')),
      bmi: result.bmi,
      bmi_status: result.status,
    };
    const { error } = await supabase.from('profiles').update(values).eq('id', session.user.id);
    if (error) {
      setSaving(false);
      return setError(error.message);
    }
    // History for the Progress page (non-fatal if the v2 migration hasn't been run yet).
    const { error: logErr } = await supabase.from('bmi_logs').insert({ user_id: session.user.id, ...values });
    setSaving(false);
    await refreshProfile();
    setMsg(
      logErr
        ? 'Saved to your profile (BMI history not available yet — run migration_v2_pages.sql).'
        : 'Saved! Your profile and progress history now show the updated BMI.',
    );
  };

  const color = result ? bmiColor[result.status] : colors.primary;

  return (
    <Screen>
      <Animated.View entering={FadeInDown.duration(600)}>
        <LinearGradient colors={gradients.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.banner}>
          <T variant="small" color={colors.cyan} style={{ fontFamily: fonts.semibold, letterSpacing: 1.2 }}>BMI CALCULATOR</T>
          <T variant="h2" color="#fff">Body Mass Index</T>
          <T color="#E0E7FF">Higher body weight increases load on the forefoot — keep track of your BMI alongside your HV results.</T>
        </LinearGradient>
      </Animated.View>

      <View style={[{ gap: 20 }, isDesktop && { flexDirection: 'row', alignItems: 'flex-start' }]}>
        <Card style={{ flex: isDesktop ? 1 : undefined }} delay={100}>
          <T variant="h3" style={{ marginBottom: 14 }}>Your measurements</T>
          <Input label="Weight (kg)" icon="barbell-outline" placeholder="e.g. 65" keyboardType="decimal-pad" value={weight} onChangeText={setWeight} error={errors.w} />
          <Input label="Height (cm)" icon="resize-outline" placeholder="e.g. 170" keyboardType="decimal-pad" value={height} onChangeText={setHeight} error={errors.h} onSubmitEditing={calculate} />
          <Button title="Calculate" icon="calculator-outline" onPress={calculate} />
        </Card>

        <Card style={{ flex: isDesktop ? 1 : undefined }} delay={200}>
          <T variant="h3" style={{ marginBottom: 14 }}>Result</T>
          <Alert message={error} />
          <Alert message={msg} type="success" />
          {result ? (
            <Animated.View entering={FadeIn.duration(400)}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
                <Animated.View entering={ZoomIn.springify()} style={[styles.circle, { borderColor: color }]}>
                  <T variant="h2" color={color}>{result.bmi.toFixed(1)}</T>
                  <T variant="small">kg/m²</T>
                </Animated.View>
                <View style={{ flex: 1 }}>
                  <T variant="small">BMI status</T>
                  <Badge label={result.status} color={color} />
                </View>
              </View>

              <View style={{ marginTop: 26 }}>
                <View style={styles.scale}>
                  {SCALE.map((s) => (
                    <View key={s.label} style={{ flex: s.flex, backgroundColor: bmiColor[s.label] }} />
                  ))}
                  <Animated.View style={[styles.marker, markerStyle]}>
                    <Ionicons name="caret-down" size={22} color={colors.text} />
                  </Animated.View>
                </View>
                <View style={styles.legend}>
                  {SCALE.map((s) => (
                    <View key={s.label} style={{ alignItems: 'center', flex: 1 }}>
                      <T variant="small" style={{ fontFamily: fonts.medium, color: colors.text, fontSize: 11 }}>{s.label}</T>
                      <T variant="small" style={{ fontSize: 11 }}>{s.range}</T>
                    </View>
                  ))}
                </View>
              </View>

              <View style={{ flexDirection: 'row', gap: 10, marginTop: 22, flexWrap: 'wrap' }}>
                <Button title="Save to profile" icon="save-outline" onPress={save} loading={saving} />
                <Button title="View profile" variant="outline" icon="person-outline" onPress={() => router.push('/profile')} />
              </View>
            </Animated.View>
          ) : (
            <View style={{ alignItems: 'center', paddingVertical: 50 }}>
              <Ionicons name="fitness-outline" size={48} color={colors.border} />
              <T variant="small" style={{ textAlign: 'center', marginTop: 8 }}>Enter weight and height, then tap Calculate.</T>
            </View>
          )}
        </Card>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  banner: { borderRadius: radius.lg, padding: 24, marginBottom: 22, gap: 4 },
  circle: { width: 110, height: 110, borderRadius: 55, borderWidth: 6, alignItems: 'center', justifyContent: 'center' },
  scale: { flexDirection: 'row', height: 14, borderRadius: 7, overflow: 'visible' },
  marker: { position: 'absolute', top: -22, marginLeft: -11 },
  legend: { flexDirection: 'row', marginTop: 8 },
});
