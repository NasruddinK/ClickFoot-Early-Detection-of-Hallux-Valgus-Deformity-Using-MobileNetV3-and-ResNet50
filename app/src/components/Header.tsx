import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { usePathname, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { colors, fonts, gradients, MAX_WIDTH, shadow } from '@/theme';
import { useResponsive } from '@/hooks/useResponsive';

export type NavLink = { label: string; href: string; icon: keyof typeof Ionicons.glyphMap };

export const PUBLIC_LINKS: NavLink[] = [
  { label: 'Home', href: '/', icon: 'home-outline' },
  { label: 'Login', href: '/login', icon: 'log-in-outline' },
  { label: 'Register', href: '/register', icon: 'person-add-outline' },
];

export const APP_LINKS: NavLink[] = [
  { label: 'Detection', href: '/detect', icon: 'scan-outline' },
  { label: 'Profile', href: '/profile', icon: 'person-circle-outline' },
  { label: 'BMI Calculator', href: '/bmi', icon: 'calculator-outline' },
];

export function Logo({ light }: { light?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <LinearGradient colors={gradients.primary} style={styles.logoIcon}>
        <Ionicons name="footsteps" size={18} color="#fff" />
      </LinearGradient>
      <Text style={[styles.logoText, light && { color: '#fff' }]}>
        HV<Text style={{ color: colors.teal }}>Detect</Text>
      </Text>
    </View>
  );
}

export function Header({ links, onMenu }: { links: NavLink[]; onMenu: () => void }) {
  const { isDesktop } = useResponsive();
  const router = useRouter();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.bar, { paddingTop: insets.top + 10 }]}>
      <View style={styles.inner}>
        <Pressable onPress={() => router.push(links[0].href as any)}>
          <Logo />
        </Pressable>
        {isDesktop ? (
          <Animated.View entering={FadeInDown.duration(500)} style={styles.links}>
            {links.map((l) => {
              const active = pathname === l.href;
              return (
                <Pressable key={l.href} onPress={() => router.push(l.href as any)} style={({ hovered }: any) => [styles.link, (active || hovered) && styles.linkActive]}>
                  <Ionicons name={l.icon} size={17} color={active ? colors.primary : colors.textMuted} />
                  <Text style={[styles.linkText, active && { color: colors.primary }]}>{l.label}</Text>
                </Pressable>
              );
            })}
          </Animated.View>
        ) : (
          <Pressable onPress={onMenu} style={styles.burger} accessibilityLabel="Open menu">
            <Ionicons name="menu" size={26} color={colors.primary} />
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { backgroundColor: 'rgba(255,255,255,0.97)', paddingBottom: 10, paddingHorizontal: 18, zIndex: 10, ...shadow },
  inner: { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  logoIcon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginRight: 8 },
  logoText: { fontFamily: fonts.bold, fontSize: 20, color: colors.primaryDark },
  links: { flexDirection: 'row', gap: 6 },
  link: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999 },
  linkActive: { backgroundColor: '#EEF2FF' },
  linkText: { fontFamily: fonts.medium, fontSize: 14, color: colors.textMuted },
  burger: { padding: 6, borderRadius: 10, backgroundColor: '#EEF2FF' },
});
