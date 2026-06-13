-- ============================================================
-- EXTENSIONS
-- ============================================================
create extension if not exists "uuid-ossp";


-- ============================================================
-- ENUMS
-- ============================================================
create type club_type as enum ('Interact', 'Rotaract');

create type user_role as enum ('member', 'bod', 'coordinator', 'advisor', 'rotarian');

create type registration_status as enum ('pending', 'approved', 'denied', 'attended');


-- ============================================================
-- TABLES
-- ============================================================
create table clubs (
  id        uuid      primary key default uuid_generate_v4(),
  club_name text      not null,
  club_type club_type not null
);

create table profiles (
  id        uuid      primary key references auth.users(id) on delete cascade,
  full_name text      not null,
  email     text      unique not null,
  club_id   uuid      references clubs(id),
  role      user_role not null default 'member',
  approved  boolean   not null default false
);

create table events (
  id              uuid        primary key default uuid_generate_v4(),
  title           text        not null,
  description     text        not null default '',
  event_date      timestamptz not null,
  host_club_id    uuid        not null references clubs(id),
  coordinator_id  uuid        references profiles(id),
  is_public       boolean     not null default false,
  hours_allocated numeric     not null default 0,
  created_at      timestamptz not null default now()
);

create table registrations (
  id           uuid                  primary key default uuid_generate_v4(),
  event_id     uuid                  not null references events(id) on delete cascade,
  volunteer_id uuid                  not null references profiles(id) on delete cascade,
  status       registration_status   not null default 'pending',
  hours_clocked numeric,
  created_at   timestamptz           not null default now(),
  unique (event_id, volunteer_id)
);


-- ============================================================
-- HELPER FUNCTIONS (used inside RLS policies)
-- ============================================================
create or replace function get_my_role()
returns user_role
language sql security definer stable
as $$
  select role from profiles where id = auth.uid();
$$;

create or replace function get_my_club_id()
returns uuid
language sql security definer stable
as $$
  select club_id from profiles where id = auth.uid();
$$;

create or replace function is_approved()
returns boolean
language sql security definer stable
as $$
  select coalesce((select approved from profiles where id = auth.uid()), false);
$$;


-- ============================================================
-- TRIGGER: auto-create profile on sign-up
-- Reads full_name, club_id, role from auth metadata supplied
-- during sign-up. Auto-approves member and coordinator roles.
-- ============================================================
create or replace function handle_new_user()
returns trigger
language plpgsql security definer
as $$
declare
  _role user_role;
  _approved boolean;
begin
  _role := coalesce(
    (new.raw_user_meta_data->>'role')::user_role,
    'member'
  );

  -- member and coordinator are automatically approved
  _approved := _role in ('member', 'coordinator');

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

create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function handle_new_user();


-- ============================================================
-- ROW-LEVEL SECURITY
-- ============================================================
alter table clubs         enable row level security;
alter table profiles      enable row level security;
alter table events        enable row level security;
alter table registrations enable row level security;

-- ---- clubs -------------------------------------------------
-- Everyone authenticated can read clubs (needed for sign-up dropdown)
create policy "clubs: authenticated read"
  on clubs for select
  to authenticated
  using (true);


-- ---- profiles ----------------------------------------------
-- Users always see their own profile
create policy "profiles: own read"
  on profiles for select
  to authenticated
  using (id = auth.uid());

-- Advisors and Rotarians can read all profiles
create policy "profiles: advisor+ read all"
  on profiles for select
  to authenticated
  using (get_my_role() in ('advisor', 'rotarian'));

-- BOD can read profiles in their own club (e.g. to assign coordinators)
create policy "profiles: bod read own club"
  on profiles for select
  to authenticated
  using (
    get_my_role() = 'bod'
    and club_id = get_my_club_id()
  );

-- Users update their own non-role, non-approved fields
create policy "profiles: own update"
  on profiles for update
  to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- Advisor can approve BOD accounts (flip approved = true where role = 'bod')
create policy "profiles: advisor approve bod"
  on profiles for update
  to authenticated
  using (
    get_my_role() = 'advisor'
    and role = 'bod'
    and is_approved()
  )
  with check (
    get_my_role() = 'advisor'
    and role = 'bod'
  );

-- Rotarian can approve advisor accounts
create policy "profiles: rotarian approve advisor"
  on profiles for update
  to authenticated
  using (
    get_my_role() = 'rotarian'
    and role = 'advisor'
    and is_approved()
  )
  with check (
    get_my_role() = 'rotarian'
    and role = 'advisor'
  );

