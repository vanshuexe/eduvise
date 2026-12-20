-- Eduvise Global — Full Website CMS & Media Tables for Supabase
-- Run AFTER 001_admin_schema.sql in your Supabase SQL Editor.

create table if not exists public.site_content (
  section_key text primary key,
  data jsonb not null default '{}'::jsonb,
  visible boolean not null default true,
  updated_by uuid references public.admin_profiles (id) on delete set null,
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_site_content_updated_at on public.site_content;
create trigger trg_site_content_updated_at
  before update on public.site_content
  for each row execute function public.set_updated_at();

create table if not exists public.media_assets (
  id bigint generated always as identity primary key,
  filename text not null unique,
  url text not null unique,
  mime_type text not null default 'image/jpeg',
  size_bytes bigint not null default 0,
  alt_text text not null default '',
  folder text not null default 'uploads',
  uploaded_by uuid references public.admin_profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_media_assets_folder on public.media_assets (folder);

alter table public.site_content enable row level security;
alter table public.media_assets enable row level security;

-- Public read access for rendering the website
drop policy if exists "Public can read site content" on public.site_content;
create policy "Public can read site content"
  on public.site_content for select
  using (true);

drop policy if exists "Admins can manage site content" on public.site_content;
create policy "Admins can manage site content"
  on public.site_content for all
  using (public.is_active_admin())
  with check (public.is_active_admin());

drop policy if exists "Public can read media assets" on public.media_assets;
create policy "Public can read media assets"
  on public.media_assets for select
  using (true);

drop policy if exists "Admins can manage media assets" on public.media_assets;
create policy "Admins can manage media assets"
  on public.media_assets for all
  using (public.is_active_admin())
  with check (public.is_active_admin());
