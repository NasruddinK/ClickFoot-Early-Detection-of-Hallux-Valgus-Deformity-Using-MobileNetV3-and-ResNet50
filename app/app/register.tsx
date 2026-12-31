import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { Screen } from '@/components/Screen';
import { AuthCard } from '@/components/AuthCard';
import { Alert, Button, Input, T } from '@/components/ui';
import { isUsernameAvailable, supabase, USERNAME_RE } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { IMAGES } from '@/constants/images';
import { colors, fonts } from '@/theme';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
type Errors = Partial<Record<'name' | 'age' | 'username' | 'email' | 'password' | 'confirm', string>>;

export default function Register() {
  const router = useRouter();
  const { session, refreshProfile } = useAuth();
  const [form, setForm] = useState({ name: '', age: '', username: '', email: '', password: '', confirm: '' });
  const [errors, setErrors] = useState<Errors>({});
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);

  if (session && !loading) return <Redirect href="/detect" />;

  const set = (k: keyof typeof form) => (v: string) => setForm((f) => ({ ...f, [k]: v }));

  const validate = (): Errors => {
    const e: Errors = {};
    if (form.name.trim().length < 2) e.name = 'Please enter your full name.';
    const age = Number(form.age);
    if (!Number.isInteger(age) || age < 1 || age > 120) e.age = 'Enter a valid age (1–120).';
    if (!USERNAME_RE.test(form.username.trim().toLowerCase()))
      e.username = '3–20 characters: lowercase letters, numbers or _.';
    if (!EMAIL_RE.test(form.email.trim())) e.email = 'Enter a valid email address.';
    if (form.password.length < 6) e.password = 'At least 6 characters.';
    if (form.confirm !== form.password) e.confirm = 'Passwords do not match.';
    return e;
  };

  const submit = async () => {
    const e = validate();
    setErrors(e);
    setError('');
    setInfo('');
    if (Object.keys(e).length) return;

    setLoading(true);
    const fullName = form.name.trim();
    const age = Number(form.age);
    const username = form.username.trim().toLowerCase();

    try {
      if (!(await isUsernameAvailable(username))) {
        setLoading(false);
        return setErrors({ username: 'This username is already taken.' });
      }
    } catch (err: any) {
      setLoading(false);
      return setError(err.message);
    }

    const { data, error } = await supabase.auth.signUp({
      email: form.email.trim(),
      password: form.password,
      // Read by the `handle_new_user` DB trigger to create the profiles row.
      options: { data: { full_name: fullName, age, username } },
    });

    if (error) {
      setLoading(false);
      return setError(error.message);
    }

    if (data.session && data.user) {
      // Make sure the profile exists/updated (trigger already inserts it; upsert is a safe fallback).
      await supabase.from('profiles').upsert({ id: data.user.id, full_name: fullName, age, username, email: data.user.email });
      await refreshProfile();
      setLoading(false);
      router.replace('/detect');
    } else {
      setLoading(false);
      setInfo('Account created! Check your email to confirm your address, then log in with your username.');
    }
  };

  return (
    <Screen variant="public">
      <AuthCard title="Create account" subtitle="Register to start detecting Hallux Valgus and tracking your results." icon="person-add-outline" image={IMAGES.bunionXray}>
        <Alert message={error} />
        <Alert message={info} type="success" />
        <Input label="Full name" icon="person-outline" placeholder="e.g. Aisha Rahman" value={form.name} onChangeText={set('name')} error={errors.name} />
        <Input label="Age" icon="calendar-outline" placeholder="e.g. 24" keyboardType="number-pad" value={form.age} onChangeText={set('age')} error={errors.age} maxLength={3} />
        <Input
          label="Username"
          icon="at-outline"
          placeholder="e.g. nas_kamal"
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={20}
          value={form.username}
          onChangeText={(v) => set('username')(v.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
          error={errors.username}
        />
        <Input label="Email" icon="mail-outline" placeholder="you@example.com" autoCapitalize="none" keyboardType="email-address" value={form.email} onChangeText={set('email')} error={errors.email} />
        <Input label="Password" icon="lock-closed-outline" placeholder="Min. 6 characters" secureTextEntry value={form.password} onChangeText={set('password')} error={errors.password} />
        <Input label="Confirm password" icon="lock-closed-outline" placeholder="Re-enter password" secureTextEntry value={form.confirm} onChangeText={set('confirm')} error={errors.confirm} onSubmitEditing={submit} />
        <Button title="Create account" icon="checkmark" onPress={submit} loading={loading} />
        <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: 18 }}>
          <T variant="small">Already have an account? </T>
          <Pressable onPress={() => router.push('/login')}>
            <T variant="small" color={colors.primary} style={{ fontFamily: fonts.semibold }}>Login</T>
          </Pressable>
        </View>
      </AuthCard>
    </Screen>
  );
}
