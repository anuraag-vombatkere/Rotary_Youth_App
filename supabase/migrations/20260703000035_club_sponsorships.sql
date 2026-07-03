-- Rotary clubs sponsor Interact/Rotaract clubs. This mapping drives which
-- Rotary club's Youth Services Director approves a school's Teacher Advisor
-- sign-ups (migration 000036). A separate table (rather than a column on
-- clubs) so a sponsored club could have more than one sponsor in future.
create table public.club_sponsorships (
  id                uuid primary key default uuid_generate_v4(),
  rotary_club_id    uuid not null references public.clubs(id) on delete cascade,
  sponsored_club_id uuid not null references public.clubs(id) on delete cascade,
  created_at        timestamptz not null default now()
);

alter table public.club_sponsorships enable row level security;

-- Read is open to any authenticated user — needed at approval-routing time
-- and isn't sensitive data.
create policy "club_sponsorships: authenticated read"
  on public.club_sponsorships for select
  to authenticated
  using (true);

-- Only Rotarians manage sponsorship assignments (club administration, per
-- the Rotarian/Super Admin "manages chapters" authority).
create policy "club_sponsorships: rotarian insert"
  on public.club_sponsorships for insert
  to authenticated
  with check (public.is_approved() and public.get_my_role() = 'rotarian');

create policy "club_sponsorships: rotarian update"
  on public.club_sponsorships for update
  to authenticated
  using (public.is_approved() and public.get_my_role() = 'rotarian')
  with check (public.is_approved() and public.get_my_role() = 'rotarian');

create policy "club_sponsorships: rotarian delete"
  on public.club_sponsorships for delete
  to authenticated
  using (public.is_approved() and public.get_my_role() = 'rotarian');

-- Helper: the Rotary club sponsoring a given Interact/Rotaract club (null if
-- unassigned). SECURITY DEFINER + fully-qualified names per project convention.
create or replace function public.get_sponsor_rotary_club_id(p_club_id uuid)
returns uuid
language sql security definer stable
set search_path = ''
as $$
  select rotary_club_id
  from public.club_sponsorships
  where sponsored_club_id = p_club_id
  limit 1;
$$;

-- Helper: does the given Rotary club already have an approved Youth Services
-- Director assigned? Used as a fallback so advisor approvals aren't blocked
-- indefinitely while a club hasn't appointed one yet.
create or replace function public.club_has_ysd(p_rotary_club_id uuid)
returns boolean
language sql security definer stable
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where club_id = p_rotary_club_id
      and role = 'rotarian'
      and approved = true
      and is_youth_services_director = true
  );
$$;

-- Helper: is the current user the Youth Services Director of their own club?
create or replace function public.am_i_ysd()
returns boolean
language sql security definer stable
set search_path = ''
as $$
  select coalesce(
    (select is_youth_services_director from public.profiles where id = auth.uid()),
    false
  );
$$;
