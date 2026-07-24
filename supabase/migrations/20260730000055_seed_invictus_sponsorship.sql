-- Seed the club_sponsorship for the new Invictus Interact club (migration 000054):
--   Invictus International School — Centrium Square  ->  Rotary Club of Singapore
-- Matches the convention of migration 000037: join on club_name, guarded with
-- NOT EXISTS since club_name has no unique constraint and this may be re-run.
insert into public.club_sponsorships (rotary_club_id, sponsored_club_id)
select rotary.id, interact.id
from public.clubs interact
join public.clubs rotary on rotary.club_name = 'Rotary Club of Singapore'
where interact.club_name = 'Invictus International School — Centrium Square'
  and not exists (
    select 1 from public.club_sponsorships cs
    where cs.sponsored_club_id = interact.id
      and cs.rotary_club_id = rotary.id
  );
