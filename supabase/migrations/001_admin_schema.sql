-- Eduvise Global — Supabase Admin & Website Data Structure
-- Run this script in the Supabase SQL Editor (Project -> SQL Editor -> New query).
-- All tables use Row Level Security (RLS).

-- ---------------------------------------------------------------------------
-- 1. Shared updated_at trigger
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 2. Admin profiles (linked to Supabase Auth users)
-- ---------------------------------------------------------------------------
create table if not exists public.admin_profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  full_name text not null default '',
  role text not null default 'admin'
    check (role in ('super_admin', 'admin', 'editor')),
  is_active boolean not null default true,
  last_login_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_admin_profiles_updated_at on public.admin_profiles;
create trigger trg_admin_profiles_updated_at
  before update on public.admin_profiles
  for each row execute function public.set_updated_at();

-- Helper function used by RLS policies
create or replace function public.is_active_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.admin_profiles
    where id = auth.uid()
      and is_active = true
  );
$$;

create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.admin_profiles
    where id = auth.uid()
      and is_active = true
      and role = 'super_admin'
  );
$$;

-- ---------------------------------------------------------------------------
-- 3. Enquiries (all 5 website forms)
-- ---------------------------------------------------------------------------
create table if not exists public.enquiries (
  id bigint generated always as identity primary key,
  type text not null
    check (type in ('student', 'study_board', 'study_cuet', 'partnership', 'career')),
  name text not null,
  email text not null,
  phone text,
  subject text not null,
  status text not null default 'new'
    check (status in ('new', 'contacted', 'closed', 'spam')),
  payload jsonb not null default '{}'::jsonb,
  notes text not null default '',
  assigned_to uuid references public.admin_profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_enquiries_created on public.enquiries (created_at desc);
create index if not exists idx_enquiries_type on public.enquiries (type);
create index if not exists idx_enquiries_status on public.enquiries (status);

drop trigger if exists trg_enquiries_updated_at on public.enquiries;
create trigger trg_enquiries_updated_at
  before update on public.enquiries
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 4. University & Scholarship Catalog
-- ---------------------------------------------------------------------------
create table if not exists public.catalog_items (
  id bigint generated always as identity primary key,
  kind text not null
    check (kind in ('country', 'state', 'university', 'course', 'scholarship')),
  name text not null,
  country text not null default '',
  state text not null default '',
  university text not null default '',
  course text not null default '',
  eligibility text not null default '',
  fees text not null default '',
  budget bigint check (budget is null or budget >= 0),
  funding text not null default '',
  amount text not null default '',
  included text not null default '',
  source text not null default '',
  requirements text not null default '',
  details text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_catalog_kind_location on public.catalog_items (kind, country, state);

drop trigger if exists trg_catalog_items_updated_at on public.catalog_items;
create trigger trg_catalog_items_updated_at
  before update on public.catalog_items
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 5. Admin audit log
-- ---------------------------------------------------------------------------
create table if not exists public.admin_audit_logs (
  id bigint generated always as identity primary key,
  admin_id uuid references public.admin_profiles (id) on delete set null,
  admin_email text not null default '',
  action text not null,
  entity_type text not null default '',
  entity_id text not null default '',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_logs_created on public.admin_audit_logs (created_at desc);

-- ---------------------------------------------------------------------------
-- 6. Row Level Security (RLS) policies
-- ---------------------------------------------------------------------------
alter table public.admin_profiles enable row level security;
alter table public.enquiries enable row level security;
alter table public.catalog_items enable row level security;
alter table public.admin_audit_logs enable row level security;

-- admin_profiles
drop policy if exists "Admins can view own profile" on public.admin_profiles;
create policy "Admins can view own profile"
  on public.admin_profiles for select
  using (id = auth.uid() or public.is_super_admin());

drop policy if exists "Admins can update own login timestamp" on public.admin_profiles;
create policy "Admins can update own login timestamp"
  on public.admin_profiles for update
  using (id = auth.uid() and is_active = true)
  with check (id = auth.uid() and role = (select role from public.admin_profiles where id = auth.uid()));

drop policy if exists "Super admins manage profiles" on public.admin_profiles;
create policy "Super admins manage profiles"
  on public.admin_profiles for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

-- enquiries
drop policy if exists "Public can submit enquiries" on public.enquiries;
create policy "Public can submit enquiries"
  on public.enquiries for insert
  with check (true);

drop policy if exists "Admins can read enquiries" on public.enquiries;
create policy "Admins can read enquiries"
  on public.enquiries for select
  using (public.is_active_admin());

drop policy if exists "Admins can update enquiries" on public.enquiries;
create policy "Admins can update enquiries"
  on public.enquiries for update
  using (public.is_active_admin())
  with check (public.is_active_admin());

drop policy if exists "Admins can delete enquiries" on public.enquiries;
create policy "Admins can delete enquiries"
  on public.enquiries for delete
  using (public.is_active_admin());

-- catalog_items
drop policy if exists "Public can read catalog" on public.catalog_items;
create policy "Public can read catalog"
  on public.catalog_items for select
  using (true);

drop policy if exists "Admins can insert catalog" on public.catalog_items;
create policy "Admins can insert catalog"
  on public.catalog_items for insert
  with check (public.is_active_admin());

drop policy if exists "Admins can update catalog" on public.catalog_items;
create policy "Admins can update catalog"
  on public.catalog_items for update
  using (public.is_active_admin())
  with check (public.is_active_admin());

drop policy if exists "Admins can delete catalog" on public.catalog_items;
create policy "Admins can delete catalog"
  on public.catalog_items for delete
  using (public.is_active_admin());

-- admin_audit_logs
drop policy if exists "Admins can read audit logs" on public.admin_audit_logs;
create policy "Admins can read audit logs"
  on public.admin_audit_logs for select
  using (public.is_active_admin());

drop policy if exists "Admins can insert audit logs" on public.admin_audit_logs;
create policy "Admins can insert audit logs"
  on public.admin_audit_logs for insert
  with check (public.is_active_admin());

-- ---------------------------------------------------------------------------
-- 7. First admin bootstrap (run AFTER creating your user in Auth -> Users)
-- ---------------------------------------------------------------------------
-- Replace 'owner@example.com' with the email you created in Supabase Auth:
--
-- insert into public.admin_profiles (id, email, full_name, role, is_active)
-- select id, email, 'Eduvise Admin', 'super_admin', true
-- from auth.users
-- where email = 'owner@example.com'
-- on conflict (id) do update
-- set role = 'super_admin', is_active = true;
