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

drop policy if exists "profiles: super admin bypass" on public.profiles;
create policy "profiles: super admin bypass"
  on public.profiles for all to authenticated
  using (public.am_i_super_admin())
  with check (public.am_i_super_admin());

drop policy if exists "clubs: super admin bypass" on public.clubs;
create policy "clubs: super admin bypass"
  on public.clubs for all to authenticated
  using (public.am_i_super_admin())
  with check (public.am_i_super_admin());

drop policy if exists "events: super admin bypass" on public.events;
create policy "events: super admin bypass"
  on public.events for all to authenticated
  using (public.am_i_super_admin())
  with check (public.am_i_super_admin());

drop policy if exists "registrations: super admin bypass" on public.registrations;
create policy "registrations: super admin bypass"
  on public.registrations for all to authenticated
  using (public.am_i_super_admin())
  with check (public.am_i_super_admin());

drop policy if exists "event_collaborating_clubs: super admin bypass" on public.event_collaborating_clubs;
create policy "event_collaborating_clubs: super admin bypass"
  on public.event_collaborating_clubs for all to authenticated
  using (public.am_i_super_admin())
  with check (public.am_i_super_admin());

drop policy if exists "event_feedback: super admin bypass" on public.event_feedback;
create policy "event_feedback: super admin bypass"
  on public.event_feedback for all to authenticated
  using (public.am_i_super_admin())
  with check (public.am_i_super_admin());

drop policy if exists "club_sponsorships: super admin bypass" on public.club_sponsorships;
create policy "club_sponsorships: super admin bypass"
  on public.club_sponsorships for all to authenticated
  using (public.am_i_super_admin())
  with check (public.am_i_super_admin());

drop policy if exists "ilts_events: super admin bypass" on public.ilts_events;
create policy "ilts_events: super admin bypass"
  on public.ilts_events for all to authenticated
  using (public.am_i_super_admin())
  with check (public.am_i_super_admin());

drop policy if exists "ilts_registrations: super admin bypass" on public.ilts_registrations;
create policy "ilts_registrations: super admin bypass"
  on public.ilts_registrations for all to authenticated
  using (public.am_i_super_admin())
  with check (public.am_i_super_admin());

drop policy if exists "ilts_attendance: super admin bypass" on public.ilts_attendance;
create policy "ilts_attendance: super admin bypass"
  on public.ilts_attendance for all to authenticated
  using (public.am_i_super_admin())
  with check (public.am_i_super_admin());

drop policy if exists "ilts_election_roles: super admin bypass" on public.ilts_election_roles;
create policy "ilts_election_roles: super admin bypass"
  on public.ilts_election_roles for all to authenticated
  using (public.am_i_super_admin())
  with check (public.am_i_super_admin());

drop policy if exists "ilts_candidates: super admin bypass" on public.ilts_candidates;
create policy "ilts_candidates: super admin bypass"
  on public.ilts_candidates for all to authenticated
  using (public.am_i_super_admin())
  with check (public.am_i_super_admin());

drop policy if exists "ilts_votes: super admin bypass" on public.ilts_votes;
create policy "ilts_votes: super admin bypass"
  on public.ilts_votes for all to authenticated
  using (public.am_i_super_admin())
  with check (public.am_i_super_admin());

drop policy if exists "ilts_voters: super admin bypass" on public.ilts_voters;
create policy "ilts_voters: super admin bypass"
  on public.ilts_voters for all to authenticated
  using (public.am_i_super_admin())
  with check (public.am_i_super_admin());

drop policy if exists "projects: super admin bypass" on public.projects;
create policy "projects: super admin bypass"
  on public.projects for all to authenticated
  using (public.am_i_super_admin())
  with check (public.am_i_super_admin());

drop policy if exists "project_media: super admin bypass" on public.project_media;
create policy "project_media: super admin bypass"
  on public.project_media for all to authenticated
  using (public.am_i_super_admin())
  with check (public.am_i_super_admin());
