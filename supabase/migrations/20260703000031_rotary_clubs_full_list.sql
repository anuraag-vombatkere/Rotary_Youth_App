-- Complete the Rotary club list for Singapore.
-- 'Rotary Club of Singapore' and 'Rotary Club of Marina City' already exist (migrations 000008/000011);
-- this adds the remaining clubs. No unique constraint exists on club_name, so guard with NOT EXISTS
-- rather than ON CONFLICT to avoid duplicate rows if this migration is re-run.
insert into public.clubs (club_name, club_type)
select v.club_name, 'Rotary'::public.club_type
from (
  values
    ('Rotary Club of Changi'),
    ('Rotary Club of Suntec City'),
    ('Rotary Club of Novena'),
    ('Rotary Club of Kampong Gelam'),
    ('Rotary Club of Tanglin'),
    ('Rotary Club of Singapore West'),
    ('Rotary Club of Jurong Town'),
    ('Rotary Club of Singapore Heartlands'),
    ('Rotary Club of Pandan Valley'),
    ('Rotary Club of Raffles City'),
    ('Rotary Club of Singapore East')
) as v(club_name)
where not exists (
  select 1 from public.clubs c where c.club_name = v.club_name
);
