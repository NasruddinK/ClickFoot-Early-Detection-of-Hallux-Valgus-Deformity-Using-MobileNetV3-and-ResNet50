import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import Animated, { FadeInDown, FadeInRight } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Screen } from '@/components/Screen';
import { CameraModal } from '@/components/CameraModal';
import { statusColor } from '@/components/ConfidenceBar';
import { Alert, Badge, Button, Card, Input, T, usePressScale } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useResponsive } from '@/hooks/useResponsive';
import { bmiColor, BmiStatus } from '@/lib/bmi';
import { PickedImage, pickFromLibrary, publicUrl, uploadImage } from '@/lib/image';
import { Detection, supabase } from '@/lib/supabase';
import { colors, fonts, gradients, radius } from '@/theme';

const AVATAR = 130;

function InfoTile({ icon, label, value, color = colors.primary }: { icon: keyof typeof Ionicons.glyphMap; label: string; value: React.ReactNode; color?: string }) {
  return (
    <View style={styles.tile}>
      <View style={[styles.tileIcon, { backgroundColor: color + '1A' }]}>
        <Ionicons name={icon} size={20} color={color} />
      </View>
      <View style={{ flex: 1 }}>
        <T variant="small">{label}</T>
        {typeof value === 'string' ? <T variant="h3">{value}</T> : value}
      </View>
    </View>
  );
}

