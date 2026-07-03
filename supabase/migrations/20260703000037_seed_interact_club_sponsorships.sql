-- Seed club_sponsorships for all 26 Interact clubs -> their sponsoring Rotary club,
-- per the mapping supplied by the user. Rotaract club sponsorships are seeded in a
-- separate follow-up migration once that mapping is provided.
-- Guarded with NOT EXISTS (matching project convention) since club_name has no
-- unique constraint and this migration may be re-run.
insert into public.club_sponsorships (rotary_club_id, sponsored_club_id)
select rotary.id, interact.id
from (
  values
    ('Anglo-Chinese Junior College',                       'Rotary Club of Jurong Town'),
    ('Anglo-Chinese School (Independent)',                 'Rotary Club of Singapore'),
    ('Anglo-Chinese School (International)',                'Rotary Club of Changi'),
    ('Bukit Gombak EAGLES',                                'Rotary Club of Singapore'),
    ('Catholic Junior College',                            'Rotary Club of Singapore'),
    ('Dunman Secondary School',                            'Rotary Club of Marina City'),
    ('Evergreen Secondary School',                         'Rotary Club of Suntec City'),
    ('GIIS TOP TALK',                                      'Rotary Club of Novena'),
    ('Global Indian International School - Smart Campus',  'Rotary Club of Singapore'),
    ('Hwa Chong Institution',                              'Rotary Club of Singapore'),
    ('Jurong Pioneer Junior College',                      'Rotary Club of Jurong Town'),
    ('Lotus Bridge International Academy',                 'Rotary Club of Kampong Gelam'),
    ('Nanyang Junior College',                             'Rotary Club of Tanglin'),
    ('National Jr College',                                'Rotary Club of Singapore West'),
    ('NPS International School',                           'Rotary Club of Singapore Heartlands'),
    ('One World International School',                     'Rotary Club of Jurong Town'),
    ('Overseas Family School',                             'Rotary Club of Jurong Town'),
    ('Punggol Secondary School',                           'Rotary Club of Singapore Heartlands'),
    ('Raffles Institution',                                'Rotary Club of Singapore'),
    ('Sembawang',                                          'Rotary Club of Singapore'),
    ('Stamford American Interact Club',                    'Rotary Club of Pandan Valley'),
    ('St. Joseph''s Institution International',            'Rotary Club of Pandan Valley'),
    ('Tampines Meridian Junior College',                   'Rotary Club of Raffles City'),
    ('Tanjong Katong Girls'' School',                       'Rotary Club of Singapore'),
    ('Victoria Junior College',                            'Rotary Club of Singapore'),
    ('Yishun Junior College',                              'Rotary Club of Singapore East')
) as v(interact_name, rotary_name)
join public.clubs interact on interact.club_name = v.interact_name
join public.clubs rotary on rotary.club_name = v.rotary_name
where not exists (
  select 1 from public.club_sponsorships cs
  where cs.sponsored_club_id = interact.id
    and cs.rotary_club_id = rotary.id
);
