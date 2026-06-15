drop policy if exists "profiles: advisor approve bod" on public.profiles;
drop policy if exists "profiles: advisor deny bod" on public.profiles;

-- Advisors can approve (update) unapproved BOD profiles from their own club
create policy "profiles: advisor approve bod"
  on public.profiles for update to authenticated
  using (
    public.is_approved()
    and public.get_my_role() = 'advisor'
    and role = 'bod'
    and approved = false
    and club_id = public.get_my_club_id()
  )
  with check (
    public.is_approved()
    and public.get_my_role() = 'advisor'
  );

-- Advisors can deny (delete) unapproved BOD profiles from their own club
create policy "profiles: advisor deny bod"
  on public.profiles for delete to authenticated
  using (
    public.is_approved()
    and public.get_my_role() = 'advisor'
    and role = 'bod'
    and approved = false
    and club_id = public.get_my_club_id()
  );
