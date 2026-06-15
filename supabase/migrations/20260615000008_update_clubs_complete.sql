-- Add Rotary to the club_type enum (run this statement first if inside a transaction)
ALTER TYPE public.club_type ADD VALUE IF NOT EXISTS 'Rotary';

-- Replace all clubs with the complete list from CLAUDE.md
-- NOTE: this will break club_id FKs on any existing test profiles — re-register test accounts after running
DELETE FROM public.clubs;

INSERT INTO public.clubs (club_name, club_type) VALUES
  -- Interact Clubs (26)
  ('Anglo-Chinese Junior College',              'Interact'),
  ('Anglo-Chinese School (Independent)',        'Interact'),
  ('Anglo-Chinese School (International)',      'Interact'),
  ('Bukit Gombak EAGLES',                      'Interact'),
  ('Catholic Junior College',                  'Interact'),
  ('Dunman Secondary School',                  'Interact'),
  ('Evergreen Secondary School',               'Interact'),
  ('GIIS TOP TALK',                            'Interact'),
  ('Global Indian International School - Smart Campus', 'Interact'),
  ('Hwa Chong Institution',                    'Interact'),
  ('Jurong Pioneer Junior College',            'Interact'),
  ('Lotus Bridge International School',        'Interact'),
  ('Nanyang Junior College',                   'Interact'),
  ('National Jr College',                      'Interact'),
  ('NPS International School',                 'Interact'),
  ('One World International School',           'Interact'),
  ('Overseas Family School',                   'Interact'),
  ('Punggol Secondary School',                 'Interact'),
  ('Raffles Institution',                      'Interact'),
  ('Sembawang',                                'Interact'),
  ('Stamford American Interact Club',          'Interact'),
  ('St. Joseph''s Institution International',  'Interact'),
  ('Tampines Meridian Junior College',         'Interact'),
  ('Tanjong Katong Girls'' School',            'Interact'),
  ('Victoria Junior College',                  'Interact'),
  ('Yishun Junior College',                    'Interact'),
  -- Rotaract Clubs (3)
  ('Rotaract Club of Singapore',               'Rotaract'),
  ('Rotaract Club of Singapore City',          'Rotaract'),
  ('Rotaract Club of Bukit Gombak',            'Rotaract'),
  -- Rotary Clubs (2)
  ('Rotary Club of Singapore',                 'Rotary'),
  ('Rotary Club of Marina City',               'Rotary');
