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

/** Opens the gallery / file chooser. Cropping is done afterwards by <ImageCropper> (works on web too). */
export async function pickFromLibrary(): Promise<PickedImage | null> {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) throw new Error('Photo library permission denied.');
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: false,
    quality: 1,
  });
  if (result.canceled || !result.assets?.length) return null;
  const a = result.assets[0];
  return normalise(a.uri, a.base64, a.mimeType);
}

/** Uploads base64 image to Supabase Storage at "<userId>/<name>" and returns the object path. */
export async function uploadImage(bucket: 'avatars' | 'scans', userId: string, img: PickedImage, suffix = '') {
  const ext = img.mimeType.split('/')[1]?.replace('jpeg', 'jpg') ?? 'jpg';
  const path = `${userId}/${Date.now()}${suffix}.${ext}`;
  const { error } = await supabase.storage
    .from(bucket)
    .upload(path, decode(img.base64), { contentType: img.mimeType, upsert: true });
  if (error) throw error;
  return path;
}

/** Temporary links for private scan images (default 1 hour). Missing paths map to null. */
export async function signedUrls(paths: (string | null | undefined)[], expiresIn = 3600) {
  const valid = paths.filter((p): p is string => !!p);
  const out: Record<string, string> = {};
  if (!valid.length) return out;
  const { data, error } = await supabase.storage.from('scans').createSignedUrls(valid, expiresIn);
  if (error) throw error;
  data?.forEach((d) => {
    if (d.path && d.signedUrl) out[d.path] = d.signedUrl;
  });
  return out;
}

export function publicUrl(bucket: 'avatars', path: string) {
  return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}
