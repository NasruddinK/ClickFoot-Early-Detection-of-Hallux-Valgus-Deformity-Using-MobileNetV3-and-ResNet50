import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import Animated, { FadeIn, FadeInDown, LinearTransition } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Screen } from '@/components/Screen';
import { Badge, Button, Card, T } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useResponsive } from '@/hooks/useResponsive';
import { AIDS, bmiAdvice, EXERCISES, FOOTWEAR, RED_FLAGS, STATUS_PLAN, Tip } from '@/lib/care';
import { DISCLAIMER, formatDate, STATUS_META, StatusKey, statusKey } from '@/lib/status';
import { Detection, supabase } from '@/lib/supabase';
import { colors, fonts, gradients, radius } from '@/theme';

export default function CareGuide() {
  const router = useRouter();
  const { session, profile } = useAuth();
  const { isDesktop } = useResponsive();
  const [latest, setLatest] = useState<Detection | null>(null);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<StatusKey | null>(null); // null = follow latest scan
  const [open, setOpen] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (!session) return;
      setLoading(true);
      supabase
        .from('detections')
        .select('*')
        .eq('user_id', session.user.id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle()
        .then(({ data }) => {
          setLatest((data as Detection) ?? null);
          setLoading(false);
        });
    }, [session]),
  );

  const key: StatusKey = view ?? (latest ? statusKey(latest.status) : 'normal');
  const meta = STATUS_META[key];
  const plan = STATUS_PLAN[key];
  const bmiTip = bmiAdvice(profile?.bmi_status);
  const exercises = EXERCISES.filter((e) => e.forStatus.includes(key));
  const aids = key === 'normal' ? AIDS.slice(2, 3) : AIDS;

  return (
    <Screen>
      <Animated.View entering={FadeInDown.duration(500)}>
        <LinearGradient colors={gradients.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.banner}>
          <T variant="small" color={colors.cyan} style={{ fontFamily: fonts.semibold, letterSpacing: 1.2 }}>CONSERVATIVE CARE & FOOT EXERCISE GUIDE</T>
          <T variant="h2" color="#fff">{plan.headline}</T>
          {loading ? (
            <ActivityIndicator color="#fff" style={{ alignSelf: 'flex-start', marginTop: 6 }} />
          ) : (
            <T color="#E0E7FF">
              {latest
                ? `Based on your latest scan (${formatDate(latest.created_at, false)}: ${STATUS_META[statusKey(latest.status)].label}, ${Number(latest.confidence).toFixed(0)}%)${profile?.bmi_status ? ` and BMI (${profile.bmi_status})` : ''}.`
                : 'No scan yet — showing general prevention advice. Run a detection for tailored advice.'}
            </T>
          )}
          <View style={styles.sdg}>
            <Ionicons name="heart" size={13} color="#fff" />
            <T variant="small" color="#fff" style={{ fontFamily: fonts.medium }}>Supports SDG 3 · Good Health & Well-being</T>
          </View>
        </LinearGradient>
      </Animated.View>

      {/* Result switcher */}
      <View style={styles.tabs}>
        {(['normal', 'early', 'severe'] as StatusKey[]).map((k) => {
          const on = k === key;
          const m = STATUS_META[k];
          return (
            <Pressable key={k} onPress={() => setView(k)} style={[styles.tab, on && { backgroundColor: m.color, borderColor: m.color }]}>
              <Ionicons name={m.icon} size={15} color={on ? '#fff' : m.color} />
              <T variant="small" color={on ? '#fff' : colors.text} style={{ fontFamily: fonts.semibold }}>{m.label}</T>
            </Pressable>
          );
        })}
        {view && latest && (
          <Pressable onPress={() => setView(null)} style={styles.resetTab}>
            <T variant="small" color={colors.primary}>Back to my result</T>
          </Pressable>
        )}
      </View>

      {/* Severe triage */}
      {key === 'severe' && (
        <Animated.View entering={FadeIn} style={styles.triage}>
          <Ionicons name="warning" size={26} color={colors.red} />
          <View style={{ flex: 1 }}>
            <T variant="h3" color={colors.red}>Specialist consultation recommended</T>
            <T variant="small" style={{ color: colors.text }}>
              Severe HV usually needs a clinical examination and weight-bearing X-ray. Exercises and aids below can ease
              discomfort but will not reverse a severe deformity.
            </T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
              <Button title="Find a clinic" variant="coral" icon="medkit-outline" onPress={() => router.push('/clinics')} />
              {latest && (
                <Button title="Get PDF report" variant="outline" icon="document-text-outline" onPress={() => router.push({ pathname: '/scan-detail', params: { id: latest.id } })} />
              )}
            </View>
          </View>
        </Animated.View>
      )}

      <View style={[{ gap: 20 }, isDesktop && { flexDirection: 'row', alignItems: 'flex-start' }]}>
        {/* Plan + BMI */}
        <View style={{ flex: isDesktop ? 1 : undefined, gap: 20 }}>
          <Card delay={80}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 }}>
              <Badge label={meta.label} color={meta.color} />
            </View>
            <T style={{ color: colors.text, marginBottom: 10 }}>{plan.summary}</T>
            {plan.steps.map((s, i) => (
              <View key={s} style={styles.step}>
                <View style={[styles.stepNum, { backgroundColor: meta.color }]}>
                  <T variant="small" color="#fff" style={{ fontFamily: fonts.bold }}>{i + 1}</T>
                </View>
                <T variant="small" style={{ flex: 1, color: colors.text }}>{s}</T>
              </View>
            ))}
          </Card>

          {bmiTip && (
            <Card delay={140}>
              <TipRow tip={bmiTip} color={colors.teal} />
              <Pressable onPress={() => router.push('/bmi')}>
                <T variant="small" color={colors.primary} style={{ fontFamily: fonts.semibold, marginTop: 8 }}>Update BMI →</T>
              </Pressable>
            </Card>
          )}
          {!bmiTip && (
            <Card delay={140}>
              <TipRow tip={{ icon: 'scale-outline', title: 'Add your BMI', text: 'Calculate your BMI to include weight-related advice in this guide.' }} color={colors.teal} />
              <Button title="BMI calculator" variant="outline" icon="calculator-outline" onPress={() => router.push('/bmi')} style={{ marginTop: 10, alignSelf: 'flex-start' }} />
            </Card>
          )}

          <Card delay={200}>
            <T variant="h3" style={{ marginBottom: 10 }}>See a doctor promptly if you notice</T>
            {RED_FLAGS.map((f) => (
              <View key={f} style={{ flexDirection: 'row', gap: 8, marginBottom: 6 }}>
                <Ionicons name="alert-circle" size={16} color={colors.red} style={{ marginTop: 3 }} />
                <T variant="small" style={{ flex: 1, color: colors.text }}>{f}</T>
              </View>
            ))}
          </Card>
        </View>

        {/* Exercises */}
        <Card style={{ flex: isDesktop ? 1.2 : undefined }} delay={120}>
          <T variant="h3">Foot strengthening exercises</T>
          <T variant="small" style={{ marginBottom: 12 }}>Tap an exercise for step-by-step instructions. Stop if you feel sharp pain.</T>
          {exercises.map((ex) => {
            const isOpen = open === ex.name;
            return (
              <Animated.View key={ex.name} layout={LinearTransition.springify()} style={styles.exercise}>
                <Pressable onPress={() => setOpen(isOpen ? null : ex.name)} style={styles.exHead}>
                  <View style={styles.exIcon}>
                    <Ionicons name={ex.icon} size={20} color={colors.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <T style={{ fontFamily: fonts.semibold, color: colors.text }}>{ex.name}</T>
                    <T variant="small">{ex.dose}</T>
                  </View>
                  <Ionicons name={isOpen ? 'chevron-up' : 'chevron-down'} size={18} color={colors.textMuted} />
                </Pressable>
                {isOpen && (
                  <Animated.View entering={FadeIn.duration(250)} style={{ paddingLeft: 52, paddingRight: 8, paddingBottom: 12 }}>
                    {ex.steps.map((s, i) => (
                      <T key={s} variant="small" style={{ color: colors.text, marginBottom: 4 }}>
                        {i + 1}. {s}
                      </T>
                    ))}
                  </Animated.View>
                )}
              </Animated.View>
            );
          })}
        </Card>
      </View>

      <View style={[{ gap: 20, marginTop: 20 }, isDesktop && { flexDirection: 'row', alignItems: 'flex-start' }]}>
        <Card style={{ flex: isDesktop ? 1 : undefined }} delay={160}>
          <T variant="h3" style={{ marginBottom: 12 }}>Footwear selection</T>
          {FOOTWEAR.map((t) => (
            <TipRow key={t.title} tip={t} color={colors.primary} />
          ))}
        </Card>
        <Card style={{ flex: isDesktop ? 1 : undefined }} delay={220}>
          <T variant="h3" style={{ marginBottom: 12 }}>{key === 'normal' ? 'Helpful extras' : 'Conservative aids'}</T>
          {aids.map((t) => (
            <TipRow key={t.title} tip={t} color={colors.coral} />
          ))}
        </Card>
      </View>

      <T variant="small" style={{ marginTop: 18, fontStyle: 'italic', textAlign: 'center' }}>
        {DISCLAIMER} Exercises are general guidance — ask a physiotherapist or podiatrist for a programme suited to you.
      </T>
    </Screen>
  );
}

