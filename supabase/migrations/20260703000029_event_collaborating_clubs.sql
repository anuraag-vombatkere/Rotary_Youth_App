-- Collaborating clubs on events (item 11): an event can have a host club (events.host_club_id,
-- unchanged) plus zero or more collaborating clubs. Collaborating clubs' members can see the
-- event and their BOD are eligible for auto-listed BOD volunteer hours; their members can also
-- be assigned as coordinator.

create table public.event_collaborating_clubs (
  event_id uuid not null references public.events(id) on delete cascade,
  club_id  uuid not null references public.clubs(id) on delete cascade,
  primary key (event_id, club_id)
);

alter table public.event_collaborating_clubs enable row level security;

-- Read is open to any authenticated user, mirroring the existing fully-open "clubs: authenticated
-- read" policy — a bare (event_id, club_id) pairing isn't sensitive without also being able to
-- read the event itself, which remains gated by the events RLS policies below.
create policy "event_collaborating_clubs: authenticated read"
  on public.event_collaborating_clubs for select
  to authenticated
  using (true);

-- Only the host club's BOD can add/remove collaborating clubs (same ownership check as the
-- existing "events: bod insert" / "events: bod or coordinator update" policies).
create policy "event_collaborating_clubs: host bod insert"
  on public.event_collaborating_clubs for insert
  to authenticated
  with check (
    public.is_approved()
    and public.get_my_role() = 'bod'
    and exists (
      select 1 from public.events e
      where e.id = public.event_collaborating_clubs.event_id
        and e.host_club_id = public.get_my_club_id()
    )
  );

create policy "event_collaborating_clubs: host bod delete"
  on public.event_collaborating_clubs for delete
  to authenticated
  using (
    public.is_approved()
    and public.get_my_role() = 'bod'
    and exists (
      select 1 from public.events e
      where e.id = public.event_collaborating_clubs.event_id
        and e.host_club_id = public.get_my_club_id()
    )
  );

-- Helper: true if p_club_id is the event's host club or a collaborating club.
-- SECURITY DEFINER + fully-qualified names, matching the project's existing RLS helper pattern.
create or replace function public.event_involves_club(p_event_id uuid, p_club_id uuid)
returns boolean
language sql security definer stable
set search_path = ''
as $$
  select exists (
    select 1 from public.events e
    where e.id = p_event_id
      and (
        e.host_club_id = p_club_id
        or exists (
          select 1 from public.event_collaborating_clubs c
          where c.event_id = p_event_id and c.club_id = p_club_id
        )
      )
  );
$$;

-- Members of a collaborating club can see the event (additive to the existing
-- "events: member read" policy — Postgres ORs multiple permissive SELECT policies together).
create policy "events: collaborating club member read"
  on public.events for select
  to authenticated
  using (
    public.is_approved()
    and public.event_involves_club(public.events.id, public.get_my_club_id())
  );

-- A collaborating club's BOD (e.g. when also the assigned coordinator, or simply managing
-- their own club's involvement) can read/update registrations for the event, additive to the
-- existing host-club-only "registrations: bod read own club events" / "bod update own club
-- events" policies from migrations 000014 and 000019.
create policy "registrations: bod read event-involved club"
  on public.registrations for select
  to authenticated
  using (
    public.is_approved()
    and public.get_my_role() = 'bod'
    and public.event_involves_club(public.registrations.event_id, public.get_my_club_id())
  );

create policy "registrations: bod update event-involved club"
  on public.registrations for update
  to authenticated
  using (
    public.is_approved()
    and public.get_my_role() = 'bod'
    and public.event_involves_club(public.registrations.event_id, public.get_my_club_id())
  );
