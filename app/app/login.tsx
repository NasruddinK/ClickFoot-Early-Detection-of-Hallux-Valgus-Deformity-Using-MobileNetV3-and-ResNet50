import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { Screen } from '@/components/Screen';
import { AuthCard } from '@/components/AuthCard';
import { Alert, Button, Input, T } from '@/components/ui';
import { resolveLoginEmail, supabase, USERNAME_RE } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { IMAGES } from '@/constants/images';
import { colors, fonts } from '@/theme';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Login() {
  const router = useRouter();
  const { session } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ username?: string; password?: string }>({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPw, setShowPw] = useState(false);

  if (session) return <Redirect href="/detect" />;

  const submit = async () => {
    const e: typeof errors = {};
    const id = username.trim();
    const isEmail = id.includes('@');
    if (!id) e.username = 'Enter your username.';
    else if (isEmail ? !EMAIL_RE.test(id) : !USERNAME_RE.test(id.toLowerCase()))
      e.username = 'Usernames are 3–20 characters: letters, numbers or _.';
    if (password.length < 6) e.password = 'Password must be at least 6 characters.';
    setErrors(e);
    setError('');
    if (Object.keys(e).length) return;

    setLoading(true);
    try {
      const email = await resolveLoginEmail(id);
      // Same message for unknown username and wrong password (don't reveal which usernames exist).
      if (!email) throw new Error('Invalid username or password.');
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw new Error(error.message === 'Invalid login credentials' ? 'Invalid username or password.' : error.message);
      router.replace('/detect');
    } catch (err: any) {
      setError(err.message ?? 'Login failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen variant="public">
      <AuthCard title="Welcome back" subtitle="Log in with your username to continue to ClickFoot." icon="log-in-outline" image={IMAGES.bunionPhoto}>
        <Alert message={error} />
        <Input
          label="Username"
          icon="at-outline"
          placeholder="e.g. nas_kamal"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="username"
          value={username}
          onChangeText={setUsername}
          error={errors.username}
        />
        <Input
          label="Password"
          icon="lock-closed-outline"
          placeholder="••••••••"
          secureTextEntry={!showPw}
          value={password}
          onChangeText={setPassword}
          error={errors.password}
          autoComplete="current-password"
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
