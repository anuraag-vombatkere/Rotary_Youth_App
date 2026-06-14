-- ============================================================
-- FIX: Recreate handle_new_user with explicit search_path
-- Supabase requires security definer functions to declare
-- search_path so enum types and tables resolve correctly.
-- ============================================================

create or replace function handle_new_user()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  _role      public.user_role;
  _approved  boolean;
begin
  _role := coalesce(
    (new.raw_user_meta_data->>'role')::public.user_role,
    'member'::public.user_role
  );

  _approved := _role in (
    'member'::public.user_role,
    'coordinator'::public.user_role
  );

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

-- Also fix helper functions for the same reason
create or replace function get_my_role()
returns public.user_role
language sql security definer set search_path = '' stable
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function get_my_club_id()
returns uuid
language sql security definer set search_path = '' stable
as $$
  select club_id from public.profiles where id = auth.uid();
$$;

create or replace function is_approved()
returns boolean
language sql security definer set search_path = '' stable
as $$
  select coalesce((select approved from public.profiles where id = auth.uid()), false);
$$;
