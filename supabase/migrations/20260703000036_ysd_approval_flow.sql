-- Scope Rotarian approvals:
--  * A Rotarian can only approve/deny another Rotarian sign-up from their OWN
--    Rotary club (previously any Rotarian could approve any Rotarian).
--  * A Rotarian can only approve/deny a Teacher Advisor sign-up if they are
--    the Youth Services Director (YSD) of the Rotary club that sponsors the
--    advisor's Interact/Rotaract club — falling back to any Rotarian in that
--    sponsoring club while no YSD has been assigned yet, so approvals aren't
--    blocked before a club appoints one.
drop policy if exists "profiles: rotarian approve advisor" on public.profiles;
drop policy if exists "profiles: rotarian approve" on public.profiles;
drop policy if exists "profiles: rotarian deny" on public.profiles;

create policy "profiles: rotarian approve same-club rotarian"
  on public.profiles for update
  to authenticated
  using (
    public.is_approved()
    and public.get_my_role() = 'rotarian'
    and role = 'rotarian'
    and club_id = public.get_my_club_id()
  )
  with check (
    public.is_approved()
    and public.get_my_role() = 'rotarian'
  );

create policy "profiles: rotarian deny same-club rotarian"
  on public.profiles for delete
  to authenticated
  using (
    public.is_approved()
    and public.get_my_role() = 'rotarian'
    and role = 'rotarian'
    and approved = false
    and club_id = public.get_my_club_id()
  );

create policy "profiles: rotarian approve advisor via ysd"
  on public.profiles for update
  to authenticated
  using (
    public.is_approved()
    and public.get_my_role() = 'rotarian'
    and role = 'advisor'
    and public.get_sponsor_rotary_club_id(club_id) = public.get_my_club_id()
    and (
      public.am_i_ysd()
      or not public.club_has_ysd(public.get_my_club_id())
    )
  )
  with check (
    public.is_approved()
    and public.get_my_role() = 'rotarian'
  );

create policy "profiles: rotarian deny advisor via ysd"
  on public.profiles for delete
  to authenticated
  using (
    public.is_approved()
    and public.get_my_role() = 'rotarian'
    and role = 'advisor'
    and approved = false
    and public.get_sponsor_rotary_club_id(club_id) = public.get_my_club_id()
    and (
      public.am_i_ysd()
      or not public.club_has_ysd(public.get_my_club_id())
    )
  );
