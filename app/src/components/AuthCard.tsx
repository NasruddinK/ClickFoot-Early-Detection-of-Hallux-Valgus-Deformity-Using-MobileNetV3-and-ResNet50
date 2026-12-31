import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { InteractiveImage } from './InteractiveImage';
import { Card, T } from './ui';
import { gradients } from '@/theme';
import { useResponsive } from '@/hooks/useResponsive';

/** Split layout: form card + illustration (desktop) / stacked (mobile). */
export function AuthCard({
  title,
  subtitle,
  icon,
  image,
  children,
}: {
  title: string;
  subtitle: string;
  icon: keyof typeof Ionicons.glyphMap;
  image: string | number;
  children: React.ReactNode;
}) {
  const { isDesktop } = useResponsive();
  return (
    <View style={[styles.row, isDesktop && { flexDirection: 'row', alignItems: 'stretch' }]}>
      {isDesktop && (
        <View style={{ flex: 1 }}>
          <InteractiveImage uri={image} height={560} icon={icon} />
        </View>
      )}
      <Card style={{ flex: 1, maxWidth: isDesktop ? undefined : 520, width: '100%', alignSelf: 'center' }}>
        <LinearGradient colors={gradients.primary} style={styles.icon}>
          <Ionicons name={icon} size={24} color="#fff" />
        </LinearGradient>
        <T variant="h2">{title}</T>
        <T style={{ marginBottom: 22 }}>{subtitle}</T>
        {children}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { gap: 28, marginBottom: 20 },
  icon: { width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
});
