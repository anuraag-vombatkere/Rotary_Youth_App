-- ILTS (Interact Leadership Training Seminar): an annual, Singapore-wide
-- training event, separate from the club-scoped events/registrations system.
-- ICC creates the event each year (e.g. "ILTS 2026"); any interactor/BOD/
-- coordinator can register; ICC and the Youth Services Director (YSD) mark
-- attendance (present/absent) and view the roster.
create table public.ilts_events (
  id                     uuid primary key default uuid_generate_v4(),
  title                  text not null,
  description            text not null default '',
  event_date             timestamptz not null,
  registration_open      boolean not null default true,
  registration_deadline  timestamptz,
  created_by             uuid references public.profiles(id) on delete set null,
  created_at             timestamptz not null default now()
);

create table public.ilts_registrations (
  id             uuid primary key default uuid_generate_v4(),
  ilts_event_id  uuid not null references public.ilts_events(id) on delete cascade,
  volunteer_id   uuid not null references public.profiles(id) on delete cascade,
  status         text not null default 'registered' check (status in ('registered', 'present', 'absent')),
  created_at     timestamptz not null default now(),
  unique (ilts_event_id, volunteer_id)
);

alter table public.ilts_events enable row level security;
alter table public.ilts_registrations enable row level security;

-- ilts_events: everyone approved can read
create policy "ilts_events: authenticated read"
  on public.ilts_events for select to authenticated
  using (public.is_approved());

-- ilts_events: only ICC can create/update/delete
create policy "ilts_events: icc insert"
  on public.ilts_events for insert to authenticated
  with check (public.is_approved() and public.am_i_icc());

create policy "ilts_events: icc update"
  on public.ilts_events for update to authenticated
  using (public.is_approved() and public.am_i_icc())
  with check (public.is_approved() and public.am_i_icc());

create policy "ilts_events: icc delete"
  on public.ilts_events for delete to authenticated
  using (public.is_approved() and public.am_i_icc());

-- ilts_registrations: a user can read their own registration
create policy "ilts_registrations: self read"
  on public.ilts_registrations for select to authenticated
  using (volunteer_id = auth.uid());

-- ilts_registrations: interactors/BOD/coordinators can self-register
create policy "ilts_registrations: self register"
  on public.ilts_registrations for insert to authenticated
  with check (
    volunteer_id = auth.uid()
    and public.is_approved()
    and public.get_my_role() in ('member', 'bod', 'coordinator')
  );

-- ilts_registrations: a user can cancel their own registration before attendance is marked
create policy "ilts_registrations: self cancel"
  on public.ilts_registrations for delete to authenticated
  using (volunteer_id = auth.uid() and status = 'registered');

-- ilts_registrations: ICC and YSD can read the full roster
create policy "ilts_registrations: icc ysd read"
  on public.ilts_registrations for select to authenticated
  using (public.am_i_icc() or public.am_i_ysd());

-- ilts_registrations: ICC and YSD can mark attendance
create policy "ilts_registrations: icc ysd mark attendance"
  on public.ilts_registrations for update to authenticated
  using (public.am_i_icc() or public.am_i_ysd())
  with check (public.am_i_icc() or public.am_i_ysd());
