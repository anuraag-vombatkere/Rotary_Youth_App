-- BOD can promote an approved member to BOD within their own club
-- (mirrors advisor's "profiles: advisor manage club members" policy, scoped to BOD)
create policy "profiles: bod promote member"
  on public.profiles for update to authenticated
  using (
    public.is_approved()
    and public.get_my_role() = 'bod'
    and role = 'member'
    and approved = true
    and club_id = public.get_my_club_id()
  )
  with check (
    public.is_approved()
    and public.get_my_role() = 'bod'
  );
