-- The profiles_enforce_ysd_assignment trigger (migration 000047) blocks any
-- is_youth_services_director change unless the actor is that club's current
-- YSD (or the club has none yet). That predates the super admin flag
-- (migration 000056) and the full platform bypass (migration 000060), so a
-- super admin still couldn't reassign YSD for a club they don't run or
-- aren't already YSD of, even though every other table now lets them do
-- anything. Adds a super admin escape hatch, checked first.

create or replace function public.enforce_ysd_assignment()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if new.is_youth_services_director is distinct from old.is_youth_services_director then
    if public.am_i_super_admin() then
      return new;
    end if;
    if public.get_my_role() <> 'rotarian' then
      raise exception 'Only Rotarians can change the Youth Services Director flag';
    end if;
    if old.role <> 'rotarian' then
      raise exception 'The Youth Services Director flag only applies to Rotarians';
    end if;
    if old.club_id is distinct from public.get_my_club_id() then
      raise exception 'You can only change the Youth Services Director for your own club';
    end if;
    if not (public.am_i_ysd() or not public.club_has_ysd(public.get_my_club_id())) then
      raise exception 'Only the current Youth Services Director can reassign this role';
    end if;
  end if;
  return new;
end;
$$;
