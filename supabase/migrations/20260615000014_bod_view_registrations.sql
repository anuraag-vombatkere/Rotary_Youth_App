-- BOD can read registrations for events hosted by their club
create policy "registrations: bod read own club events"
  on public.registrations
  for select
  to authenticated
  using (
    public.is_approved()
    and public.get_my_role() = 'bod'
    and exists (
      select 1 from public.events e
      where e.id = public.registrations.event_id
        and e.host_club_id = public.get_my_club_id()
    )
  );

-- BOD can read profiles of volunteers registered for their club's events
-- (needed to show name, email, school in the registrations list)
create policy "profiles: bod read event registrants"
  on public.profiles
  for select
  to authenticated
  using (
    public.is_approved()
    and public.get_my_role() = 'bod'
    and exists (
      select 1
      from public.registrations r
      join public.events e on e.id = r.event_id
      where r.volunteer_id = public.profiles.id
        and e.host_club_id = public.get_my_club_id()
    )
  );
