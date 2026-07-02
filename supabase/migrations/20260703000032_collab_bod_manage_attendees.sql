-- Extend Manage Attendees access to collaborating clubs' BOD, not just the host club's BOD.
-- Read/update rights already exist via "registrations: bod read/update event-involved club"
-- (migration 000029) and BOD-hours insert via "registrations: manage bod attendance"
-- (migration 000030). The one gap is DELETE — approving a cancellation request removes the
-- registration row — which migration 000022's "coordinator bod can delete registrations"
-- policy only granted to the host club's BOD.
create policy "registrations: bod delete event-involved club"
  on public.registrations for delete
  to authenticated
  using (
    public.is_approved()
    and public.get_my_role() = 'bod'
    and public.event_involves_club(public.registrations.event_id, public.get_my_club_id())
  );
