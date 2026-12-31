import React, { useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, ZoomIn } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Screen } from '@/components/Screen';
import { CameraModal, FRAME_SIZE } from '@/components/CameraModal';
import { ConfidenceBar, statusColor } from '@/components/ConfidenceBar';
import { GradCamViewer } from '@/components/GradCamViewer';
import { ImageCropper } from '@/components/ImageCropper';
import { Alert, Badge, Button, Card, T } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useResponsive } from '@/hooks/useResponsive';
import { predictHV, Prediction } from '@/lib/api';
import { normalise, PickedImage, pickFromLibrary, uploadImage } from '@/lib/image';
import { useRouter } from 'expo-router';
import { CaptureGuideModal, shouldShowCaptureGuide } from '@/components/CaptureChecklist';
import { statusKey } from '@/lib/status';
import { supabase } from '@/lib/supabase';
import { colors, fonts, gradients, radius } from '@/theme';

const ADVICE: Record<string, string> = {
  normal: 'No signs of Hallux Valgus detected. Keep wearing comfortable, wide-toe-box footwear.',
  early: 'Early signs detected. Consider footwear changes, toe exercises and a check-up with a podiatrist.',
  severe: 'Signs of severe HV detected. Please consult an orthopaedic specialist for clinical assessment.',
};
const adviceFor = (s: string) =>
  s.toLowerCase().includes('normal') ? ADVICE.normal : s.toLowerCase().includes('severe') ? ADVICE.severe : ADVICE.early;

