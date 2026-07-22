-- Restricts who can flip `profiles.is_youth_services_director`. The existing
-- "profiles: rotarian approve same-club rotarian" policy (migration 000036)
-- has a USING clause that doesn't check `approved`, so in practice it let
-- ANY approved Rotarian update ANY field — including
-- is_youth_services_director — on any same-club Rotarian's row, not just
-- approve pending sign-ups as intended. RLS policies can't restrict a single
-- column, so this closes the loophole with a trigger instead: only the
-- club's current YSD can reassign the flag, except when the club has no YSD
-- yet (bootstrap), in which case any Rotarian in that club may assign the
-- first one.
create or replace function public.enforce_ysd_assignment()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if new.is_youth_services_director is distinct from old.is_youth_services_director then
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

drop trigger if exists profiles_enforce_ysd_assignment on public.profiles;

create trigger profiles_enforce_ysd_assignment
  before update on public.profiles
  for each row
  execute function public.enforce_ysd_assignment();
