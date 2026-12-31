import React, { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import Animated, { FadeIn, FadeInDown, FadeInUp } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Screen } from '@/components/Screen';
import { Alert, Badge, Button, Card, T } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useResponsive } from '@/hooks/useResponsive';
import { bmiColor, BmiStatus } from '@/lib/bmi';
import { signedUrls } from '@/lib/image';
import { formatDate, STATUS_META, statusKey } from '@/lib/status';
import { BmiLog, Detection, supabase, SymptomLog } from '@/lib/supabase';
import { colors, fonts, gradients, radius } from '@/theme';

const shortDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

export default function Progress() {
  const router = useRouter();
  const { session } = useAuth();
  const { isDesktop } = useResponsive();

  const [scans, setScans] = useState<Detection[]>([]); // oldest -> newest
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const [bmiLogs, setBmiLogs] = useState<BmiLog[]>([]);
  const [symptoms, setSymptoms] = useState<SymptomLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [needsMigration, setNeedsMigration] = useState(false);
  const [beforeIdx, setBeforeIdx] = useState(0);

  const load = useCallback(async () => {
    if (!session) return;
    setLoading(true);
    setError('');
    const uid = session.user.id;
    const [d, b, s] = await Promise.all([
      supabase.from('detections').select('*').eq('user_id', uid).order('created_at', { ascending: true }),
      supabase.from('bmi_logs').select('*').eq('user_id', uid).order('created_at', { ascending: true }),
      supabase.from('symptom_logs').select('*').eq('user_id', uid).order('created_at', { ascending: false }).limit(30),
    ]);
    if (d.error) setError(d.error.message);
    const list = (d.data as Detection[]) ?? [];
    setScans(list);
    setBeforeIdx(0);
    setBmiLogs((b.data as BmiLog[]) ?? []);
    setSymptoms((s.data as SymptomLog[]) ?? []);
    setNeedsMigration(!!(b.error || s.error));
    try {
      setThumbs(await signedUrls(list.map((x) => x.image_url)));
    } catch {
      setThumbs({});
    }
    setLoading(false);
  }, [session]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const latest = scans[scans.length - 1];
  const before = scans[Math.min(beforeIdx, Math.max(0, scans.length - 2))];

  const trend = useMemo(() => {
    if (scans.length < 2) return null;
    const a = STATUS_META[statusKey(scans[0].status)].level;
    const b = STATUS_META[statusKey(latest.status)].level;
    if (b < a) return { label: 'Improved', icon: 'trending-down' as const, color: colors.green };
    if (b > a) return { label: 'Progressed', icon: 'trending-up' as const, color: colors.red };
    return { label: 'Stable', icon: 'remove' as const, color: colors.primaryLight };
  }, [scans]);

  if (loading) {
    return (
      <Screen>
        <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: 80 }} />
      </Screen>
    );
  }

  return (
    <Screen>
      <Animated.View entering={FadeInDown.duration(500)}>
        <LinearGradient colors={gradients.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.banner}>
          <T variant="small" color={colors.cyan} style={{ fontFamily: fonts.semibold, letterSpacing: 1.2 }}>PROGRESSION TRACKER & ANALYTICS</T>
          <T variant="h2" color="#fff">Your foot health over time</T>
          <T color="#E0E7FF">Monitor changes between scans without repeated X-ray radiation.</T>
        </LinearGradient>
      </Animated.View>

      <Alert message={error} />
      {needsMigration && (
        <Alert type="info" message="BMI history and symptom log need the latest database update (run supabase/migration_v2_pages.sql)." />
      )}

      {/* Stats */}
      <View style={styles.stats}>
        <Stat icon="scan-outline" label="Total scans" value={String(scans.length)} color={colors.primary} />
        <Stat
          icon={latest ? STATUS_META[statusKey(latest.status)].icon : 'help-circle-outline'}
          label="Latest result"
          value={latest ? STATUS_META[statusKey(latest.status)].label : '—'}
          color={latest ? STATUS_META[statusKey(latest.status)].color : colors.textMuted}
        />
        <Stat icon={trend?.icon ?? 'analytics-outline'} label="Since first scan" value={trend?.label ?? 'Need 2+ scans'} color={trend?.color ?? colors.textMuted} />
        <Stat
          icon="fitness-outline"
          label="Latest BMI"
          value={bmiLogs.length ? `${bmiLogs[bmiLogs.length - 1].bmi}` : '—'}
          color={bmiLogs.length ? bmiColor[bmiLogs[bmiLogs.length - 1].bmi_status as BmiStatus] ?? colors.teal : colors.textMuted}
        />
      </View>

      {scans.length === 0 ? (
        <Card>
          <T style={{ textAlign: 'center', marginBottom: 12 }}>No scans yet. Run your first detection to start tracking.</T>
          <Button title="Go to Detection" icon="scan" onPress={() => router.push('/detect')} style={{ alignSelf: 'center' }} />
        </Card>
      ) : (
        <>
          {/* Compare */}
          <View style={[{ gap: 20 }, isDesktop && { flexDirection: 'row', alignItems: 'flex-start' }]}>
            <Card style={{ flex: isDesktop ? 1 : undefined }} delay={80}>
              <T variant="h3">Past vs current</T>
              <T variant="small" style={{ marginBottom: 12 }}>
                {scans.length > 1 ? 'Tap a photo in the timeline to change the “Before” scan.' : 'Take another scan later to compare.'}
              </T>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                {scans.length > 1 && <CompareBox scan={before} uri={thumbs[before.image_url ?? '']} label="Before" />}
                <CompareBox scan={latest} uri={thumbs[latest.image_url ?? '']} label="Latest" />
              </View>
            </Card>

            {/* Confidence trend chart */}
            <Card style={{ flex: isDesktop ? 1.2 : undefined }} delay={140}>
              <T variant="h3">Result & confidence trend</T>
              <T variant="small" style={{ marginBottom: 10 }}>Bar height = model confidence · colour = predicted class</T>
              <TrendChart scans={scans} onPress={(s) => router.push({ pathname: '/scan-detail', params: { id: s.id } })} />
              <View style={styles.legendRow}>
                {(['normal', 'early', 'severe'] as const).map((k) => (
                  <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: STATUS_META[k].color }} />
                    <T variant="small">{STATUS_META[k].label}</T>
                  </View>
                ))}
              </View>
            </Card>
          </View>

          {/* Timeline */}
          <Card delay={200} style={{ marginTop: 20 }}>
            <T variant="h3" style={{ marginBottom: 12 }}>Timeline</T>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingBottom: 4 }}>
              {[...scans].reverse().map((s) => {
                const idx = scans.indexOf(s);
                const m = STATUS_META[statusKey(s.status)];
                const isBefore = scans.length > 1 && s.id === before.id;
                return (
                  <View key={s.id} style={{ width: 120 }}>
                    <Pressable
                      onPress={() => idx < scans.length - 1 && setBeforeIdx(idx)}
                      style={[styles.thumb, { borderColor: isBefore ? colors.primary : m.color }, isBefore && { borderWidth: 3 }]}
                    >
                      {thumbs[s.image_url ?? ''] ? (
                        <Image source={{ uri: thumbs[s.image_url ?? ''] }} style={StyleSheet.absoluteFill} />
                      ) : (
                        <Ionicons name="image-outline" size={26} color={colors.border} />
                      )}
                    </Pressable>
                    <T variant="small" style={{ fontFamily: fonts.medium, color: colors.text, marginTop: 4 }}>{shortDate(s.created_at)}</T>
                    <T variant="small" color={m.color} style={{ fontFamily: fonts.semibold }}>{m.label} · {Number(s.confidence).toFixed(0)}%</T>
                    <Pressable onPress={() => router.push({ pathname: '/scan-detail', params: { id: s.id } })}>
                      <T variant="small" color={colors.primary}>Report →</T>
                    </Pressable>
                  </View>
                );
              })}
            </ScrollView>
          </Card>
        </>
      )}

      <View style={[{ gap: 20, marginTop: 20 }, isDesktop && { flexDirection: 'row', alignItems: 'flex-start' }]}>
        {/* Symptom log */}
        <Card style={{ flex: isDesktop ? 1.2 : undefined }} delay={240}>
          <SymptomForm userId={session?.user.id} disabled={needsMigration} onSaved={load} />
          <T variant="label" style={{ marginTop: 18 }}>Recent check-ins</T>
          {symptoms.length === 0 ? (
            <T variant="small">No symptom entries yet.</T>
          ) : (
            symptoms.slice(0, 8).map((s) => (
              <Animated.View key={s.id} entering={FadeIn} style={styles.logRow}>
                <View style={[styles.painDot, { backgroundColor: painColor(s.pain) }]}>
                  <T variant="small" color="#fff" style={{ fontFamily: fonts.bold }}>{s.pain}</T>
                </View>
                <View style={{ flex: 1 }}>
                  <T variant="small" style={{ fontFamily: fonts.medium, color: colors.text }}>{formatDate(s.created_at)}</T>
                  <T variant="small">
                    {[s.redness && 'Redness', s.swelling && 'Swelling', s.shoe_discomfort && 'Shoe discomfort'].filter(Boolean).join(' · ') || 'No visible symptoms'}
                    {s.notes ? ` — ${s.notes}` : ''}
                  </T>
                </View>
                <Pressable
                  onPress={async () => {
                    await supabase.from('symptom_logs').delete().eq('id', s.id);
                    load();
                  }}
                  accessibilityLabel="Delete entry"
                >
                  <Ionicons name="trash-outline" size={16} color={colors.textMuted} />
                </Pressable>
              </Animated.View>
            ))
          )}
        </Card>

        {/* BMI history */}
        <Card style={{ flex: isDesktop ? 1 : undefined }} delay={300}>
          <T variant="h3">BMI history</T>
          <T variant="small" style={{ marginBottom: 10 }}>Saved each time you press “Save to profile” on the BMI page.</T>
          {bmiLogs.length === 0 ? (
            <Button title="Calculate BMI" variant="outline" icon="calculator-outline" onPress={() => router.push('/bmi')} style={{ alignSelf: 'flex-start' }} />
          ) : (
            <BmiChart logs={bmiLogs} />
          )}
        </Card>
      </View>
    </Screen>
  );
}

