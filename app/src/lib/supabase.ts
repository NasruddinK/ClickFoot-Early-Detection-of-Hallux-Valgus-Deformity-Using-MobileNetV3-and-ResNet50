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
  age: number | null;
  email: string | null;
  avatar_url: string | null;
  weight_kg: number | null;
  height_cm: number | null;
  bmi: number | null;
  bmi_status: string | null;
};

export type Detection = {
  id: string;
  user_id: string;
  image_url: string | null;
  status: string;
  confidence: number;
  created_at: string;
};
