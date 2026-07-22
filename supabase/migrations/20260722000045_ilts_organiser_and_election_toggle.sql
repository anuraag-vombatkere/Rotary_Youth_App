-- Renames the ICC concept to "ILTS organiser" and opens up who can assign it
-- and who it can be assigned to:
--   - is_icc -> is_ilts_organiser (same boolean, new name)
--   - previously only a Youth Services Director could flag member/bod/coordinator
--     profiles; now ANY Rotarian can flag ANY approved profile of ANY role
--     (interactors, rotaractors, Teacher Advisors, other Rotarians, etc.)
-- Also adds an election on/off toggle so a Rotarian can open or close voting
-- for an ILTS event's election independently of whether an election day is
-- configured.

alter table public.profiles rename column is_icc to is_ilts_organiser;

drop function if exists public.am_i_icc() cascade;

create or replace function public.am_i_ilts_organiser()
returns boolean
language sql security definer stable
set search_path = ''
as $$
  select coalesce((select is_ilts_organiser from public.profiles where id = auth.uid()), false);
$$;

-- Replace the YSD-only, role-restricted flag policy with an any-Rotarian,
-- any-role policy.
drop policy if exists "profiles: ysd manage icc flag" on public.profiles;

create policy "profiles: rotarian manage ilts organiser flag"
  on public.profiles for update to authenticated
  using (
    public.is_approved()
    and public.get_my_role() = 'rotarian'
    and approved = true
  )
  with check (
    public.is_approved()
    and public.get_my_role() = 'rotarian'
  );

-- Re-point every policy that referenced am_i_icc() at the renamed function.
drop policy if exists "ilts_events: icc insert" on public.ilts_events;
create policy "ilts_events: ilts organiser insert"
  on public.ilts_events for insert to authenticated
  with check (public.is_approved() and public.am_i_ilts_organiser());

drop policy if exists "ilts_events: icc update" on public.ilts_events;
drop policy if exists "ilts_events: icc delete" on public.ilts_events;
create policy "ilts_events: icc delete"
  on public.ilts_events for delete to authenticated
  using (public.is_approved() and public.am_i_ilts_organiser());

-- ILTS organisers manage every field on an event; Rotarians are additionally
-- allowed to update events so they can toggle election_enabled on/off even
-- if they aren't also flagged as an organiser.
create policy "ilts_events: ilts organiser update"
  on public.ilts_events for update to authenticated
  using (public.is_approved() and public.am_i_ilts_organiser())
  with check (public.is_approved() and public.am_i_ilts_organiser());

create policy "ilts_events: rotarian update"
  on public.ilts_events for update to authenticated
  using (public.is_approved() and public.get_my_role() = 'rotarian')
  with check (public.is_approved() and public.get_my_role() = 'rotarian');

drop policy if exists "ilts_registrations: icc ysd read" on public.ilts_registrations;
create policy "ilts_registrations: organiser ysd read"
  on public.ilts_registrations for select to authenticated
  using (public.am_i_ilts_organiser() or public.am_i_ysd());

drop policy if exists "ilts_registrations: icc ysd mark attendance" on public.ilts_registrations;
create policy "ilts_registrations: organiser ysd mark attendance"
  on public.ilts_registrations for update to authenticated
  using (public.am_i_ilts_organiser() or public.am_i_ysd())
  with check (public.am_i_ilts_organiser() or public.am_i_ysd());

drop policy if exists "ilts_attendance: icc ysd read" on public.ilts_attendance;
create policy "ilts_attendance: organiser ysd read"
  on public.ilts_attendance for select to authenticated
  using (public.am_i_ilts_organiser() or public.am_i_ysd());

drop policy if exists "ilts_attendance: icc ysd insert" on public.ilts_attendance;
create policy "ilts_attendance: organiser ysd insert"
  on public.ilts_attendance for insert to authenticated
  with check (public.am_i_ilts_organiser() or public.am_i_ysd());

drop policy if exists "ilts_attendance: icc ysd update" on public.ilts_attendance;
create policy "ilts_attendance: organiser ysd update"
  on public.ilts_attendance for update to authenticated
  using (public.am_i_ilts_organiser() or public.am_i_ysd())
  with check (public.am_i_ilts_organiser() or public.am_i_ysd());

drop policy if exists "ilts_votes: self cast" on public.ilts_votes;
create policy "ilts_votes: self cast"
  on public.ilts_votes for insert to authenticated
  with check (
    voter_id = auth.uid()
    and public.is_approved()
    and (
      public.am_i_ilts_organiser()
      or public.get_my_role() = 'rotarian'
      or exists (
        select 1 from public.ilts_attendance a
        join public.ilts_election_roles r on r.id = role_id
        where a.ilts_event_id = r.ilts_event_id
          and a.volunteer_id = auth.uid()
          and a.status = 'present'
      )
    )
  );

-- Election on/off toggle, independent of whether election_day_number is set.
-- Defaults to true so existing events with an election day configured keep
-- behaving as before.
alter table public.ilts_events
  add column election_enabled boolean not null default true;
