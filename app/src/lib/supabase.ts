import 'react-native-url-polyfill/auto';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

if (!url || !anonKey) {
  console.warn('Supabase env vars missing. Copy .env.example to .env and fill them in.');
}

export const supabase = createClient(url, anonKey, {
  auth: {
    // Web uses localStorage by default; native needs AsyncStorage.
    storage: Platform.OS === 'web' ? undefined : AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: Platform.OS === 'web',
  },
});

export type Profile = {
  id: string;
  full_name: string;
  username: string | null;
  age: number | null;
  email: string | null;
  avatar_url: string | null;
  weight_kg: number | null;
  height_cm: number | null;
  bmi: number | null;
  bmi_status: string | null;
};

export const USERNAME_RE = /^[a-z0-9_]{3,20}$/;

/** Resolves a username (or an email, for older accounts) to the email Supabase Auth needs. */
export async function resolveLoginEmail(identifier: string): Promise<string | null> {
  const id = identifier.trim();
  if (id.includes('@')) return id;
  const { data, error } = await supabase.rpc('email_for_username', { p_username: id.toLowerCase() });
  if (error) throw error;
  return (data as string | null) ?? null;
}

export async function isUsernameAvailable(username: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('username_available', { p_username: username.toLowerCase() });
  if (error) throw error;
  return data === true;
}

export type Quality = {
  brightness: number;
  contrast: number;
  sharpness: number;
  score: number;
  ok: boolean;
  warnings: string[];
};

export type Detection = {
  id: string;
  user_id: string;
  image_url: string | null; // path in private "scans" bucket
  gradcam_url?: string | null; // path in private "scans" bucket
  probabilities?: Record<string, number> | null;
  quality?: Quality | null;
  status: string;
  confidence: number;
  created_at: string;
};

export type BmiLog = {
  id: string;
  weight_kg: number;
  height_cm: number;
  bmi: number;
  bmi_status: string;
  created_at: string;
};

export type SymptomLog = {
  id: string;
  pain: number;
  redness: boolean;
  swelling: boolean;
  shoe_discomfort: boolean;
  notes: string | null;
  created_at: string;
};
