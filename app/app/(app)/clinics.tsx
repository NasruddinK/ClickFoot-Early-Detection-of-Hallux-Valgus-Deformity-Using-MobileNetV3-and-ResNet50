import React, { useCallback, useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Screen } from '@/components/Screen';
import { Alert, Badge, Button, Card, T } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useResponsive } from '@/hooks/useResponsive';
import { DISCLAIMER, formatDate, STATUS_META, StatusKey, statusKey } from '@/lib/status';
import { Detection, supabase } from '@/lib/supabase';
import { colors, fonts, gradients, radius } from '@/theme';

type Icon = keyof typeof Ionicons.glyphMap;
type Service = { key: string; title: string; who: string; query: string; icon: Icon; bestFor: StatusKey[] };

const SERVICES: Service[] = [
  {
    key: 'ortho',
    title: 'Orthopaedic clinic',
    who: 'Orthopaedic surgeons diagnose and treat bone & joint deformities, including bunion surgery when needed.',
    query: 'orthopaedic clinic',
    icon: 'medkit-outline',
    bestFor: ['severe'],
  },
  {
    key: 'footankle',
    title: 'Foot & ankle specialist',
    who: 'Orthopaedic surgeons who focus on the foot — ideal for moderate to severe Hallux Valgus.',
    query: 'foot and ankle specialist orthopaedic',
    icon: 'footsteps-outline',
    bestFor: ['severe'],
  },
  {
    key: 'podiatry',
    title: 'Podiatrist',
    who: 'Foot-health professionals for assessment, custom orthotic insoles, footwear and pain management.',
    query: 'podiatrist',
    icon: 'walk-outline',
    bestFor: ['early', 'severe'],
  },
  {
    key: 'physio',
    title: 'Physiotherapy centre',
    who: 'Guided foot-strengthening, gait and mobility programmes for early-stage symptoms.',
    query: 'physiotherapy centre',
    icon: 'fitness-outline',
    bestFor: ['early'],
  },
  {
    key: 'kk',
    title: 'Klinik kesihatan / GP',
    who: 'First point of contact for a check-up and a referral letter to a government specialist clinic.',
    query: 'klinik kesihatan',
    icon: 'business-outline',
    bestFor: ['early', 'severe', 'normal'],
  },
];

/** Large public & teaching hospitals with orthopaedic departments (Klang Valley examples). */
const HOSPITALS = [
  { name: 'Hospital Kuala Lumpur (HKL)', area: 'Kuala Lumpur' },
  { name: 'Universiti Malaya Medical Centre (UMMC)', area: 'Petaling Jaya' },
  { name: 'Hospital Canselor Tuanku Muhriz UKM (HCTM)', area: 'Cheras, Kuala Lumpur' },
  { name: 'Hospital Selayang', area: 'Selangor' },
];

