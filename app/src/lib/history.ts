import { Detection, supabase } from './supabase';

/**
 * Deletes scans from the `detections` table and their photo + Grad-CAM files from the private "scans" bucket.
 * Rows are deleted first (that is what the user sees); file clean-up is best-effort.
 * Returns how many rows were removed.
 */
export async function deleteScans(userId: string, scans: Pick<Detection, 'id' | 'image_url' | 'gradcam_url'>[]) {
  if (!scans.length) return 0;
  const ids = scans.map((s) => s.id);

  const { data, error } = await supabase
    .from('detections')
    .delete()
    .eq('user_id', userId)
    .in('id', ids)
    .select('id');
  if (error) throw error;

  const paths = scans
    .flatMap((s) => [s.image_url, s.gradcam_url])
    .filter((p): p is string => !!p && p.startsWith(`${userId}/`));
  if (paths.length) {
    // Needs the "scans: owner delete" storage policy (migration_delete_history.sql). Ignore failures.
    await supabase.storage.from('scans').remove(paths).catch(() => {});
  }
  return data?.length ?? 0;
}
