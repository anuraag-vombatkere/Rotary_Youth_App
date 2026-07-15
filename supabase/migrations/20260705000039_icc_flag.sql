-- ICC (Interact Coordinating Committee): a Singapore-wide team of interactors
-- who help manage all Interact clubs. Any Youth Services Director (YSD) may
-- designate any approved interactor/BOD/coordinator as ICC. Multiple profiles
-- can hold this flag simultaneously (unlike is_youth_services_director, which
-- is single-holder per Rotary club).
alter table public.profiles
  add column is_icc boolean not null default false;

-- Helper: is the current user ICC? Mirrors public.am_i_ysd().
create or replace function public.am_i_icc()
returns boolean
language sql security definer stable
set search_path = ''
as $$
  select coalesce((select is_icc from public.profiles where id = auth.uid()), false);
$$;

-- A Youth Services Director can assign/unassign the ICC flag on any approved
-- interactor, BOD member, or coordinator — not scoped to the YSD's own club,
-- since ICC is a Singapore-wide committee.
create policy "profiles: ysd manage icc flag"
  on public.profiles for update to authenticated
  using (
    public.is_approved()
    and public.get_my_role() = 'rotarian'
    and public.am_i_ysd()
    and role in ('member', 'bod', 'coordinator')
    and approved = true
  )
  with check (
    public.is_approved()
    and public.get_my_role() = 'rotarian'
    and public.am_i_ysd()
  );
