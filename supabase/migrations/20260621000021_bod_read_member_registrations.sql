-- Allow BOD to read registrations where the volunteer belongs to their club.
-- This is required for ClubStats to correctly attribute hours to the volunteer's
-- club rather than the hosting club — a BOD member querying their club's member
-- hours may need to read registrations for events hosted by OTHER clubs.
create policy "registrations: bod read own club members"
  on public.registrations for select
  to authenticated
  using (
    public.is_approved()
    and public.get_my_role() = 'bod'
    and exists (
      select 1 from public.profiles p
      where p.id = public.registrations.volunteer_id
        and p.club_id = public.get_my_club_id()
    )
  );