function TipRow({ tip, color }: { tip: Tip; color: string }) {
  return (
    <View style={styles.tip}>
      <View style={[styles.tipIcon, { backgroundColor: color + '1A' }]}>
        <Ionicons name={tip.icon} size={18} color={color} />
      </View>
      <View style={{ flex: 1 }}>
        <T style={{ fontFamily: fonts.semibold, color: colors.text }}>{tip.title}</T>
        <T variant="small">{tip.text}</T>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { borderRadius: radius.lg, padding: 22, marginBottom: 16, gap: 4 },
  sdg: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', marginTop: 10, backgroundColor: 'rgba(255,255,255,0.15)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16, alignItems: 'center' },
  tab: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: colors.border, backgroundColor: '#fff' },
  resetTab: { paddingHorizontal: 8, paddingVertical: 8 },
  triage: { flexDirection: 'row', gap: 12, padding: 16, borderRadius: radius.lg, backgroundColor: '#FEF2F2', borderWidth: 1.5, borderColor: '#FCA5A5', marginBottom: 20 },
  step: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', marginBottom: 8 },
  stepNum: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  exercise: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, marginBottom: 8, overflow: 'hidden' },
  exHead: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
  exIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#EEF2FF', alignItems: 'center', justifyContent: 'center' },
  tip: { flexDirection: 'row', gap: 12, marginBottom: 12 },
  tipIcon: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
});
