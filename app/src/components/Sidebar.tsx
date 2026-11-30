import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming, Easing } from 'react-native-reanimated';
import { usePathname, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, gradients } from '@/theme';
import { Logo, NavLink } from './Header';

const WIDTH = 280;

export function Sidebar({
  open,
  onClose,
  links,
  onLogout,
}: {
  open: boolean;
  onClose: () => void;
  links: NavLink[];
  onLogout?: () => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withTiming(open ? 1 : 0, { duration: 320, easing: Easing.out(Easing.cubic) });
  }, [open]);

  const panel = useAnimatedStyle(() => ({ transform: [{ translateX: (progress.value - 1) * WIDTH }] }));
  const overlay = useAnimatedStyle(() => ({ opacity: progress.value * 0.5 }));

  const go = (href: string) => {
    onClose();
    router.push(href as any);
  };

  return (
    <View style={[StyleSheet.absoluteFill, { zIndex: 100, elevation: 100 }]} pointerEvents={open ? 'auto' : 'none'}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.overlay, overlay]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
      </Animated.View>
      <Animated.View style={[styles.panel, { paddingTop: insets.top + 18 }, panel]}>
        <View style={styles.top}>
          <Logo />
          <Pressable onPress={onClose} accessibilityLabel="Close menu">
            <Ionicons name="close" size={26} color={colors.textMuted} />
          </Pressable>
        </View>
        {links.map((l) => {
          const active = pathname === l.href;
          return (
            <Pressable key={l.href} onPress={() => go(l.href)}>
              {active ? (
                <LinearGradient colors={gradients.primary} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.item}>
                  <Ionicons name={l.icon} size={20} color="#fff" />
                  <Text style={[styles.itemText, { color: '#fff' }]}>{l.label}</Text>
                </LinearGradient>
              ) : (
                <View style={styles.item}>
                  <Ionicons name={l.icon} size={20} color={colors.textMuted} />
                  <Text style={styles.itemText}>{l.label}</Text>
                </View>
              )}
            </Pressable>
          );
        })}
        {onLogout && (
          <Pressable onPress={() => { onClose(); onLogout(); }} style={[styles.item, { marginTop: 'auto', marginBottom: insets.bottom + 20 }]}>
            <Ionicons name="log-out-outline" size={20} color={colors.red} />
            <Text style={[styles.itemText, { color: colors.red }]}>Logout</Text>
          </Pressable>
        )}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { backgroundColor: '#0F172A' },
  panel: { position: 'absolute', top: 0, bottom: 0, left: 0, width: WIDTH, backgroundColor: '#fff', paddingHorizontal: 16 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 28 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13, paddingHorizontal: 14, borderRadius: 14, marginBottom: 6 },
  itemText: { fontFamily: fonts.medium, fontSize: 15, color: colors.text },
});
