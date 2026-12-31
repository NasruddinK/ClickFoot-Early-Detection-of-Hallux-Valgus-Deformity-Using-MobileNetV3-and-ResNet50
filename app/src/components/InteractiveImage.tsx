import React, { useState } from 'react';
import { Image, Pressable, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import Animated, { FadeIn, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { gradients, radius } from '@/theme';

/** Image that fades in on load and zooms on hover (web) / press (mobile). Falls back to a gradient. */
export function InteractiveImage({
  uri,
  height = 260,
  style,
  icon = 'footsteps',
}: {
  uri: string | number; // web link, or require('...') for a photo in assets
  height?: number;
  style?: StyleProp<ViewStyle>;
  icon?: keyof typeof Ionicons.glyphMap;
}) {
  const [failed, setFailed] = useState(false);
  const scale = useSharedValue(1);
  const opacity = useSharedValue(0);
  const imgStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }], opacity: opacity.value }));

  const zoomIn = () => (scale.value = withSpring(1.08));
  const zoomOut = () => (scale.value = withSpring(1));

  return (
    <Animated.View entering={FadeIn.duration(700)} style={[styles.wrap, { height }, style]}>
      <Pressable onPressIn={zoomIn} onPressOut={zoomOut} onHoverIn={zoomIn} onHoverOut={zoomOut} style={StyleSheet.absoluteFill}>
        <LinearGradient colors={gradients.cyan} style={StyleSheet.absoluteFill} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
          <View style={styles.center}>
            <Ionicons name={icon} size={56} color="rgba(255,255,255,0.85)" />
          </View>
        </LinearGradient>
        {!failed && (
          <Animated.View style={[StyleSheet.absoluteFill, imgStyle]}>
            <Image
              source={typeof uri === 'string' ? { uri } : uri}
              style={styles.photo}
              resizeMode="cover"
              onLoad={() => (opacity.value = withTiming(1, { duration: 600 }))}
              onError={() => setFailed(true)}
            />
          </Animated.View>
        )}
        <LinearGradient
          colors={['transparent', 'rgba(30,27,75,0.35)']}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: '100%', borderRadius: radius.lg, overflow: 'hidden' },
  // Explicit size: photos from assets/ otherwise keep their own pixel width and leave a gap.
  photo: { width: '100%', height: '100%' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
