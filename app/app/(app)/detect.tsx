import React, { useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, ZoomIn } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Screen } from '@/components/Screen';
import { CameraModal, FRAME_SIZE } from '@/components/CameraModal';
import { ConfidenceBar, statusColor } from '@/components/ConfidenceBar';
import { Alert, Badge, Button, Card, T } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useResponsive } from '@/hooks/useResponsive';
import { predictHV, Prediction } from '@/lib/api';
import { PickedImage, pickFromLibrary, uploadImage } from '@/lib/image';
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

  const choose = (img: PickedImage | null) => {
    if (!img) return;
    setImage(img);
    setResult(null);
    setError('');
    setSaved('');
  };

  const upload = async () => {
    try {
      choose(await pickFromLibrary([1, 1]));
    } catch (e: any) {
      setError(e.message);
    }
  };

  const detect = async () => {
    if (!image || !session) return;
    setLoading(true);
    setError('');
    setSaved('');
    try {
      const pred = await predictHV(image.base64);
      setResult(pred);
      // Auto-save: image -> Storage, result -> detections table.
      try {
        const path = await uploadImage('scans', session.user.id, image);
        const { error: dbErr } = await supabase.from('detections').insert({
          user_id: session.user.id,
          image_url: path,
          status: pred.status,
          confidence: pred.confidence,
        });
        if (dbErr) throw dbErr;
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
        </LinearGradient>
      </Animated.View>

      <View style={[styles.row, isDesktop && { flexDirection: 'row', alignItems: 'flex-start' }]}>
        {/* INPUT */}
        <Card style={{ flex: 1 }} delay={100}>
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
            <Button title="Camera" variant="outline" icon="camera-outline" onPress={() => setCamera(true)} style={{ flex: 1 }} />
            <Button title="Upload" variant="outline" icon="cloud-upload-outline" onPress={upload} style={{ flex: 1 }} />
          </View>
          <Button title={loading ? 'Analysing…' : 'Detect'} icon="scan" onPress={detect} loading={loading} disabled={!image} style={{ marginTop: 12 }} />
        </Card>

        {/* RESULT */}
        <Card style={{ flex: 1 }} delay={200}>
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
              <T variant="label" style={{ marginTop: 8 }}>All class probabilities</T>
              {Object.entries(result.probabilities).map(([k, v]) => (
                <ConfidenceBar key={k} label={k} value={v} color={statusColor(k)} height={8} />
              ))}
              <View style={[styles.advice, { borderColor: color }]}>
                <Ionicons name="information-circle-outline" size={18} color={color} />
                <T variant="small" style={{ flex: 1, color: colors.text }}>{adviceFor(result.status)}</T>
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

      <CameraModal visible={camera} onClose={() => setCamera(false)} onCapture={choose} />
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
  placeholder: { alignItems: 'center', justifyContent: 'center', paddingVertical: 60 },
});
