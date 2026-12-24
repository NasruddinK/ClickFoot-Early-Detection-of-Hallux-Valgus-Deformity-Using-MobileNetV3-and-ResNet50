import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import Animated, { FadeInDown, FadeInRight, FadeOutLeft } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Screen } from '@/components/Screen';
import { CameraModal } from '@/components/CameraModal';
import { ImageCropper } from '@/components/ImageCropper';
import { statusColor } from '@/components/ConfidenceBar';
import { Alert, Badge, Button, Card, Input, T, usePressScale } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useResponsive } from '@/hooks/useResponsive';
import { bmiColor, BmiStatus } from '@/lib/bmi';
import { PickedImage, pickFromLibrary, publicUrl, uploadImage } from '@/lib/image';
import { Detection, supabase, USERNAME_RE } from '@/lib/supabase';
import { confirmAsync } from '@/lib/confirm';
import { deleteScans } from '@/lib/history';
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
  const [username, setUsername] = useState('');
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

  // ---- History: select & delete ----
  const [selectMode, setSelectMode] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [deleting, setDeleting] = useState(false);
  const [histMsg, setHistMsg] = useState('');
  const [histErr, setHistErr] = useState('');
  const allSelected = history.length > 0 && selected.size === history.length;

  const toggleOne = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  const toggleAll = () => setSelected(allSelected ? new Set() : new Set(history.map((d) => d.id)));
  const exitSelect = () => {
    setSelectMode(false);
    setSelected(new Set());
  };

  const runDelete = async (rows: Detection[]) => {
    if (!session || !rows.length) return;
    setDeleting(true);
    setHistErr('');
    setHistMsg('');
    try {
      const n = await deleteScans(session.user.id, rows);
      const gone = new Set(rows.map((r) => r.id));
      setHistory((h) => h.filter((d) => !gone.has(d.id)));
      exitSelect();
      setHistMsg(`${n} scan${n === 1 ? '' : 's'} deleted.`);
    } catch (e: any) {
      setHistErr(e.message ?? 'Could not delete.');
    } finally {
      setDeleting(false);
    }
  };

  const deleteOne = async (d: Detection) => {
    const when = new Date(d.created_at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
    if (await confirmAsync('Delete this scan?', `${d.status} · ${when}\n\nThe photo, Grad-CAM image and result will be permanently removed.`)) {
      runDelete([d]);
    }
  };

  const deleteSelected = async () => {
    const rows = history.filter((d) => selected.has(d.id));
    if (!rows.length) return;
    const label = rows.length === history.length ? `all ${rows.length} scans` : `${rows.length} scan${rows.length === 1 ? '' : 's'}`;
    if (await confirmAsync(`Delete ${label}?`, 'Their photos, Grad-CAM images and results will be permanently removed. This cannot be undone.')) {
      runDelete(rows);
    }
  };

  const [cropUri, setCropUri] = useState<string | null>(null);

  const pickAvatar = async () => {
    try {
      const img = await pickFromLibrary();
      if (img) setCropUri(img.uri);
    } catch (e: any) {
      setError(e.message);
    }
  };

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
    const u = username.trim().toLowerCase();
    if (!USERNAME_RE.test(u)) return setError('Username: 3–20 characters, lowercase letters, numbers or _.');
    const { error } = await supabase
      .from('profiles')
      .update({ full_name: name.trim(), age: a, username: u })
      .eq('id', session!.user.id);
    if (error) {
      return setError(error.code === '23505' ? 'This username is already taken.' : error.message);
    }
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
                  <Pressable onPress={pickAvatar} {...avatarAnim.handlers} style={styles.avatar}>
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
                  <Pressable onPress={pickAvatar} style={styles.chip}>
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
                    <Input
                      label="Username (used to log in)"
                      value={username}
                      onChangeText={(v) => setUsername(v.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                      icon="at-outline"
                      autoCapitalize="none"
                      maxLength={20}
                    />
                    <Input label="Age" value={age} onChangeText={setAge} keyboardType="number-pad" icon="calendar-outline" maxLength={3} />
                    <View style={{ flexDirection: 'row', gap: 10 }}>
                      <Button title="Save" icon="checkmark" onPress={saveDetails} />
                      <Button title="Cancel" variant="ghost" onPress={() => setEditing(false)} />
                    </View>
                  </View>
                ) : (
                  <View style={{ alignItems: isDesktop ? 'flex-start' : 'center' }}>
                    <T variant="h2">{profile?.full_name || 'Your name'}</T>
                    {profile?.username ? (
                      <T variant="body" color={colors.primary} style={{ fontFamily: fonts.medium }}>@{profile.username}</T>
                    ) : (
                      <T variant="small" color={colors.amber}>No username yet — tap “Edit details” to set one</T>
                    )}
                    <T variant="small">{profile?.email ?? session?.user.email}</T>
                    <Pressable
                      onPress={() => {
                        setName(profile?.full_name ?? '');
                        setAge(profile?.age ? String(profile.age) : '');
                        setUsername(profile?.username ?? '');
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
        <View style={styles.histHead}>
          <View style={{ flexShrink: 1 }}>
            <T variant="h3">History of detection</T>
            <T variant="small">
              {selectMode ? `${selected.size} selected` : 'Tap a row to open its Grad-CAM report'}
            </T>
          </View>
          <View style={styles.histActions}>
            {selectMode ? (
              <>
                <Pressable onPress={toggleAll} style={styles.chip}>
                  <Ionicons name={allSelected ? 'checkbox' : 'square-outline'} size={15} color={colors.primary} />
                  <T variant="small" color={colors.primary}>{allSelected ? 'Clear all' : 'Select all'}</T>
                </Pressable>
                <Pressable
                  onPress={deleteSelected}
                  disabled={!selected.size || deleting}
                  style={[styles.chip, styles.dangerChip, (!selected.size || deleting) && { opacity: 0.45 }]}
                >
                  {deleting ? <ActivityIndicator size="small" color="#fff" /> : <Ionicons name="trash" size={15} color="#fff" />}
                  <T variant="small" color="#fff" style={{ fontFamily: fonts.semibold }}>Delete ({selected.size})</T>
                </Pressable>
                <Pressable onPress={exitSelect} style={styles.chip}>
                  <T variant="small" color={colors.primary}>Cancel</T>
                </Pressable>
              </>
            ) : (
              <>
                {history.length > 0 && (
                  <Pressable onPress={() => setSelectMode(true)} style={styles.chip}>
                    <Ionicons name="checkmark-done-outline" size={15} color={colors.primary} />
                    <T variant="small" color={colors.primary}>Select</T>
                  </Pressable>
                )}
                <Pressable onPress={loadHistory} style={styles.chip}>
                  <Ionicons name="refresh" size={15} color={colors.primary} />
                  <T variant="small" color={colors.primary}>Refresh</T>
                </Pressable>
              </>
            )}
          </View>
        </View>
        <Alert message={histErr} />
        <Alert message={histMsg} type="success" />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ minWidth: '100%' }}>
          <View style={{ minWidth: 440, flex: 1 }}>
            <View style={[styles.tr, styles.th]}>
              {selectMode && <View style={{ width: 34 }} />}
              <T style={[styles.cell, styles.thText, { flex: 1.4 }]}>Date</T>
              <T style={[styles.cell, styles.thText]}>Status</T>
              <T style={[styles.cell, styles.thText, { textAlign: 'right' }]}>Confidence %</T>
              <View style={{ width: selectMode ? 8 : 60 }} />
            </View>
            {loadingHistory ? (
              <ActivityIndicator color={colors.primary} style={{ margin: 24 }} />
            ) : history.length === 0 ? (
              <T style={{ textAlign: 'center', padding: 24 }}>No detections yet — run your first scan on the Detection page.</T>
            ) : (
              history.map((d, i) => {
                const isSel = selected.has(d.id);
                return (
                  <Animated.View key={d.id} entering={FadeInRight.delay(Math.min(i, 10) * 50)} exiting={FadeOutLeft.duration(250)}>
                    <Pressable
                      onPress={() =>
                        selectMode ? toggleOne(d.id) : router.push({ pathname: '/scan-detail', params: { id: d.id } })
                      }
                      onLongPress={() => {
                        if (!selectMode) setSelectMode(true);
                        toggleOne(d.id);
                      }}
                      style={({ pressed, hovered }: any) => [
                        styles.tr,
                        i % 2 === 1 && { backgroundColor: '#F8F9FF' },
                        (pressed || hovered) && { backgroundColor: '#EEF2FF' },
                        isSel && { backgroundColor: '#FEE2E2' },
                      ]}
                      accessibilityRole={selectMode ? 'checkbox' : 'button'}
                      accessibilityState={selectMode ? { checked: isSel } : undefined}
                      accessibilityLabel={`Scan from ${new Date(d.created_at).toLocaleString()}`}
                    >
                      {selectMode && (
                        <View style={{ width: 34, alignItems: 'center' }}>
                          <Ionicons name={isSel ? 'checkbox' : 'square-outline'} size={20} color={isSel ? colors.red : colors.textMuted} />
                        </View>
                      )}
                      <T style={[styles.cell, { flex: 1.4, color: colors.text }]}>
                        {new Date(d.created_at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}
                      </T>
                      <View style={styles.cell}><Badge label={d.status} color={statusColor(d.status)} /></View>
                      <T style={[styles.cell, { textAlign: 'right', fontFamily: fonts.semibold, color: colors.text }]}>
                        {Number(d.confidence).toFixed(2)}%
                      </T>
                      {!selectMode ? (
                        <View style={{ flexDirection: 'row', alignItems: 'center', width: 60, justifyContent: 'flex-end', gap: 4 }}>
                          <Pressable
                            onPress={() => deleteOne(d)}
                            hitSlop={8}
                            style={styles.rowTrash}
                            accessibilityLabel="Delete this scan"
                          >
                            <Ionicons name="trash-outline" size={16} color={colors.red} />
                          </Pressable>
                          <Ionicons name="chevron-forward" size={16} color={colors.textMuted} style={{ marginRight: 4 }} />
                        </View>
                      ) : (
                        <View style={{ width: 8 }} />
                      )}
                    </Pressable>
                  </Animated.View>
                );
              })
            )}
          </View>
        </ScrollView>
        {!selectMode && history.length > 0 && (
          <T variant="small" style={{ marginTop: 8, fontStyle: 'italic' }}>Tip: long-press a row to start selecting.</T>
        )}
      </Card>

      {/* Logout */}
      <View style={{ alignItems: 'center', marginTop: 26 }}>
        <Button title="Logout" variant="coral" icon="log-out-outline" onPress={logout} style={{ minWidth: 200 }} />
      </View>

      <CameraModal visible={camera} onClose={() => setCamera(false)} onCapture={(img) => setCropUri(img.uri)} facing="front" title="Take profile photo" />
      <ImageCropper
        uri={cropUri}
        shape="circle"
        title="Adjust profile photo"
        outputSize={512}
        onCancel={() => setCropUri(null)}
        onDone={(img) => {
          setCropUri(null);
          saveAvatar(img);
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  histHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, gap: 10, flexWrap: 'wrap' },
  histActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' },
  dangerChip: { backgroundColor: colors.red },
  rowTrash: { padding: 6, borderRadius: 999, backgroundColor: '#FEF2F2' },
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
