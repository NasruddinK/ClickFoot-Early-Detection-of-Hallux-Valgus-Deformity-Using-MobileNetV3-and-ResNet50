import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { colors, fonts, MAX_WIDTH } from '@/theme';
import { useResponsive } from '@/hooks/useResponsive';
import { Logo, NavLink } from './Header';

export function Footer({ links }: { links: NavLink[] }) {
  const router = useRouter();
  const { isDesktop } = useResponsive();
  return (
    <LinearGradient colors={['#1E1B4B', '#111036']} style={styles.wrap}>
      <View style={[styles.inner, isDesktop && { flexDirection: 'row', justifyContent: 'space-between' }]}>
        <View style={{ maxWidth: 380, marginBottom: 20 }}>
          <Logo light />
          <Text style={styles.text}>
            AI-assisted Hallux Valgus screening using a deep-learning (ResNet-50) model. For research and
            educational use — not a substitute for professional medical diagnosis.
          </Text>
        </View>
        <View>
          <Text style={styles.heading}>Navigate</Text>
          {links.map((l) => (
            <Pressable key={l.href} onPress={() => router.push(l.href as any)} style={styles.link}>
              <Ionicons name={l.icon} size={15} color={colors.cyan} />
              <Text style={styles.linkText}>{l.label}</Text>
            </Pressable>
          ))}
        </View>
      </View>
      <Text style={styles.copy}>© {new Date().getFullYear()} ClickFoot · Early Detection of Hallux Valgus Deformity using Deep Learning</Text>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingVertical: 36, paddingHorizontal: 22, marginTop: 40 },
  inner: { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' },
  text: { fontFamily: fonts.regular, color: '#C7D2FE', fontSize: 13, lineHeight: 20, marginTop: 12 },
  heading: { fontFamily: fonts.semibold, color: '#fff', fontSize: 15, marginBottom: 10 },
  link: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 5 },
  linkText: { fontFamily: fonts.regular, color: '#E0E7FF', fontSize: 14 },
  copy: { fontFamily: fonts.regular, color: '#818CF8', fontSize: 12, textAlign: 'center', marginTop: 24 },
});
