-- Eduvise Global — Durable Public Storage Bucket for CMS Image Uploads
-- Run once in Supabase Dashboard -> SQL Editor (after 001, 002, and 003).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'media',
  'media',
  true,
  8388608,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update
set
  public = true,
  file_size_limit = 8388608,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

-- Anyone can view uploaded website images
drop policy if exists "Public can view media bucket" on storage.objects;
create policy "Public can view media bucket"
  on storage.objects for select
  using (bucket_id = 'media');

-- Only active admins can upload, update, or delete website images
drop policy if exists "Admins can upload to media bucket" on storage.objects;
create policy "Admins can upload to media bucket"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'media' and public.is_active_admin());

drop policy if exists "Admins can update media bucket" on storage.objects;
create policy "Admins can update media bucket"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'media' and public.is_active_admin())
  with check (bucket_id = 'media' and public.is_active_admin());

drop policy if exists "Admins can delete from media bucket" on storage.objects;
create policy "Admins can delete from media bucket"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'media' and public.is_active_admin());