export default function Profile() {
  const router = useRouter();
  const { session, profile, refreshProfile, signOut } = useAuth();
  const { isDesktop } = useResponsive();
  const [history, setHistory] = useState<Detection[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [camera, setCamera] = useState(false);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const avatarAnim = usePressScale(0.95, 1.05);

  const loadHistory = useCallback(async () => {
    if (!session) return;
    setLoadingHistory(true);
    const { data, error } = await supabase
      .from('detections')
      .select('*')
      .eq('user_id', session.user.id)
      .order('created_at', { ascending: false });
    if (error) setError(error.message);
    setHistory((data as Detection[]) ?? []);
    setLoadingHistory(false);
  }, [session]);

  useFocusEffect(
    useCallback(() => {
      refreshProfile();
      loadHistory();
    }, [loadHistory]),
  );

  const saveAvatar = async (img: PickedImage | null) => {
    if (!img || !session) return;
    setUploading(true);
    setError('');
    try {
      const path = await uploadImage('avatars', session.user.id, img);
      const { error } = await supabase.from('profiles').update({ avatar_url: publicUrl('avatars', path) }).eq('id', session.user.id);
      if (error) throw error;
      await refreshProfile();
      setMsg('Profile picture updated.');
    } catch (e: any) {
      setError(e.message);
    } finally {
      setUploading(false);
    }
  };

  const saveDetails = async () => {
    const a = Number(age);
    if (name.trim().length < 2) return setError('Please enter your full name.');
    if (!Number.isInteger(a) || a < 1 || a > 120) return setError('Enter a valid age (1–120).');
    const { error } = await supabase.from('profiles').update({ full_name: name.trim(), age: a }).eq('id', session!.user.id);
    if (error) return setError(error.message);
    setError('');
    setEditing(false);
    setMsg('Profile updated.');
    refreshProfile();
  };

  const logout = async () => {
    await signOut();
    router.replace('/');
  };

  const status = profile?.bmi_status as BmiStatus | null;

  return (
    <Screen>
      <Animated.View entering={FadeInDown.duration(600)}>
        <Card style={{ padding: 0, overflow: 'hidden' }}>
          <LinearGradient colors={gradients.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ height: 110 }} />
          <View style={{ padding: 22, paddingTop: 0 }}>
            <Alert message={error} />
            <Alert message={msg} type="success" />

            <View style={[isDesktop && { flexDirection: 'row', gap: 30 }]}>
              {/* 1. Avatar + name/age */}
              <View style={{ alignItems: isDesktop ? 'flex-start' : 'center', marginTop: -AVATAR / 2 }}>
                <Animated.View style={avatarAnim.style}>
                  <Pressable onPress={() => pickFromLibrary([1, 1]).then(saveAvatar).catch((e) => setError(e.message))} {...avatarAnim.handlers} style={styles.avatar}>
                    {profile?.avatar_url ? (
                      <Image source={{ uri: profile.avatar_url }} style={StyleSheet.absoluteFill} />
                    ) : (
                      <Ionicons name="person" size={60} color={colors.primaryLight} />
                    )}
                    {uploading && (
                      <View style={[StyleSheet.absoluteFill, styles.avatarLoading]}>
                        <ActivityIndicator color="#fff" />
                      </View>
                    )}
                  </Pressable>
                </Animated.View>
                <View style={styles.avatarBtns}>
                  <Pressable onPress={() => pickFromLibrary([1, 1]).then(saveAvatar).catch((e) => setError(e.message))} style={styles.chip}>
                    <Ionicons name="image-outline" size={15} color={colors.primary} />
                    <T variant="small" color={colors.primary}>Upload</T>
                  </Pressable>
                  <Pressable onPress={() => setCamera(true)} style={styles.chip}>
                    <Ionicons name="camera-outline" size={15} color={colors.primary} />
                    <T variant="small" color={colors.primary}>Camera</T>
                  </Pressable>
                </View>
              </View>

              <View style={{ flex: 1, marginTop: isDesktop ? 18 : 10 }}>
                {editing ? (
                  <View>
                    <Input label="Full name" value={name} onChangeText={setName} icon="person-outline" />
                    <Input label="Age" value={age} onChangeText={setAge} keyboardType="number-pad" icon="calendar-outline" maxLength={3} />
                    <View style={{ flexDirection: 'row', gap: 10 }}>
                      <Button title="Save" icon="checkmark" onPress={saveDetails} />
                      <Button title="Cancel" variant="ghost" onPress={() => setEditing(false)} />
                    </View>
                  </View>
                ) : (
                  <View style={{ alignItems: isDesktop ? 'flex-start' : 'center' }}>
                    <T variant="h2">{profile?.full_name || 'Your name'}</T>
                    <T variant="small">{profile?.email ?? session?.user.email}</T>
                    <Pressable
                      onPress={() => {
                        setName(profile?.full_name ?? '');
                        setAge(profile?.age ? String(profile.age) : '');
                        setEditing(true);
                      }}
                      style={[styles.chip, { marginTop: 8 }]}
                    >
                      <Ionicons name="create-outline" size={15} color={colors.primary} />
                      <T variant="small" color={colors.primary}>Edit details</T>
                    </Pressable>
                  </View>
                )}
              </View>
            </View>

            {/* 2-5. Info tiles */}
            <View style={styles.tiles}>
              <InfoTile icon="person-outline" label="Name" value={profile?.full_name || '—'} />
              <InfoTile icon="calendar-outline" label="Age" value={profile?.age ? `${profile.age} years` : '—'} color={colors.teal} />
              <InfoTile icon="barbell-outline" label="Weight" value={profile?.weight_kg ? `${profile.weight_kg} kg` : '—'} color={colors.coral} />
              <InfoTile icon="resize-outline" label="Height" value={profile?.height_cm ? `${profile.height_cm} cm (${(profile.height_cm / 100).toFixed(2)} m)` : '—'} color={colors.cyan} />
              <InfoTile
                icon="fitness-outline"
                label={`BMI${profile?.bmi ? ` · ${profile.bmi}` : ''}`}
                color={status ? bmiColor[status] : colors.textMuted}
                value={
                  status ? (
                    <View style={{ marginTop: 4 }}><Badge label={status} color={bmiColor[status]} /></View>
                  ) : (
                    <Pressable onPress={() => router.push('/bmi')}>
                      <T variant="small" color={colors.primary} style={{ fontFamily: fonts.semibold }}>Calculate BMI →</T>
                    </Pressable>
                  )
                }
              />
            </View>
          </View>
        </Card>
      </Animated.View>

      {/* 6. History */}
      <Card delay={150} style={{ marginTop: 22 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <T variant="h3">History of detection</T>
          <Pressable onPress={loadHistory} style={styles.chip}>
            <Ionicons name="refresh" size={15} color={colors.primary} />
            <T variant="small" color={colors.primary}>Refresh</T>
          </Pressable>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ minWidth: '100%' }}>
          <View style={{ minWidth: 420, flex: 1 }}>
            <View style={[styles.tr, styles.th]}>
              <T style={[styles.cell, styles.thText, { flex: 1.4 }]}>Date</T>
              <T style={[styles.cell, styles.thText]}>Status</T>
              <T style={[styles.cell, styles.thText, { textAlign: 'right' }]}>Confidence %</T>
            </View>
            {loadingHistory ? (
              <ActivityIndicator color={colors.primary} style={{ margin: 24 }} />
            ) : history.length === 0 ? (
              <T style={{ textAlign: 'center', padding: 24 }}>No detections yet — run your first scan on the Detection page.</T>
            ) : (
              history.map((d, i) => (
                <Animated.View key={d.id} entering={FadeInRight.delay(Math.min(i, 10) * 50)} style={[styles.tr, i % 2 === 1 && { backgroundColor: '#F8F9FF' }]}>
                  <T style={[styles.cell, { flex: 1.4, color: colors.text }]}>
                    {new Date(d.created_at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}
                  </T>
                  <View style={styles.cell}><Badge label={d.status} color={statusColor(d.status)} /></View>
                  <T style={[styles.cell, { textAlign: 'right', fontFamily: fonts.semibold, color: colors.text }]}>
                    {Number(d.confidence).toFixed(2)}%
                  </T>
                </Animated.View>
              ))
            )}
          </View>
        </ScrollView>
      </Card>

      {/* Logout */}
      <View style={{ alignItems: 'center', marginTop: 26 }}>
        <Button title="Logout" variant="coral" icon="log-out-outline" onPress={logout} style={{ minWidth: 200 }} />
      </View>

      <CameraModal visible={camera} onClose={() => setCamera(false)} onCapture={saveAvatar} facing="front" title="Take profile photo" />
    </Screen>
  );
}

const styles = StyleSheet.create({
  avatar: {
    width: AVATAR,
    height: AVATAR,
    borderRadius: AVATAR / 2,
    borderWidth: 5,
    borderColor: '#fff',
    backgroundColor: '#EEF2FF',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarLoading: { backgroundColor: 'rgba(0,0,0,0.4)', alignItems: 'center', justifyContent: 'center' },
  avatarBtns: { flexDirection: 'row', gap: 8, marginTop: 10 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: '#EEF2FF', alignSelf: 'flex-start' },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 22 },
  tile: { flexGrow: 1, flexBasis: 200, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border },
  tileIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  tr: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: colors.border, paddingVertical: 10 },
  th: { backgroundColor: '#EEF2FF', borderRadius: 10, borderBottomWidth: 0 },
  thText: { fontFamily: fonts.semibold, color: colors.primary },
  cell: { flex: 1, paddingHorizontal: 10 },
});