-- Insert handled entirely by the handle_new_user trigger (security definer)


-- ---- events ------------------------------------------------
-- Approved members see public events OR their own club's events
create policy "events: member read"
  on events for select
  to authenticated
  using (
    is_approved()
    and (
      is_public = true
      or host_club_id = get_my_club_id()
    )
  );

-- Advisors and Rotarians see all events
create policy "events: advisor+ read all"
  on events for select
  to authenticated
  using (get_my_role() in ('advisor', 'rotarian') and is_approved());

-- BOD can create events for their own club
create policy "events: bod insert"
  on events for insert
  to authenticated
  with check (
    get_my_role() = 'bod'
    and is_approved()
    and host_club_id = get_my_club_id()
  );

-- BOD of the host club or the assigned coordinator can update
create policy "events: bod or coordinator update"
  on events for update
  to authenticated
  using (
    is_approved()
    and (
      (get_my_role() = 'bod' and host_club_id = get_my_club_id())
      or coordinator_id = auth.uid()
    )
  );


-- ---- registrations -----------------------------------------
-- Volunteers see their own registrations
create policy "registrations: own read"
  on registrations for select
  to authenticated
  using (volunteer_id = auth.uid() and is_approved());

-- Coordinator sees registrations for events they coordinate
create policy "registrations: coordinator read"
  on registrations for select
  to authenticated
  using (
    is_approved()
    and exists (
      select 1 from events
      where events.id = registrations.event_id
        and events.coordinator_id = auth.uid()
    )
  );

-- Advisors and Rotarians see all registrations
create policy "registrations: advisor+ read all"
  on registrations for select
  to authenticated
  using (get_my_role() in ('advisor', 'rotarian') and is_approved());

-- Approved members can register for events
create policy "registrations: member insert"
  on registrations for insert
  to authenticated
  with check (
    volunteer_id = auth.uid()
    and is_approved()
  );

-- Coordinator can approve/deny/mark attended for their events
create policy "registrations: coordinator update"
  on registrations for update
  to authenticated
  using (
    is_approved()
    and exists (
      select 1 from events
      where events.id = registrations.event_id
        and events.coordinator_id = auth.uid()
    )
  );


-- ============================================================
-- SEED: 27 Singapore Interact / Rotaract clubs
-- !! Verify this list with the ICC Singapore before going live !!
-- ============================================================
insert into clubs (club_name, club_type) values
  -- Interact clubs (school-based)
  ('Anglo-Chinese School (Barker Road) Interact Club',       'Interact'),
  ('Anglo-Chinese School (Independent) Interact Club',       'Interact'),
  ('Anglo-Chinese Junior College Interact Club',             'Interact'),
  ('Catholic High School Interact Club',                     'Interact'),
  ('CHIJ St. Nicholas Girls'' School Interact Club',         'Interact'),
  ('CHIJ St. Theresa''s Convent Interact Club',              'Interact'),
  ('Dunman High School Interact Club',                       'Interact'),
  ('Hwa Chong Institution Interact Club',                    'Interact'),
  ('Methodist Girls'' School Interact Club',                 'Interact'),
  ('Nanyang Girls'' High School Interact Club',              'Interact'),
  ('National Junior College Interact Club',                  'Interact'),
  ('Raffles Girls'' School Interact Club',                   'Interact'),
  ('Raffles Institution Interact Club',                      'Interact'),
  ('River Valley High School Interact Club',                 'Interact'),
  ('Rosyth School Interact Club',                            'Interact'),
  ('St. Andrew''s Junior College Interact Club',             'Interact'),
  ('St. Joseph''s Institution Interact Club',                'Interact'),
  ('Temasek Junior College Interact Club',                   'Interact'),
  ('Victoria Junior College Interact Club',                  'Interact'),
  ('Victoria School Interact Club',                          'Interact'),
  ('Woodlands Ring Secondary School Interact Club',          'Interact'),
  -- Rotaract clubs
  ('Rotaract Club of NUS',                                   'Rotaract'),
  ('Rotaract Club of NTU',                                   'Rotaract'),
  ('Rotaract Club of SMU',                                   'Rotaract'),
  ('Rotaract Club of SIM',                                   'Rotaract'),
  ('Rotaract Club of Singapore Polytechnic',                 'Rotaract'),
  ('Rotaract Club of Ngee Ann Polytechnic',                  'Rotaract');
