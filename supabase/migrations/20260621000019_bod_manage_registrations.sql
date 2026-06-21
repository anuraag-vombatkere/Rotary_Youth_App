-- BOD can update registrations for events hosted by their own club
-- (approve/deny applicants, mark attendance, log hours)
create policy "registrations: bod update own club events"
  on public.registrations for update
  to authenticated
  using (
    public.is_approved()
    and public.get_my_role() = 'bod'
    and exists (
      select 1 from public.events
      where public.events.id = public.registrations.event_id
        and public.events.host_club_id = public.get_my_club_id()
    )
  );