export default function Detect() {
  const { session, profile } = useAuth();
  const { isDesktop } = useResponsive();
  const [image, setImage] = useState<PickedImage | null>(null);
  const [camera, setCamera] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Prediction | null>(null);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');
  const [savedId, setSavedId] = useState<string | null>(null);
  const [guide, setGuide] = useState(false);
  const router = useRouter();

  // Show the capture checklist before the camera (unless the user turned it off).
  const openCamera = async () => {
    if (await shouldShowCaptureGuide()) setGuide(true);
    else setCamera(true);
  };

  const [sourceUri, setSourceUri] = useState<string | null>(null); // uncropped original (for re-cropping)
  const [cropUri, setCropUri] = useState<string | null>(null); // image currently open in the cropper

  const choose = (img: PickedImage | null) => {
    if (!img) return;
    setImage(img);
    setResult(null);
    setError('');
    setSaved('');
    setSavedId(null);
  };

  // Any new image (upload or camera) goes through the cropper first.
  const openCropper = (img: PickedImage | null) => {
    if (!img) return;
    setSourceUri(img.uri);
    setCropUri(img.uri);
  };

  const upload = async () => {
    try {
      openCropper(await pickFromLibrary());
    } catch (e: any) {
      setError(e.message);
    }
  };

  const detect = async () => {
    if (!image || !session) return;
    setLoading(true);
    setError('');
    setSaved('');
    setSavedId(null);
    try {
      const pred = await predictHV(image.base64);
      setResult(pred);
      // Auto-save: photo + Grad-CAM -> Storage, result -> detections table.
      try {
        const path = await uploadImage('scans', session.user.id, image);
        let camPath: string | null = null;
        if (pred.gradcam) {
          try {
            camPath = await uploadImage('scans', session.user.id, normalise(pred.gradcam), '_gradcam');
          } catch {
            camPath = null; // report still works without it
          }
        }
        const { data: row, error: dbErr } = await supabase
          .from('detections')
          .insert({
            user_id: session.user.id,
            image_url: path,
            gradcam_url: camPath,
            probabilities: pred.probabilities,
            quality: pred.quality ?? null,
            status: pred.status,
            confidence: pred.confidence,
          })
          .select('id')
          .single();
        if (dbErr) throw dbErr;
        setSavedId(row?.id ?? null);
        setSaved('Result saved to your detection history.');
      } catch (e: any) {
        setError(`Detection done, but saving failed: ${e.message}`);
      }
    } catch (e: any) {
      setError(e.message ?? 'Detection failed.');
    } finally {
      setLoading(false);
    }
  };

  const color = result ? statusColor(result.status) : colors.primary;

  return (
    <Screen>
      <Animated.View entering={FadeInDown.duration(600)}>
        <LinearGradient colors={gradients.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.banner}>
          <T variant="small" color={colors.cyan} style={{ fontFamily: fonts.semibold, letterSpacing: 1.2 }}>HV DETECTION</T>
          <T variant="h2" color="#fff">Hi{profile?.full_name ? `, ${profile.full_name.split(' ')[0]}` : ''} 👋</T>
          <T color="#E0E7FF">Capture or upload a top-view photo of your foot, then tap Detect.</T>
          <Pressable onPress={() => router.push('/capture-guide')} style={styles.guideLink}>
            <Ionicons name="camera-outline" size={15} color={colors.cyan} />
            <T variant="small" color={colors.cyan} style={{ fontFamily: fonts.semibold }}>How to take a good foot photo →</T>
          </Pressable>
        </LinearGradient>
      </Animated.View>

      <View style={[styles.row, isDesktop && { flexDirection: 'row', alignItems: 'flex-start' }]}>
        {/* INPUT */}
        <Card style={{ flex: isDesktop ? 1 : undefined }} delay={100}>
          <T variant="h3" style={{ marginBottom: 14 }}>1 · Image input</T>
          <Pressable onPress={upload} style={styles.preview}>
            {image ? (
              <Animated.View entering={ZoomIn.duration(350)} style={StyleSheet.absoluteFill}>
                <Image source={{ uri: image.uri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
              </Animated.View>
            ) : (
              <View style={styles.empty}>
                <Ionicons name="image-outline" size={46} color={colors.primaryLight} />
                <T variant="small" style={{ textAlign: 'center', marginTop: 8 }}>
                  No image yet{'\n'}Tap to upload ({FRAME_SIZE}×{FRAME_SIZE})
                </T>
              </View>
            )}
          </Pressable>
          <View style={styles.btnRow}>
            <Button title="Camera" variant="outline" icon="camera-outline" onPress={openCamera} style={{ flex: 1 }} />
            <Button title="Upload" variant="outline" icon="cloud-upload-outline" onPress={upload} style={{ flex: 1 }} />
          </View>
          {sourceUri && (
            <Button title="Re-crop / zoom" variant="ghost" icon="crop" onPress={() => setCropUri(sourceUri)} style={{ marginTop: 6 }} />
          )}
          <Button title={loading ? 'Analysing…' : 'Detect'} icon="scan" onPress={detect} loading={loading} disabled={!image} style={{ marginTop: 12 }} />
        </Card>

        {/* RESULT */}
        <Card style={{ flex: isDesktop ? 1 : undefined }} delay={200}>
          <T variant="h3" style={{ marginBottom: 14 }}>2 · Detection result</T>
          <Alert message={error} />
          <Alert message={saved} type="success" />
          {result ? (
            <Animated.View entering={FadeIn.duration(500)}>
              <T variant="small">Predicted status</T>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 6 }}>
                <Animated.View entering={ZoomIn.springify()} style={[styles.statusIcon, { backgroundColor: color + '1F' }]}>
                  <Ionicons name={result.status.toLowerCase().includes('normal') ? 'checkmark-circle' : 'alert-circle'} size={30} color={color} />
                </Animated.View>
                <View>
                  <T variant="h2" color={color}>{result.status}</T>
                  <Badge label={`${result.confidence.toFixed(1)}% confidence`} color={color} />
                </View>
              </View>
              <View style={{ marginTop: 18 }}>
                <ConfidenceBar label="Confidence" value={result.confidence} color={color} height={16} />
              </View>
              {image && <GradCamViewer original={image.uri} gradcam={result.gradcam} heatmap={result.heatmap} />}
              <T variant="label" style={{ marginTop: 16 }}>All class probabilities</T>
              {Object.entries(result.probabilities).map(([k, v]) => (
                <ConfidenceBar key={k} label={k} value={v} color={statusColor(k)} height={8} />
              ))}
              <View style={[styles.advice, { borderColor: color }]}>
                <Ionicons name="information-circle-outline" size={18} color={color} />
                <T variant="small" style={{ flex: 1, color: colors.text }}>{adviceFor(result.status)}</T>
              </View>
              {!!result.quality && !result.quality.ok && (
                <View style={styles.quality}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                    <Ionicons name="warning-outline" size={16} color={colors.amber} />
                    <T variant="small" style={{ fontFamily: fonts.semibold, color: colors.text }}>
                      Photo quality {result.quality.score}/100 — result may be less reliable
                    </T>
                  </View>
                  {result.quality.warnings.map((w) => (
                    <T key={w} variant="small">• {w}</T>
                  ))}
                  <Pressable onPress={() => router.push('/capture-guide')}>
                    <T variant="small" color={colors.primary} style={{ fontFamily: fonts.semibold, marginTop: 4 }}>Open photo guide →</T>
                  </Pressable>
                </View>
              )}

              <View style={styles.nextRow}>
                {savedId && (
                  <Button
                    title="View full report"
                    icon="document-text-outline"
                    onPress={() => router.push({ pathname: '/scan-detail', params: { id: savedId } })}
                    style={{ flexGrow: 1 }}
                  />
                )}
                <Button title="Care guide" variant="outline" icon="fitness-outline" onPress={() => router.push('/care-guide')} style={{ flexGrow: 1 }} />
                {statusKey(result.status) !== 'normal' && (
                  <Button title="Find a clinic" variant="outline" icon="medkit-outline" onPress={() => router.push('/clinics')} style={{ flexGrow: 1 }} />
                )}
              </View>

              <T variant="small" style={{ marginTop: 10, fontStyle: 'italic' }}>
                Screening aid only — not a medical diagnosis.
              </T>
            </Animated.View>
          ) : (
            <View style={styles.placeholder}>
              <Ionicons name="analytics-outline" size={48} color={colors.border} />
              <T variant="small" style={{ textAlign: 'center', marginTop: 8 }}>
                {loading ? 'Running the model…' : 'Your predicted status and confidence will appear here.'}
              </T>
            </View>
          )}
        </Card>
      </View>

      <CaptureGuideModal
        visible={guide}
        onCancel={() => setGuide(false)}
        onContinue={() => {
          setGuide(false);
          setCamera(true);
        }}
        onOpenFullGuide={() => {
          setGuide(false);
          router.push('/capture-guide');
        }}
      />
      <CameraModal visible={camera} onClose={() => setCamera(false)} onCapture={openCropper} />
      <ImageCropper
        uri={cropUri}
        title="Position the foot"
        outputSize={640}
        onCancel={() => setCropUri(null)}
        onDone={(img) => {
          setCropUri(null);
          choose(img);
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  banner: { borderRadius: radius.lg, padding: 24, marginBottom: 22, gap: 4 },
  row: { gap: 20 },
  preview: {
    width: FRAME_SIZE,
    aspectRatio: 1,
    maxWidth: '100%',
    alignSelf: 'center',
    borderRadius: radius.md,
    overflow: 'hidden',
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: colors.primaryLight,
    backgroundColor: '#F5F7FF',
  },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  btnRow: { flexDirection: 'row', gap: 10, marginTop: 16 },
  statusIcon: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  advice: { flexDirection: 'row', gap: 8, padding: 12, borderRadius: radius.md, borderWidth: 1, marginTop: 10, backgroundColor: '#FAFBFF' },
  guideLink: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8, alignSelf: 'flex-start' },
  quality: { marginTop: 12, padding: 12, borderRadius: radius.md, backgroundColor: '#FFFBEB', borderWidth: 1, borderColor: '#FCD34D' },
  nextRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 16 },
  placeholder: { alignItems: 'center', justifyContent: 'center', paddingVertical: 60 },
});
