import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Image, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Screen } from '@/components/Screen';
import { ConfidenceBar } from '@/components/ConfidenceBar';
import { Alert, Badge, Button, Card, T } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useResponsive } from '@/hooks/useResponsive';
import { signedUrls } from '@/lib/image';
import { buildReportHtml, downloadReportPdf, reportFileName, shareReportPdf, toDataUri } from '@/lib/report';
import { DISCLAIMER, formatDate, STATUS_META, statusKey } from '@/lib/status';
import { Detection, supabase } from '@/lib/supabase';
import { confirmAsync } from '@/lib/confirm';
import { deleteScans } from '@/lib/history';
import { colors, fonts, gradients, radius } from '@/theme';

type View3 = 'side' | 'overlay';

export default function ScanDetail() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const { session, profile } = useAuth();
  const { isDesktop } = useResponsive();

  const [scan, setScan] = useState<Detection | null>(null);
  const [urls, setUrls] = useState<{ photo?: string; cam?: string }>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [pdfBusy, setPdfBusy] = useState<'download' | 'share' | null>(null);
  const [pdfSaved, setPdfSaved] = useState('');
  const [mode, setMode] = useState<View3>('side');
  const [opacity, setOpacity] = useState(0.6);

  const load = useCallback(async () => {
    if (!session) return;
    setLoading(true);
    setError('');
    try {
      let q = supabase.from('detections').select('*').eq('user_id', session.user.id);
      q = id ? q.eq('id', id) : q.order('created_at', { ascending: false }).limit(1);
      const { data, error } = await q.maybeSingle();
      if (error) throw error;
      if (!data) throw new Error(id ? 'Scan not found.' : 'You have no scans yet — run a detection first.');
      const d = data as Detection;
      setScan(d);
      const signed = await signedUrls([d.image_url, d.gradcam_url]);
      setUrls({ photo: d.image_url ? signed[d.image_url] : undefined, cam: d.gradcam_url ? signed[d.gradcam_url] : undefined });
    } catch (e: any) {
      setError(e.message ?? 'Could not load this scan.');
    } finally {
      setLoading(false);
    }
  }, [session, id]);

  useEffect(() => {
    load();
  }, [load]);

  const [deleting, setDeleting] = useState(false);
  const removeScan = async () => {
    if (!scan || !session) return;
    const ok = await confirmAsync(
      'Delete this scan?',
      `${scan.status} · ${formatDate(scan.created_at)}\n\nThe photo, Grad-CAM image and result will be permanently removed.`,
    );
    if (!ok) return;
    setDeleting(true);
    try {
      await deleteScans(session.user.id, [scan]);
      router.replace('/profile');
    } catch (e: any) {
      setError(e.message ?? 'Could not delete this scan.');
      setDeleting(false);
    }
  };

  const makePdf = async (action: 'download' | 'share') => {
    if (!scan || pdfBusy) return;
    setPdfBusy(action);
    setPdfSaved('');
    setError('');
    try {
      const [photo, gradcam] = await Promise.all([toDataUri(urls.photo), toDataUri(urls.cam)]);
      const html = buildReportHtml({ detection: scan, profile, photo, gradcam });
      const fileName = reportFileName(scan.created_at);
      if (action === 'share') await shareReportPdf(html, fileName);
      else if (await downloadReportPdf(html, fileName)) setPdfSaved(`Report saved as ${fileName}`);
    } catch (e: any) {
      setError(e.message ?? 'Could not create the PDF.');
    } finally {
      setPdfBusy(null);
    }
  };

  if (loading) {
    return (
      <Screen>
        <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: 80 }} />
      </Screen>
    );
  }

  if (!scan) {
    return (
      <Screen>
        <Card>
          <Alert message={error || 'Scan not found.'} />
          <Button title="Go to Detection" icon="scan" onPress={() => router.replace('/detect')} />
        </Card>
      </Screen>
    );
  }

  const key = statusKey(scan.status);
  const meta = STATUS_META[key];
  const probs = scan.probabilities ?? { [scan.status]: Number(scan.confidence) };

  return (
    <Screen>
      {/* Banner */}
      <Animated.View entering={FadeInDown.duration(500)}>
        <LinearGradient colors={gradients.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.banner}>
          <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/profile'))} style={styles.back}>
            <Ionicons name="arrow-back" size={18} color="#fff" />
            <T variant="small" color="#fff">Back</T>
          </Pressable>
          <T variant="small" color={colors.cyan} style={{ fontFamily: fonts.semibold, letterSpacing: 1.2 }}>SCAN DETAIL & GRAD-CAM REPORT</T>
          <T variant="h2" color="#fff">{formatDate(scan.created_at)}</T>
        </LinearGradient>
      </Animated.View>

      <Alert message={error} />

      <View style={[{ gap: 20 }, isDesktop && { flexDirection: 'row', alignItems: 'flex-start' }]}>
        {/* RESULT */}
        <Card style={{ flex: isDesktop ? 1 : undefined }} delay={80}>
          <T variant="h3" style={{ marginBottom: 12 }}>Predicted class</T>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={[styles.statusIcon, { backgroundColor: meta.color + '1F' }]}>
              <Ionicons name={meta.icon} size={30} color={meta.color} />
            </View>
            <View>
              <T variant="h2" color={meta.color}>{meta.label}</T>
              <Badge label={`${Number(scan.confidence).toFixed(1)}% confidence`} color={meta.color} />
            </View>
          </View>
          <View style={{ marginTop: 18 }}>
            <ConfidenceBar label="Confidence" value={Number(scan.confidence)} color={meta.color} height={14} />
          </View>
          <T variant="label" style={{ marginTop: 6 }}>Class probabilities</T>
          {Object.entries(probs)
            .sort((a, b) => b[1] - a[1])
            .map(([k, v]) => (
              <ConfidenceBar key={k} label={k} value={Number(v)} color={STATUS_META[statusKey(k)].color} height={8} />
            ))}
          {!scan.probabilities && (
            <T variant="small" style={{ fontStyle: 'italic' }}>Full probabilities are saved for scans made after this update.</T>
          )}

          {!!scan.quality && (
            <View style={[styles.quality, scan.quality.ok ? styles.qualityOk : styles.qualityWarn]}>
              <Ionicons name={scan.quality.ok ? 'checkmark-circle-outline' : 'warning-outline'} size={16} color={scan.quality.ok ? colors.green : colors.amber} />
              <View style={{ flex: 1 }}>
                <T variant="small" style={{ fontFamily: fonts.semibold, color: colors.text }}>Photo quality {scan.quality.score}/100</T>
                {scan.quality.warnings.map((w) => (
                  <T key={w} variant="small">• {w}</T>
                ))}
              </View>
            </View>
          )}
        </Card>

        {/* IMAGES */}
        <Card style={{ flex: isDesktop ? 1.3 : undefined }} delay={160}>
          <View style={styles.rowBetween}>
            <T variant="h3">Photo vs Grad-CAM</T>
            {urls.cam && (
              <View style={styles.tabs}>
                {(['side', 'overlay'] as View3[]).map((m) => (
                  <Pressable key={m} onPress={() => setMode(m)} style={[styles.tab, mode === m && styles.tabOn]}>
                    <T variant="small" color={mode === m ? '#fff' : colors.primary} style={{ fontFamily: fonts.medium }}>
                      {m === 'side' ? 'Side by side' : 'Overlay'}
                    </T>
                  </Pressable>
                ))}
              </View>
            )}
          </View>

          {mode === 'side' || !urls.cam ? (
            <View style={styles.sideBySide}>
              <ImageBox uri={urls.photo} label="Original photo" />
              <ImageBox uri={urls.cam} label="Grad-CAM heatmap" empty="Grad-CAM is saved for scans made after this update." />
            </View>
          ) : (
            <Animated.View entering={FadeIn} style={{ alignItems: 'center', marginTop: 12 }}>
              <View style={styles.overlayBox}>
                {urls.photo && <Image source={{ uri: urls.photo }} style={StyleSheet.absoluteFill} />}
                <Image source={{ uri: urls.cam }} style={[StyleSheet.absoluteFill, { opacity }]} />
              </View>
              <View style={styles.opRow}>
                <T variant="small">Heatmap</T>
                {[0, 0.3, 0.6, 1].map((o) => (
                  <Pressable key={o} onPress={() => setOpacity(o)} style={[styles.opBtn, opacity === o && styles.tabOn]}>
                    <T variant="small" color={opacity === o ? '#fff' : colors.primary}>{Math.round(o * 100)}%</T>
                  </Pressable>
                ))}
              </View>
            </Animated.View>
          )}

          <LinearGradient
            colors={['#00007F', '#0000FF', '#00FFFF', '#FFFF00', '#FF0000', '#7F0000']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.legend}
          />
          <View style={styles.rowBetween}>
            <T variant="small">Low attention</T>
            <T variant="small">High attention</T>
          </View>

          <View style={styles.explain}>
            <T variant="small" style={{ fontFamily: fonts.semibold, color: colors.text, marginBottom: 4 }}>
              How to read this
            </T>
            <T variant="small">
              • Red / yellow areas influenced the prediction most.{'\n'}
              • A trustworthy result focuses on the <T variant="small" style={{ fontFamily: fonts.semibold, color: colors.text }}>first metatarsal head / big-toe joint</T> (the bunion area on the inner side of the foot).{'\n'}
              • If the hottest area is on the background, the small toes or the photo edges, retake the photo following the capture guide.
            </T>
          </View>
        </Card>
      </View>

      {/* ACTIONS */}
      <Card delay={240} style={{ marginTop: 20 }}>
        <T variant="h3" style={{ marginBottom: 6 }}>Screening summary</T>
        <T variant="small" style={{ marginBottom: 14 }}>
          Download a printable PDF with your details, the result, both images and care advice to show an orthopaedic doctor or podiatrist.
        </T>
        {/* Shown here as well as at the top, because this is where the user is looking. */}
        <Alert message={error} />
        <Alert message={pdfSaved} type="success" />
        <View style={styles.actions}>
          <Button title={pdfBusy === 'download' ? 'Preparing PDF…' : 'Download PDF'} icon="download-outline" onPress={() => makePdf('download')} loading={pdfBusy === 'download'} disabled={!!pdfBusy} style={{ flexGrow: 1 }} />
          {Platform.OS !== 'web' && (
            <Button title={pdfBusy === 'share' ? 'Preparing PDF…' : 'Share PDF'} variant="outline" icon="share-social-outline" onPress={() => makePdf('share')} loading={pdfBusy === 'share'} disabled={!!pdfBusy} style={{ flexGrow: 1 }} />
          )}
          <Button title="Care guide" variant="outline" icon="fitness-outline" onPress={() => router.push('/care-guide')} style={{ flexGrow: 1 }} />
          {key !== 'normal' && (
            <Button title="Find a clinic" variant="outline" icon="medkit-outline" onPress={() => router.push('/clinics')} style={{ flexGrow: 1 }} />
          )}
        </View>
        <Pressable onPress={removeScan} disabled={deleting} style={styles.deleteBtn} accessibilityLabel="Delete this scan">
          {deleting ? <ActivityIndicator size="small" color={colors.red} /> : <Ionicons name="trash-outline" size={16} color={colors.red} />}
          <T variant="small" color={colors.red} style={{ fontFamily: fonts.semibold }}>Delete this scan</T>
        </Pressable>
        <T variant="small" style={{ marginTop: 14, fontStyle: 'italic' }}>{DISCLAIMER}</T>
      </Card>
    </Screen>
  );
}

