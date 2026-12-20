-- Fix Supabase Data API table/sequence permissions (error 42501)
-- and grant super_admin access to eduvise.career@gmail.com.
-- Run this once in Supabase Dashboard -> SQL Editor.

grant usage on schema public to anon, authenticated, service_role;

-- Sequence permissions for identity/serial columns
grant usage, select on all sequences in schema public to anon, authenticated, service_role;

-- admin_profiles (RLS restricts rows to own profile / super_admin)
grant select, update on public.admin_profiles to authenticated;
grant all on public.admin_profiles to service_role;

-- enquiries (public can submit INSERT; only active admins can SELECT/UPDATE/DELETE via RLS)
grant insert on public.enquiries to anon;
grant select, insert, update, delete on public.enquiries to authenticated;
grant all on public.enquiries to service_role;

-- catalog_items (public can read; only active admins can write via RLS)
grant select on public.catalog_items to anon;
grant select, insert, update, delete on public.catalog_items to authenticated;
grant all on public.catalog_items to service_role;

-- admin_audit_logs (only active admins can read/insert via RLS)
grant select, insert on public.admin_audit_logs to authenticated;
grant all on public.admin_audit_logs to service_role;

-- site_content (public can read; only active admins can write via RLS)
grant select on public.site_content to anon;
grant select, insert, update, delete on public.site_content to authenticated;
grant all on public.site_content to service_role;

-- media_assets (public can read; only active admins can write via RLS)
grant select on public.media_assets to anon;
grant select, insert, update, delete on public.media_assets to authenticated;
grant all on public.media_assets to service_role;

-- Helper functions
grant execute on function public.is_active_admin() to anon, authenticated, service_role;
grant execute on function public.is_super_admin() to anon, authenticated, service_role;

-- Grant super_admin access to the newly created Auth user
insert into public.admin_profiles (id, email, full_name, role, is_active)
select id, email, 'Eduvise Admin', 'super_admin', true
from auth.users
where email = 'eduvise.career@gmail.com'
on conflict (id) do update
set role = 'super_admin', is_active = true;