const mapsSearch = (q: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;

export default function Clinics() {
  const router = useRouter();
  const { session } = useAuth();
  const { isDesktop } = useResponsive();
  const [latest, setLatest] = useState<Detection | null>(null);
  const [error, setError] = useState('');

  useFocusEffect(
    useCallback(() => {
      if (!session) return;
      supabase
        .from('detections')
        .select('*')
        .eq('user_id', session.user.id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle()
        .then(({ data }) => setLatest((data as Detection) ?? null));
    }, [session]),
  );

  const key: StatusKey | null = latest ? statusKey(latest.status) : null;

  const open = async (query: string) => {
    setError('');
    try {
      await Linking.openURL(mapsSearch(query));
    } catch {
      setError('Could not open Maps on this device.');
    }
  };

  const recommended = key ? SERVICES.filter((s) => s.bestFor.includes(key)) : [];

  return (
    <Screen>
      <Animated.View entering={FadeInDown.duration(500)}>
        <LinearGradient colors={gradients.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.banner}>
          <T variant="small" color={colors.cyan} style={{ fontFamily: fonts.semibold, letterSpacing: 1.2 }}>CLINIC & SPECIALIST FINDER</T>
          <T variant="h2" color="#fff">From AI screening to professional care</T>
          <T color="#E0E7FF">Find orthopaedic, podiatry and physiotherapy services near you.</T>
        </LinearGradient>
      </Animated.View>

      {/* Disclaimer */}
      <View style={styles.disclaimer}>
        <Ionicons name="information-circle" size={22} color={colors.primary} />
        <View style={{ flex: 1 }}>
          <T style={{ fontFamily: fonts.semibold, color: colors.text }}>ClickFoot is a screening aid, not a diagnosis</T>
          <T variant="small">{DISCLAIMER} Only a doctor can confirm Hallux Valgus and decide on treatment.</T>
        </View>
      </View>

      <View style={styles.emergency}>
        <Ionicons name="call" size={18} color={colors.red} />
        <T variant="small" style={{ flex: 1, color: colors.text }}>
          A suddenly hot, red, very swollen joint, fever, or a wound that won’t heal needs prompt medical attention. In an emergency call <T variant="small" style={{ fontFamily: fonts.bold, color: colors.red }}>999</T>.
        </T>
      </View>

      <Alert message={error} />

      {/* Tailored suggestion */}
      {latest && key && (
        <Card delay={60} style={{ marginBottom: 20 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <T variant="h3">Suggested for your latest result</T>
            <Badge label={`${STATUS_META[key].label} · ${formatDate(latest.created_at, false)}`} color={STATUS_META[key].color} />
          </View>
          <T variant="small" style={{ marginTop: 4, marginBottom: 12 }}>
            {key === 'severe'
              ? 'Book an orthopaedic or foot & ankle specialist. Bring your PDF report and any previous X-rays.'
              : key === 'early'
                ? 'A podiatrist or physiotherapist can assess your feet and guide conservative care. See a doctor if pain worsens.'
                : 'No signs of HV detected. See a GP or podiatrist only if you have foot pain or other concerns.'}
          </T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {recommended.map((s) => (
              <Button key={s.key} title={`${s.title} near me`} icon="navigate-outline" onPress={() => open(`${s.query} near me`)} />
            ))}
            <Button title="Get PDF report" variant="outline" icon="document-text-outline" onPress={() => router.push({ pathname: '/scan-detail', params: { id: latest.id } })} />
          </View>
        </Card>
      )}

      <View style={[{ gap: 20 }, isDesktop && { flexDirection: 'row', alignItems: 'flex-start' }]}>
        {/* Services */}
        <View style={{ flex: isDesktop ? 1.4 : undefined, gap: 12 }}>
          <T variant="h3">Search near you</T>
          {SERVICES.map((s, i) => {
            const isRec = !!key && s.bestFor.includes(key) && key !== 'normal';
            return (
              <Card key={s.key} delay={80 + i * 50} style={[styles.service, isRec && { borderColor: colors.primaryLight, borderWidth: 1.5 }]}>
                <View style={styles.serviceIcon}>
                  <Ionicons name={s.icon} size={22} color={colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <T style={{ fontFamily: fonts.semibold, color: colors.text }}>{s.title}</T>
                    {isRec && <Badge label="Recommended" color={colors.primary} />}
                  </View>
                  <T variant="small">{s.who}</T>
                </View>
                <Pressable onPress={() => open(`${s.query} near me`)} style={styles.mapBtn} accessibilityLabel={`Find ${s.title} on map`}>
                  <Ionicons name="map-outline" size={18} color="#fff" />
                </Pressable>
              </Card>
            );
          })}
          <T variant="small" style={{ fontStyle: 'italic' }}>Opens Google Maps using your current location. ClickFoot does not store your location.</T>
        </View>

        {/* Hospitals + what to bring */}
        <View style={{ flex: isDesktop ? 1 : undefined, gap: 20 }}>
          <Card delay={140}>
            <T variant="h3">Public & teaching hospitals</T>
            <T variant="small" style={{ marginBottom: 10 }}>
              Examples in the Klang Valley with orthopaedic departments. Government specialist clinics usually need a referral letter from a klinik kesihatan or GP.
            </T>
            {HOSPITALS.map((h) => (
              <Pressable key={h.name} onPress={() => open(h.name)} style={styles.hospital}>
                <Ionicons name="business" size={18} color={colors.teal} />
                <View style={{ flex: 1 }}>
                  <T variant="small" style={{ fontFamily: fonts.semibold, color: colors.text }}>{h.name}</T>
                  <T variant="small">{h.area}</T>
                </View>
                <Ionicons name="open-outline" size={16} color={colors.primary} />
              </Pressable>
            ))}
            <T variant="small" style={{ marginTop: 6 }}>Check opening hours and appointment rules with the hospital before visiting.</T>
          </Card>

          <Card delay={200}>
            <T variant="h3" style={{ marginBottom: 8 }}>What to bring</T>
            {[
              ['document-text-outline', 'Your ClickFoot PDF screening summary (Scan Detail page)'],
              ['images-outline', 'Any previous foot X-rays or medical letters'],
              ['footsteps-outline', 'The shoes you wear most often'],
              ['list-outline', 'Your symptom log — pain levels and when it hurts (Progress page)'],
              ['card-outline', 'IC / identification and referral letter if you have one'],
            ].map(([icon, text]) => (
              <View key={text} style={{ flexDirection: 'row', gap: 8, marginBottom: 6 }}>
                <Ionicons name={icon as Icon} size={16} color={colors.primary} style={{ marginTop: 2 }} />
                <T variant="small" style={{ flex: 1, color: colors.text }}>{text}</T>
              </View>
            ))}
          </Card>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  banner: { borderRadius: radius.lg, padding: 22, marginBottom: 16, gap: 4 },
  disclaimer: { flexDirection: 'row', gap: 10, padding: 14, borderRadius: radius.md, backgroundColor: '#EEF2FF', borderWidth: 1, borderColor: '#C7D2FE', marginBottom: 10 },
  emergency: { flexDirection: 'row', gap: 10, padding: 12, borderRadius: radius.md, backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FCA5A5', marginBottom: 16, alignItems: 'center' },
  service: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  serviceIcon: { width: 44, height: 44, borderRadius: 12, backgroundColor: '#EEF2FF', alignItems: 'center', justifyContent: 'center' },
  mapBtn: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.teal, alignItems: 'center', justifyContent: 'center' },
  hospital: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border },
});
