import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { Screen } from '@/components/Screen';
import { AuthCard } from '@/components/AuthCard';
import { Alert, Button, Input, T } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { IMAGES } from '@/constants/images';
import { colors, fonts } from '@/theme';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Login() {
  const router = useRouter();
  const { session } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPw, setShowPw] = useState(false);

  if (session) return <Redirect href="/detect" />;

  const submit = async () => {
    const e: typeof errors = {};
    if (!EMAIL_RE.test(email.trim())) e.email = 'Enter a valid email address.';
    if (password.length < 6) e.password = 'Password must be at least 6 characters.';
    setErrors(e);
    setError('');
    if (Object.keys(e).length) return;

    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setLoading(false);
    if (error) return setError(error.message);
    router.replace('/detect');
  };

  return (
    <Screen variant="public">
      <AuthCard title="Welcome back" subtitle="Log in to continue to your HV detection dashboard." icon="log-in-outline" image={IMAGES.bunionPhoto}>
        <Alert message={error} />
        <Input label="Email" icon="mail-outline" placeholder="you@example.com" autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} error={errors.email} />
        <Input
          label="Password"
          icon="lock-closed-outline"
          placeholder="••••••••"
          secureTextEntry={!showPw}
          value={password}
          onChangeText={setPassword}
          error={errors.password}
          onSubmitEditing={submit}
        />
        <Pressable onPress={() => setShowPw((s) => !s)} style={{ alignSelf: 'flex-end', marginTop: -8, marginBottom: 16 }}>
          <T variant="small" color={colors.primary}>{showPw ? 'Hide' : 'Show'} password</T>
        </Pressable>
        <Button title="Login" icon="arrow-forward" onPress={submit} loading={loading} />
        <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: 18 }}>
          <T variant="small">Don't have an account? </T>
          <Pressable onPress={() => router.push('/register')}>
            <T variant="small" color={colors.primary} style={{ fontFamily: fonts.semibold }}>Register</T>
          </Pressable>
        </View>
      </AuthCard>
    </Screen>
  );
}
