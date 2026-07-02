-- BOD volunteer hours: lets the event's assigned coordinator or a host/collaborating club's BOD
-- create a registration row on behalf of a BOD member (of a host/collaborating club) so their
-- attendance/hours can be logged without that BOD member registering themselves. Once the row
-- exists, the existing "registrations: coordinator update" / "registrations: bod update own club
-- events" / "registrations: bod update event-involved club" policies already cover updates.

-- Mirrors the existing get_club_id_for_user() SECURITY DEFINER pattern (migration 000021) to
-- avoid any RLS recursion when checking the target volunteer's role from inside this policy.
create or replace function public.get_role_for_user(user_id uuid)
returns public.user_role
language sql security definer stable
set search_path = ''
as $$
  select role from public.profiles where id = user_id;
$$;

create policy "registrations: manage bod attendance"
  on public.registrations for insert
  to authenticated
  with check (
    public.is_approved()
    and public.get_role_for_user(public.registrations.volunteer_id) = 'bod'
    and public.event_involves_club(
      public.registrations.event_id,
      public.get_club_id_for_user(public.registrations.volunteer_id)
    )
    and exists (
      select 1 from public.events e
      where e.id = public.registrations.event_id
        and (
          e.coordinator_id = auth.uid()
          or (
            public.get_my_role() = 'bod'
            and public.event_involves_club(e.id, public.get_my_club_id())
          )
        )
    )
  );
