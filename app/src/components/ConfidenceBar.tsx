import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { T } from './ui';
import { fonts } from '@/theme';

export function ConfidenceBar({ label, value, color, height = 12 }: { label: string; value: number; color: string; height?: number }) {
  const w = useSharedValue(0);
  useEffect(() => {
    w.value = 0;
    w.value = withTiming(Math.max(0, Math.min(100, value)), { duration: 1100, easing: Easing.out(Easing.cubic) });
  }, [value]);
  const style = useAnimatedStyle(() => ({ width: `${w.value}%` }));
  return (
    <View style={{ marginBottom: 12 }}>
      <View style={styles.row}>
        <T variant="small" style={{ fontFamily: fonts.medium }}>{label}</T>
        <T variant="small" color={color} style={{ fontFamily: fonts.semibold }}>{value.toFixed(2)}%</T>
      </View>
      <View style={[styles.track, { height, borderRadius: height }]}>
        <Animated.View style={[{ height, borderRadius: height, backgroundColor: color }, style]} />
      </View>
    </View>
  );
}

export function statusColor(status: string) {
  const s = status.toLowerCase();
  if (s.includes('normal')) return '#10B981';
  if (s.includes('severe')) return '#EF4444';
  return '#F59E0B'; // early / mild / moderate
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 5 },
  track: { backgroundColor: '#E8ECF8', overflow: 'hidden' },
});