/* ---------------- pieces ---------------- */

function Stat({ icon, label, value, color }: { icon: keyof typeof Ionicons.glyphMap; label: string; value: string; color: string }) {
  return (
    <Animated.View entering={FadeInUp.duration(400)} style={styles.stat}>
      <View style={[styles.statIcon, { backgroundColor: color + '1A' }]}>
        <Ionicons name={icon} size={20} color={color} />
      </View>
      <View style={{ flex: 1 }}>
        <T variant="small">{label}</T>
        <T style={{ fontFamily: fonts.bold, color }}>{value}</T>
      </View>
    </Animated.View>
  );
}

function CompareBox({ scan, uri, label }: { scan: Detection; uri?: string; label: string }) {
  const m = STATUS_META[statusKey(scan.status)];
  return (
    <View style={{ flex: 1 }}>
      <View style={[styles.compareImg, { borderColor: m.color }]}>
        {uri ? <Image source={{ uri }} style={StyleSheet.absoluteFill} /> : <Ionicons name="image-outline" size={28} color={colors.border} />}
        <View style={styles.compareTag}>
          <T variant="small" color="#fff" style={{ fontFamily: fonts.semibold, fontSize: 11 }}>{label}</T>
        </View>
      </View>
      <T variant="small" style={{ marginTop: 6, color: colors.text }}>{formatDate(scan.created_at, false)}</T>
      <Badge label={`${m.label} · ${Number(scan.confidence).toFixed(0)}%`} color={m.color} />
    </View>
  );
}

