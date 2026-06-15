-- Registration control fields on events
alter table public.events
  add column if not exists registration_open boolean not null default false,
  add column if not exists registration_deadline timestamptz;

-- Volunteer check-in / check-out time tracking on registrations
alter table public.registrations
  add column if not exists checkin_time timestamptz,
  add column if not exists checkout_time timestamptz;

-- Coordinators can read profiles of volunteers registered for their events
-- (needed for the coordinator queue to display volunteer names)
create policy "profiles: coordinator read registrants"
  on public.profiles
  for select
  to authenticated
  using (
    public.is_approved()
    and exists (
      select 1
      from public.registrations r
      join public.events e on e.id = r.event_id
      where r.volunteer_id = public.profiles.id
        and e.coordinator_id = auth.uid()
    )
  );
