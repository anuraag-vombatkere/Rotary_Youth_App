-- Lets a flagged super admin (profiles.is_super_admin, migration 000056) change
-- the role of ANY profile, not just pending member/advisor/rotarian sign-ups.
-- The existing "profiles: super admin approve" policy only covers rows whose
-- current role is member/advisor/rotarian (it was written for the approval
-- chain, not general role management), so a super admin couldn't touch an
-- already-approved bod/coordinator row — e.g. to promote a member to BOD or
-- demote a BOD member back down. This policy drops that role restriction.

drop policy if exists "profiles: super admin manage roles" on public.profiles;
create policy "profiles: super admin manage roles"
  on public.profiles for update to authenticated
  using (
    public.is_approved()
    and public.am_i_super_admin()
  )
  with check (
    public.is_approved()
    and public.am_i_super_admin()
  );
