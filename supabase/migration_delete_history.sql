-- =====================================================================
-- ClickFoot — allow users to delete their own scan history
-- Run ONCE in Supabase Dashboard -> SQL Editor (paste the whole file, Run). Safe to run again.
-- =====================================================================

-- Rows: users may delete their own detections (already in schema.sql; repeated here to be safe).
drop policy if exists "detections: delete own" on public.detections;
create policy "detections: delete own" on public.detections
  for delete using (auth.uid() = user_id);

-- Files: users may delete their own photos / Grad-CAM images in the private "scans" bucket.
drop policy if exists "scans: owner delete" on storage.objects;
create policy "scans: owner delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'scans' and (storage.foldername(name))[1] = auth.uid()::text);
