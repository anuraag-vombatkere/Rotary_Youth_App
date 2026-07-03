-- Youth Services Director (YSD): a designated Rotarian within a Rotary club who
-- is responsible for approving Teacher Advisor sign-ups for the Interact/Rotaract
-- clubs sponsored by their Rotary club (see migrations 000035/000036).
alter table public.profiles
  add column is_youth_services_director boolean not null default false;
