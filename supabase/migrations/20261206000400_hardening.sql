-- =====================================================================
-- Hardening after Supabase advisor review
--  * is_admin() moves to a private schema that the Data API does not
--    expose, so it can no longer be called via /rest/v1/rpc/is_admin.
--    RLS policies keep using it.
--  * Covering indexes for foreign keys flagged as unindexed.
-- =====================================================================

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'admin'
  );
$$;
revoke execute on function private.is_admin() from public, anon;
grant execute on function private.is_admin() to authenticated;

alter policy profiles_select_own on public.profiles
  using ((select auth.uid()) = id or (select private.is_admin()));
alter policy admin_audit_logs_admin_read on public.admin_audit_logs
  using ((select private.is_admin()));
alter policy contact_messages_admin_read on public.contact_messages
  using ((select private.is_admin()));
alter policy contact_messages_admin_update on public.contact_messages
  using ((select private.is_admin())) with check ((select private.is_admin()));

drop function if exists public.is_admin();

create index if not exists admin_audit_logs_actor_idx on public.admin_audit_logs (actor_id);
create index if not exists contact_messages_user_idx on public.contact_messages (user_id);
create index if not exists learning_roadmaps_occupation_idx on public.learning_roadmaps (occupation_id);
create index if not exists profiles_country_idx on public.profiles (country_code);
