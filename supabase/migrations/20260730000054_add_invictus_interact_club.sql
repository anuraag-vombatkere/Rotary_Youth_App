-- Adds a new Interact club: Invictus International School — Centrium Square.
-- Guarded with NOT EXISTS (matching project convention) since club_name has no unique constraint
-- and this migration may be re-run.
insert into public.clubs (club_name, club_type)
select 'Invictus International School — Centrium Square', 'Interact'
where not exists (
  select 1 from public.clubs
  where club_name = 'Invictus International School — Centrium Square'
);
