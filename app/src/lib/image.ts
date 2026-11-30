import * as ImagePicker from 'expo-image-picker';
import { decode } from 'base64-arraybuffer';
import { supabase } from './supabase';

export type PickedImage = { uri: string; base64: string; mimeType: string };

/** Normalises a picker/camera result into { uri, base64 } (base64 without data: prefix). */
export function normalise(uri: string, base64?: string | null, mimeType?: string | null): PickedImage {
  let b64 = base64 ?? '';
  let mime = mimeType ?? 'image/jpeg';
  if (!b64 && uri.startsWith('data:')) {
    const [head, data] = uri.split(',');
    b64 = data;
    mime = head.substring(5, head.indexOf(';')) || mime;
  }
  return { uri, base64: b64, mimeType: mime };
}

export async function pickFromLibrary(aspect: [number, number] = [1, 1]): Promise<PickedImage | null> {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) throw new Error('Photo library permission denied.');
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect,
    quality: 0.8,
    base64: true,
  });
  if (result.canceled || !result.assets?.length) return null;
  const a = result.assets[0];
  return normalise(a.uri, a.base64, a.mimeType);
}

/** Uploads base64 image to Supabase Storage at "<userId>/<name>" and returns the object path. */
export async function uploadImage(bucket: 'avatars' | 'scans', userId: string, img: PickedImage) {
  const ext = img.mimeType.split('/')[1]?.replace('jpeg', 'jpg') ?? 'jpg';
  const path = `${userId}/${Date.now()}.${ext}`;
  const { error } = await supabase.storage
    .from(bucket)
    .upload(path, decode(img.base64), { contentType: img.mimeType, upsert: true });
  if (error) throw error;
  return path;
}

export function publicUrl(bucket: 'avatars', path: string) {
  return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}
