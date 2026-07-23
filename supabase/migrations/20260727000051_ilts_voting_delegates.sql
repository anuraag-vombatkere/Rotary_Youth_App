-- Restricts ILTS election voting to one assigned "voting delegate" per
-- school (club) per event, instead of every attendee. An ILTS organiser
-- picks the delegate from that event's attendance roster in
-- IltsAttendance.tsx; the unique (ilts_event_id, club_id) constraint below
-- enforces exactly one delegate per school, i.e. one vote per school.
-- Organisers and Rotarians remain exempt (unchanged from migration 000043),
-- since their vote isn't tied to representing a school.

create table public.ilts_voting_delegates (
  id             uuid primary key default uuid_generate_v4(),
  ilts_event_id  uuid not null references public.ilts_events(id) on delete cascade,
  club_id        uuid not null references public.clubs(id) on delete cascade,
  volunteer_id   uuid not null references public.profiles(id) on delete cascade,
  created_at     timestamptz not null default now(),
  unique (ilts_event_id, club_id)
);

alter table public.ilts_voting_delegates enable row level security;

create policy "ilts_voting_delegates: authenticated read"
  on public.ilts_voting_delegates for select to authenticated
  using (public.is_approved());

create policy "ilts_voting_delegates: organiser insert"
  on public.ilts_voting_delegates for insert to authenticated
  with check (public.am_i_ilts_organiser());

create policy "ilts_voting_delegates: organiser update"
  on public.ilts_voting_delegates for update to authenticated
  using (public.am_i_ilts_organiser())
  with check (public.am_i_ilts_organiser());

create policy "ilts_voting_delegates: organiser delete"
  on public.ilts_voting_delegates for delete to authenticated
  using (public.am_i_ilts_organiser());

create or replace function public.am_i_voting_delegate(p_event_id uuid)
returns boolean
language sql security definer stable
set search_path = ''
as $$
  select exists (
    select 1 from public.ilts_voting_delegates
    where ilts_event_id = p_event_id and volunteer_id = auth.uid()
  );
$$;

-- Replaces the attendance-gated self-cast policy from migration 000048 —
-- interactors must now be their school's assigned voting delegate for this
-- event to cast a vote; organisers/Rotarians are unaffected.
drop policy if exists "ilts_votes: self cast" on public.ilts_votes;
create policy "ilts_votes: self cast"
  on public.ilts_votes for insert to authenticated
  with check (
    voter_id = auth.uid()
    and public.is_approved()
    and exists (
      select 1 from public.ilts_candidates c
      where c.id = candidate_id
        and c.status = 'approved'
    )
    and (
      public.am_i_ilts_organiser()
      or public.get_my_role() = 'rotarian'
      or exists (
        select 1 from public.ilts_election_roles r
        where r.id = role_id
          and public.am_i_voting_delegate(r.ilts_event_id)
      )
    )
  );
