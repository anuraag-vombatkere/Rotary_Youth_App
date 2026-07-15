-- ILTS is now a multi-day event, with attendance tracked per day rather than
-- one overall present/absent. One of those days can be designated the ICC
-- election day: any Rotarian defines the roles up for election, interactors
-- who attended any day of ILTS can self-nominate, and everyone who attended
-- any day can vote (one vote per role). Live tallies are exposed via an
-- aggregate-only function so individual ballots stay private.
alter table public.ilts_events
  add column num_days integer not null default 1 check (num_days >= 1),
  add column election_day_number integer;

-- Per-day attendance. ilts_registrations.status stays on the table but is no
-- longer written to for present/absent — registrations now just mean
-- "signed up for ILTS."
create table public.ilts_attendance (
  id             uuid primary key default uuid_generate_v4(),
  ilts_event_id  uuid not null references public.ilts_events(id) on delete cascade,
  volunteer_id   uuid not null references public.profiles(id) on delete cascade,
  day_number     integer not null check (day_number >= 1),
  status         text not null default 'absent' check (status in ('present', 'absent')),
  created_at     timestamptz not null default now(),
  unique (ilts_event_id, volunteer_id, day_number)
);

alter table public.ilts_attendance enable row level security;

create policy "ilts_attendance: self read"
  on public.ilts_attendance for select to authenticated
  using (volunteer_id = auth.uid());

create policy "ilts_attendance: icc ysd read"
  on public.ilts_attendance for select to authenticated
  using (public.am_i_icc() or public.am_i_ysd());

create policy "ilts_attendance: icc ysd insert"
  on public.ilts_attendance for insert to authenticated
  with check (public.am_i_icc() or public.am_i_ysd());

create policy "ilts_attendance: icc ysd update"
  on public.ilts_attendance for update to authenticated
  using (public.am_i_icc() or public.am_i_ysd())
  with check (public.am_i_icc() or public.am_i_ysd());

-- Election roles: any Rotarian creates; everyone approved reads
create table public.ilts_election_roles (
  id             uuid primary key default uuid_generate_v4(),
  ilts_event_id  uuid not null references public.ilts_events(id) on delete cascade,
  title          text not null,
  description    text not null default '',
  created_by     uuid references public.profiles(id) on delete set null,
  created_at     timestamptz not null default now()
);

alter table public.ilts_election_roles enable row level security;

create policy "ilts_election_roles: authenticated read"
  on public.ilts_election_roles for select to authenticated
  using (public.is_approved());

create policy "ilts_election_roles: rotarian insert"
  on public.ilts_election_roles for insert to authenticated
  with check (public.is_approved() and public.get_my_role() = 'rotarian');

create policy "ilts_election_roles: rotarian update"
  on public.ilts_election_roles for update to authenticated
  using (public.is_approved() and public.get_my_role() = 'rotarian')
  with check (public.is_approved() and public.get_my_role() = 'rotarian');

create policy "ilts_election_roles: rotarian delete"
  on public.ilts_election_roles for delete to authenticated
  using (public.is_approved() and public.get_my_role() = 'rotarian');

-- Candidates: interactors self-nominate if present on any day of the event
create table public.ilts_candidates (
  id            uuid primary key default uuid_generate_v4(),
  role_id       uuid not null references public.ilts_election_roles(id) on delete cascade,
  candidate_id  uuid not null references public.profiles(id) on delete cascade,
  created_at    timestamptz not null default now(),
  unique (role_id, candidate_id)
);

alter table public.ilts_candidates enable row level security;

create policy "ilts_candidates: authenticated read"
  on public.ilts_candidates for select to authenticated
  using (public.is_approved());

create policy "ilts_candidates: self nominate"
  on public.ilts_candidates for insert to authenticated
  with check (
    candidate_id = auth.uid()
    and public.is_approved()
    and public.get_my_role() in ('member', 'bod', 'coordinator')
    and exists (
      select 1 from public.ilts_attendance a
      join public.ilts_election_roles r on r.id = role_id
      where a.ilts_event_id = r.ilts_event_id
        and a.volunteer_id = auth.uid()
        and a.status = 'present'
    )
  );

create policy "ilts_candidates: self withdraw"
  on public.ilts_candidates for delete to authenticated
  using (candidate_id = auth.uid());

-- Votes: one per voter per role, only if present on any day of the event.
-- Ballots are private (only the voter reads their own row) — live tallies come
-- from ilts_vote_counts() below, so "who voted for whom" is never exposed via
-- RLS-readable rows.
create table public.ilts_votes (
  id            uuid primary key default uuid_generate_v4(),
  role_id       uuid not null references public.ilts_election_roles(id) on delete cascade,
  voter_id      uuid not null references public.profiles(id) on delete cascade,
  candidate_id  uuid not null references public.ilts_candidates(id) on delete cascade,
  created_at    timestamptz not null default now(),
  unique (role_id, voter_id)
);

alter table public.ilts_votes enable row level security;

create policy "ilts_votes: self read"
  on public.ilts_votes for select to authenticated
  using (voter_id = auth.uid());

create policy "ilts_votes: self cast"
  on public.ilts_votes for insert to authenticated
  with check (
    voter_id = auth.uid()
    and public.is_approved()
    and exists (
      select 1 from public.ilts_attendance a
      join public.ilts_election_roles r on r.id = role_id
      where a.ilts_event_id = r.ilts_event_id
        and a.volunteer_id = auth.uid()
        and a.status = 'present'
    )
  );

-- Live, aggregate-only vote tally — callable by any authenticated user
-- without exposing individual ballots.
create or replace function public.ilts_vote_counts(p_role_id uuid)
returns table(candidate_id uuid, votes bigint)
language sql security definer stable
set search_path = ''
as $$
  select v.candidate_id, count(*)::bigint as votes
  from public.ilts_votes v
  where v.role_id = p_role_id
  group by v.candidate_id;
$$;
