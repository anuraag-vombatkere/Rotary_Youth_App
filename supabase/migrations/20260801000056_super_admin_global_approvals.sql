-- Grants a small set of hand-picked Rotarian accounts a platform-wide
-- "super admin" override on the approval chain: they can approve/deny any
-- pending member, Teacher Advisor, or Rotarian sign-up from any club, not
-- just their own — bypassing the normal same-club/YSD-sponsorship scoping
-- from migrations 000013/000036. Deliberately a single flag on specific
-- profiles rather than opening this up to every Rotarian.
--
-- Recreated: an earlier version of this migration (originally numbered
-- 000054, then 000055) was accidentally deleted from a later commit that
-- kept the CLAUDE.md docs describing it but dropped the .sql file itself.

alter table public.profiles
  add column if not exists is_super_admin boolean not null default false;

create or replace function public.am_i_super_admin()
returns boolean
language sql security definer stable
set search_path = ''
as $$
  select coalesce((select is_super_admin from public.profiles where id = auth.uid()), false);
$$;

drop policy if exists "profiles: super admin approve" on public.profiles;
create policy "profiles: super admin approve"
  on public.profiles for update to authenticated
  using (
    public.is_approved()
    and public.am_i_super_admin()
    and role in ('member', 'advisor', 'rotarian')
  )
  with check (
    public.is_approved()
    and public.am_i_super_admin()
  );

drop policy if exists "profiles: super admin deny" on public.profiles;
create policy "profiles: super admin deny"
  on public.profiles for delete to authenticated
  using (
    public.is_approved()
    and public.am_i_super_admin()
    and role in ('member', 'advisor', 'rotarian')
    and approved = false
  );

-- Granting the flag is deliberately NOT committed here: this repo is public,
-- and listing the super admin accounts would advertise exactly which logins
-- hold full platform access. Set it by hand in the Supabase SQL Editor:
--
--   update public.profiles set is_super_admin = true where email = '<email>';
--
-- (The live database already has the flag set on the intended accounts.)