function ImageBox({ uri, label, empty = 'Image not available.' }: { uri?: string; label: string; empty?: string }) {
  return (
    <View style={{ flex: 1 }}>
      <View style={styles.imgBox}>
        {uri ? (
          <Image source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
        ) : (
          <View style={styles.noImg}>
            <Ionicons name="image-outline" size={28} color={colors.border} />
            <T variant="small" style={{ textAlign: 'center', fontSize: 11, marginTop: 4 }}>{empty}</T>
          </View>
        )}
      </View>
      <T variant="small" style={{ textAlign: 'center', marginTop: 6, fontFamily: fonts.medium }}>{label}</T>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { borderRadius: radius.lg, padding: 22, marginBottom: 20, gap: 4 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', marginBottom: 8, paddingVertical: 4, paddingHorizontal: 10, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.15)' },
  statusIcon: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  quality: { flexDirection: 'row', gap: 8, marginTop: 14, padding: 10, borderRadius: radius.md, borderWidth: 1 },
  qualityOk: { backgroundColor: '#ECFDF5', borderColor: '#6EE7B7' },
  qualityWarn: { backgroundColor: '#FFFBEB', borderColor: '#FCD34D' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  tabs: { flexDirection: 'row', backgroundColor: '#EEF2FF', borderRadius: 999, padding: 3 },
  tab: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 999 },
  tabOn: { backgroundColor: colors.primary },
  sideBySide: { flexDirection: 'row', gap: 10, marginTop: 12 },
  imgBox: { width: '100%', aspectRatio: 1, borderRadius: radius.md, overflow: 'hidden', backgroundColor: '#F5F7FF', borderWidth: 1, borderColor: colors.border },
  noImg: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 8 },
  overlayBox: { width: 320, maxWidth: '100%', aspectRatio: 1, borderRadius: radius.md, overflow: 'hidden', backgroundColor: '#0F172A' },
  opRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 },
  opBtn: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: '#EEF2FF' },
  legend: { height: 8, borderRadius: 4, marginTop: 14, marginBottom: 4 },
  explain: { marginTop: 12, padding: 12, borderRadius: radius.md, backgroundColor: '#F5F7FF' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  deleteBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', marginTop: 14, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: '#FCA5A5', backgroundColor: '#FEF2F2' },
});
