-- BOD of the host club can delete their own club's events
create policy "events: bod delete"
  on public.events
  for delete
  to authenticated
  using (
    public.is_approved()
    and public.get_my_role() = 'bod'
    and host_club_id = public.get_my_club_id()
  );