const CHART_H = 150;

function TrendChart({ scans, onPress }: { scans: Detection[]; onPress: (s: Detection) => void }) {
  return (
    <View style={{ flexDirection: 'row' }}>
      <View style={{ width: 30, height: CHART_H, justifyContent: 'space-between' }}>
        {['100', '50', '0'].map((v) => (
          <T key={v} variant="small" style={{ fontSize: 10, lineHeight: 12 }}>{v}%</T>
        ))}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1 }}>
        <View>
          <View style={[styles.chartArea, { height: CHART_H }]}>
            {[0, 0.5, 1].map((f) => (
              <View key={f} style={[styles.gridLine, { top: f * (CHART_H - 1) }]} />
            ))}
            {scans.map((s, i) => {
              const m = STATUS_META[statusKey(s.status)];
              const h = Math.max(4, (Number(s.confidence) / 100) * CHART_H);
              return (
                <Pressable key={s.id} onPress={() => onPress(s)} style={styles.barSlot}>
                  <Animated.View
                    entering={FadeInUp.delay(i * 60).duration(500)}
                    style={[styles.bar, { height: h, backgroundColor: m.color }]}
                  />
                </Pressable>
              );
            })}
          </View>
          <View style={{ flexDirection: 'row' }}>
            {scans.map((s) => (
              <T key={s.id} variant="small" style={styles.barLabel} numberOfLines={1}>{shortDate(s.created_at)}</T>
            ))}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

