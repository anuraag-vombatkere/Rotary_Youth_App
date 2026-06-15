-- Members now require advisor/BOD approval (only coordinator is auto-approved)
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  _role public.user_role;
  _approved boolean;
begin
  _role := coalesce(
    (new.raw_user_meta_data->>'role')::public.user_role,
    'member'
  );

  _approved := _role = 'coordinator';

  insert into public.profiles (id, email, full_name, club_id, role, approved)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    nullif(new.raw_user_meta_data->>'club_id', '')::uuid,
    _role,
    _approved
  );

  return new;
end;
$$;

-- Replace narrow advisor-approve-bod policy with a broader one covering
-- approve pending members, approve pending BOD, and promote member → BOD
drop policy if exists "profiles: advisor approve bod" on public.profiles;
drop policy if exists "profiles: advisor deny bod" on public.profiles;

create policy "profiles: advisor manage club members"
  on public.profiles for update to authenticated
  using (
    public.is_approved()
    and public.get_my_role() = 'advisor'
    and club_id = public.get_my_club_id()
    and role in ('member', 'bod')
  )
  with check (
    public.is_approved()
    and public.get_my_role() = 'advisor'
  );

create policy "profiles: advisor deny club members"
  on public.profiles for delete to authenticated
  using (
    public.is_approved()
    and public.get_my_role() = 'advisor'
    and club_id = public.get_my_club_id()
    and role in ('member', 'bod')
    and approved = false
  );

-- BOD can approve (update) unapproved members from their own club
create policy "profiles: bod approve member"
  on public.profiles for update to authenticated
  using (
    public.is_approved()
    and public.get_my_role() = 'bod'
    and role = 'member'
    and approved = false
    and club_id = public.get_my_club_id()
  )
  with check (
    public.is_approved()
    and public.get_my_role() = 'bod'
  );

-- BOD can deny (delete) unapproved members from their own club
create policy "profiles: bod deny member"
  on public.profiles for delete to authenticated
  using (
    public.is_approved()
    and public.get_my_role() = 'bod'
    and role = 'member'
    and approved = false
    and club_id = public.get_my_club_id()
  );
