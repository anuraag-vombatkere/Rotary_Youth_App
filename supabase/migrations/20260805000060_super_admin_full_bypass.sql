-- Extends the super admin flag (profiles.is_super_admin, migration 000056)
-- from account approvals into a full platform-wide bypass: a super admin can
-- now create/edit/delete anything on any table, regardless of club,
-- sponsorship, YSD, or ILTS-organiser scoping. One "for all" policy per
-- table, gated on public.am_i_super_admin() (migration 000056) — permissive
-- RLS policies OR together, so this sits alongside every existing scoped
-- policy without touching them.
--
-- otp_verifications is intentionally excluded — it's internal OTP storage
-- for the sign-up flow, not app data a super admin has any reason to touch.
--
-- Every table is guarded with a to_regclass existence check and wrapped in
-- its own DO block: this project's migrations are applied manually and out
-- of order across environments, so a project on an older snapshot may not
-- yet have event_feedback/event_collaborating_clubs/projects/project_media
-- (migrations 000023/000027/000029). Without the guard, one missing table
-- aborts the whole script's transaction and rolls back every policy that
-- came before it too — the original version of this migration hit exactly
-- that on event_feedback.

do $$
begin
  if to_regclass('public.profiles') is not null then
    execute 'drop policy if exists "profiles: super admin bypass" on public.profiles';
    execute 'create policy "profiles: super admin bypass" on public.profiles for all to authenticated using (public.am_i_super_admin()) with check (public.am_i_super_admin())';
  end if;

  if to_regclass('public.clubs') is not null then
    execute 'drop policy if exists "clubs: super admin bypass" on public.clubs';
    execute 'create policy "clubs: super admin bypass" on public.clubs for all to authenticated using (public.am_i_super_admin()) with check (public.am_i_super_admin())';
  end if;

  if to_regclass('public.events') is not null then
    execute 'drop policy if exists "events: super admin bypass" on public.events';
    execute 'create policy "events: super admin bypass" on public.events for all to authenticated using (public.am_i_super_admin()) with check (public.am_i_super_admin())';
  end if;

  if to_regclass('public.registrations') is not null then
    execute 'drop policy if exists "registrations: super admin bypass" on public.registrations';
    execute 'create policy "registrations: super admin bypass" on public.registrations for all to authenticated using (public.am_i_super_admin()) with check (public.am_i_super_admin())';
  end if;

  if to_regclass('public.event_collaborating_clubs') is not null then
    execute 'drop policy if exists "event_collaborating_clubs: super admin bypass" on public.event_collaborating_clubs';
    execute 'create policy "event_collaborating_clubs: super admin bypass" on public.event_collaborating_clubs for all to authenticated using (public.am_i_super_admin()) with check (public.am_i_super_admin())';
  end if;

  if to_regclass('public.event_feedback') is not null then
    execute 'drop policy if exists "event_feedback: super admin bypass" on public.event_feedback';
    execute 'create policy "event_feedback: super admin bypass" on public.event_feedback for all to authenticated using (public.am_i_super_admin()) with check (public.am_i_super_admin())';
  end if;

  if to_regclass('public.club_sponsorships') is not null then
    execute 'drop policy if exists "club_sponsorships: super admin bypass" on public.club_sponsorships';
    execute 'create policy "club_sponsorships: super admin bypass" on public.club_sponsorships for all to authenticated using (public.am_i_super_admin()) with check (public.am_i_super_admin())';
  end if;

  if to_regclass('public.ilts_events') is not null then
    execute 'drop policy if exists "ilts_events: super admin bypass" on public.ilts_events';
    execute 'create policy "ilts_events: super admin bypass" on public.ilts_events for all to authenticated using (public.am_i_super_admin()) with check (public.am_i_super_admin())';
  end if;

  if to_regclass('public.ilts_registrations') is not null then
    execute 'drop policy if exists "ilts_registrations: super admin bypass" on public.ilts_registrations';
    execute 'create policy "ilts_registrations: super admin bypass" on public.ilts_registrations for all to authenticated using (public.am_i_super_admin()) with check (public.am_i_super_admin())';
  end if;

  if to_regclass('public.ilts_attendance') is not null then
    execute 'drop policy if exists "ilts_attendance: super admin bypass" on public.ilts_attendance';
    execute 'create policy "ilts_attendance: super admin bypass" on public.ilts_attendance for all to authenticated using (public.am_i_super_admin()) with check (public.am_i_super_admin())';
  end if;

  if to_regclass('public.ilts_election_roles') is not null then
    execute 'drop policy if exists "ilts_election_roles: super admin bypass" on public.ilts_election_roles';
    execute 'create policy "ilts_election_roles: super admin bypass" on public.ilts_election_roles for all to authenticated using (public.am_i_super_admin()) with check (public.am_i_super_admin())';
  end if;

  if to_regclass('public.ilts_candidates') is not null then
    execute 'drop policy if exists "ilts_candidates: super admin bypass" on public.ilts_candidates';
    execute 'create policy "ilts_candidates: super admin bypass" on public.ilts_candidates for all to authenticated using (public.am_i_super_admin()) with check (public.am_i_super_admin())';
  end if;

  if to_regclass('public.ilts_votes') is not null then
    execute 'drop policy if exists "ilts_votes: super admin bypass" on public.ilts_votes';
    execute 'create policy "ilts_votes: super admin bypass" on public.ilts_votes for all to authenticated using (public.am_i_super_admin()) with check (public.am_i_super_admin())';
  end if;

  if to_regclass('public.ilts_voters') is not null then
    execute 'drop policy if exists "ilts_voters: super admin bypass" on public.ilts_voters';
    execute 'create policy "ilts_voters: super admin bypass" on public.ilts_voters for all to authenticated using (public.am_i_super_admin()) with check (public.am_i_super_admin())';
  end if;

  if to_regclass('public.projects') is not null then
    execute 'drop policy if exists "projects: super admin bypass" on public.projects';
    execute 'create policy "projects: super admin bypass" on public.projects for all to authenticated using (public.am_i_super_admin()) with check (public.am_i_super_admin())';
  end if;

  if to_regclass('public.project_media') is not null then
    execute 'drop policy if exists "project_media: super admin bypass" on public.project_media';
    execute 'create policy "project_media: super admin bypass" on public.project_media for all to authenticated using (public.am_i_super_admin()) with check (public.am_i_super_admin())';
  end if;
end $$;
