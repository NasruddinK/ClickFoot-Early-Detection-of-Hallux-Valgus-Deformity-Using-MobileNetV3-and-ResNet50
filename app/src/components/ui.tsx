import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import Animated, {
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { colors, fonts, gradients, radius, shadow } from '@/theme';

/* ---------- Typography ---------- */
export function T({
  children,
  variant = 'body',
  style,
  color,
  numberOfLines,
}: {
  children: React.ReactNode;
  variant?: 'h1' | 'h2' | 'h3' | 'body' | 'small' | 'label';
  style?: StyleProp<TextStyle>;
  color?: string;
  numberOfLines?: number;
}) {
  return <Text numberOfLines={numberOfLines} style={[typo[variant], color ? { color } : null, style]}>{children}</Text>;
}

const typo = StyleSheet.create({
  h1: { fontFamily: fonts.bold, fontSize: 38, lineHeight: 48, color: colors.text },
  h2: { fontFamily: fonts.bold, fontSize: 28, lineHeight: 38, color: colors.text },
  h3: { fontFamily: fonts.semibold, fontSize: 18, lineHeight: 26, color: colors.text },
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 24, color: colors.textMuted },
  small: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 19, color: colors.textMuted },
  label: { fontFamily: fonts.medium, fontSize: 13, color: colors.text, marginBottom: 6 },
});

/* ---------- Animated press scale (also hover on web) ---------- */
export function usePressScale(to = 0.96, hoverTo = 1.03) {
  const scale = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return {
    style,
    handlers: {
      onPressIn: () => (scale.value = withSpring(to)),
      onPressOut: () => (scale.value = withSpring(1)),
      onHoverIn: () => (scale.value = withSpring(hoverTo)),
      onHoverOut: () => (scale.value = withSpring(1)),
    },
  };
}

/* ---------- Button ---------- */
type BtnProps = {
  title: string;
  onPress?: () => void;
  variant?: 'primary' | 'coral' | 'outline' | 'ghost' | 'light';
  icon?: keyof typeof Ionicons.glyphMap;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function Button({ title, onPress, variant = 'primary', icon, loading, disabled, style }: BtnProps) {
  const { style: anim, handlers } = usePressScale();
  const isGradient = variant === 'primary' || variant === 'coral';
  const textColor =
    variant === 'outline' ? colors.primary : variant === 'ghost' ? colors.primary : variant === 'light' ? colors.primary : colors.white;
  const content = (
    <View style={styles.btnInner}>
      {loading ? (
        <ActivityIndicator color={textColor} />
      ) : (
        <>
          {icon && <Ionicons name={icon} size={18} color={textColor} style={{ marginRight: 8 }} />}
          <Text style={[styles.btnText, { color: textColor }]}>{title}</Text>
        </>
      )}
    </View>
  );
  return (
    <Animated.View style={[anim, style, (disabled || loading) && { opacity: 0.6 }]}>
      <Pressable onPress={onPress} disabled={disabled || loading} {...handlers} accessibilityRole="button">
        {isGradient ? (
          <LinearGradient
            colors={variant === 'coral' ? gradients.coral : gradients.primary}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.btn}
          >
            {content}
          </LinearGradient>
        ) : (
          <View
            style={[
              styles.btn,
              variant === 'outline' && { borderWidth: 1.5, borderColor: colors.primary },
              variant === 'light' && { backgroundColor: colors.white },
            ]}
          >
            {content}
          </View>
        )}
      </Pressable>
    </Animated.View>
  );
}

/* ---------- Input ---------- */
export function Input({
  label,
  error,
  icon,
  ...props
}: TextInputProps & { label: string; error?: string; icon?: keyof typeof Ionicons.glyphMap }) {
  const [focused, setFocused] = React.useState(false);
  return (
    <View style={{ marginBottom: 16 }}>
      <T variant="label">{label}</T>
      <View
        style={[
          styles.inputWrap,
          focused && { borderColor: colors.primaryLight },
          !!error && { borderColor: colors.red },
        ]}
      >
        {icon && <Ionicons name={icon} size={18} color={colors.textMuted} style={{ marginRight: 8 }} />}
        <TextInput
          placeholderTextColor="#98A2B3"
          style={styles.input}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          {...props}
        />
      </View>
      {!!error && <T variant="small" color={colors.red} style={{ marginTop: 4 }}>{error}</T>}
    </View>
  );
}

/* ---------- Card with entrance animation ---------- */
export function Card({
  children,
  style,
  delay = 0,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  delay?: number;
}) {
  return (
    <Animated.View entering={FadeInDown.delay(delay).duration(600).springify()} style={[styles.card, style]}>
      {children}
    </Animated.View>
  );
}

/* ---------- Badge ---------- */
export function Badge({ label, color }: { label: string; color: string }) {
  return (
    <View style={[styles.badge, { backgroundColor: color + '22', borderColor: color }]}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text style={[styles.badgeText, { color }]}>{label}</Text>
    </View>
  );
}

/* ---------- Alert banner ---------- */
export function Alert({ message, type = 'error' }: { message: string; type?: 'error' | 'success' | 'info' }) {
  if (!message) return null;
  const c = type === 'error' ? colors.red : type === 'success' ? colors.green : colors.primaryLight;
  const icon = type === 'error' ? 'alert-circle' : type === 'success' ? 'checkmark-circle' : 'information-circle';
  return (
    <Animated.View entering={FadeInDown.duration(300)} style={[styles.alert, { backgroundColor: c + '15', borderColor: c }]}>
      <Ionicons name={icon} size={18} color={c} />
      <Text style={[styles.alertText, { color: c }]}>{message}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  btn: { paddingVertical: 13, paddingHorizontal: 24, borderRadius: radius.pill, alignItems: 'center' },
  btnInner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', minHeight: 22 },
  btnText: { fontFamily: fonts.semibold, fontSize: 15 },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingHorizontal: 14,
  },
  input: { flex: 1, paddingVertical: 12, fontFamily: fonts.regular, fontSize: 15, color: colors.text, outlineStyle: 'none' } as any,
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: 22, ...shadow },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  dot: { width: 8, height: 8, borderRadius: 4, marginRight: 6 },
  badgeText: { fontFamily: fonts.semibold, fontSize: 13 },
  alert: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    marginBottom: 16,
  },
  alertText: { fontFamily: fonts.medium, fontSize: 13, flex: 1 },
});