function BmiChart({ logs }: { logs: BmiLog[] }) {
  const max = Math.max(35, ...logs.map((l) => Number(l.bmi)));
  return (
    <View style={{ gap: 8 }}>
      {logs.slice(-8).map((l) => {
        const c = bmiColor[l.bmi_status as BmiStatus] ?? colors.teal;
        return (
          <View key={l.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <T variant="small" style={{ width: 56 }}>{shortDate(l.created_at)}</T>
            <View style={styles.bmiTrack}>
              <Animated.View entering={FadeIn.duration(500)} style={{ width: `${(Number(l.bmi) / max) * 100}%`, height: 10, borderRadius: 5, backgroundColor: c }} />
            </View>
            <T variant="small" style={{ width: 92, color: colors.text, fontFamily: fonts.medium }}>{l.bmi} · {l.bmi_status}</T>
          </View>
        );
      })}
    </View>
  );
}

const painColor = (p: number) => (p <= 3 ? colors.green : p <= 6 ? colors.amber : colors.red);

function SymptomForm({ userId, disabled, onSaved }: { userId?: string; disabled: boolean; onSaved: () => void }) {
  const [pain, setPain] = useState(0);
  const [redness, setRedness] = useState(false);
  const [swelling, setSwelling] = useState(false);
  const [shoe, setShoe] = useState(false);
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const save = async () => {
    if (!userId) return;
    setBusy(true);
    setErr('');
    setMsg('');
    const { error } = await supabase.from('symptom_logs').insert({
      user_id: userId,
      pain,
      redness,
      swelling,
      shoe_discomfort: shoe,
      notes: notes.trim() || null,
    });
    setBusy(false);
    if (error) return setErr(error.message);
    setMsg('Check-in saved.');
    setPain(0);
    setRedness(false);
    setSwelling(false);
    setShoe(false);
    setNotes('');
    onSaved();
  };

  const Toggle = ({ on, set, label, icon }: { on: boolean; set: (v: boolean) => void; label: string; icon: keyof typeof Ionicons.glyphMap }) => (
    <Pressable onPress={() => set(!on)} style={[styles.toggle, on && styles.toggleOn]}>
      <Ionicons name={icon} size={15} color={on ? '#fff' : colors.primary} />
      <T variant="small" color={on ? '#fff' : colors.text} style={{ fontFamily: fonts.medium }}>{label}</T>
    </Pressable>
  );

  return (
    <View>
      <T variant="h3">Symptom & pain check-in</T>
      <T variant="small" style={{ marginBottom: 12 }}>Log how your big-toe joint feels today.</T>
      <Alert message={err} />
      <Alert message={msg} type="success" />
      <T variant="label">Pain level (0 = none, 10 = worst)</T>
      <View style={styles.painRow}>
        {Array.from({ length: 11 }, (_, i) => (
          <Pressable key={i} onPress={() => setPain(i)} style={[styles.painChip, pain === i && { backgroundColor: painColor(i), borderColor: painColor(i) }]}>
            <T variant="small" color={pain === i ? '#fff' : colors.text} style={{ fontFamily: fonts.semibold }}>{i}</T>
          </Pressable>
        ))}
      </View>
      <View style={styles.toggles}>
        <Toggle on={redness} set={setRedness} label="Redness" icon="flame-outline" />
        <Toggle on={swelling} set={setSwelling} label="Swelling" icon="water-outline" />
        <Toggle on={shoe} set={setShoe} label="Shoe discomfort" icon="footsteps-outline" />
      </View>
      <TextInput
        placeholder="Notes (optional) — e.g. sore after long walk"
        placeholderTextColor="#98A2B3"
        value={notes}
        onChangeText={setNotes}
        maxLength={500}
        style={styles.notes}
        multiline
      />
      <Button title="Save check-in" icon="checkmark" onPress={save} loading={busy} disabled={disabled} style={{ alignSelf: 'flex-start', marginTop: 10 }} />
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { borderRadius: radius.lg, padding: 22, marginBottom: 20, gap: 4 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 20 },
  stat: { flexGrow: 1, flexBasis: 160, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: radius.md, backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border },
  statIcon: { width: 38, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  compareImg: { width: '100%', aspectRatio: 1, borderRadius: radius.md, overflow: 'hidden', borderWidth: 2, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F5F7FF' },
  compareTag: { position: 'absolute', top: 8, left: 8, backgroundColor: 'rgba(15,23,42,0.7)', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  chartArea: { flexDirection: 'row', alignItems: 'flex-end', borderLeftWidth: 1, borderBottomWidth: 1, borderColor: colors.border, minWidth: 220 },
  gridLine: { position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: '#EEF1F8' },
  barSlot: { width: 44, alignItems: 'center', justifyContent: 'flex-end', height: '100%' },
  bar: { width: 22, borderTopLeftRadius: 6, borderTopRightRadius: 6 },
  barLabel: { width: 44, textAlign: 'center', fontSize: 10, marginTop: 4 },
  legendRow: { flexDirection: 'row', gap: 14, marginTop: 10, flexWrap: 'wrap' },
  thumb: { width: 120, height: 120, borderRadius: radius.md, overflow: 'hidden', borderWidth: 2, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F5F7FF' },
  logRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.border },
  painDot: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  painRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 },
  painChip: { width: 34, height: 34, borderRadius: 17, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  toggles: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: colors.border },
  toggleOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  notes: { marginTop: 12, borderWidth: 1.5, borderColor: colors.border, borderRadius: radius.md, padding: 12, minHeight: 60, fontFamily: fonts.regular, fontSize: 14, color: colors.text, textAlignVertical: 'top' },
  bmiTrack: { flex: 1, height: 10, borderRadius: 5, backgroundColor: '#EEF1F8', overflow: 'hidden' },
});
