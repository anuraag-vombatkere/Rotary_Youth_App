-- ============================================================
-- UPDATE: Replace all clubs with the new 20 Interact clubs
-- ============================================================

-- Clear existing clubs
delete from clubs;

-- Insert new clubs
insert into clubs (club_name, club_type) values
  ('Anglo-Chinese Junior College', 'Interact'),
  ('Anglo-Chinese School (Independent)', 'Interact'),
  ('Bukit Gombak EAGLES Interact Club', 'Interact'),
  ('Catholic Junior College', 'Interact'),
  ('Duman Secondary', 'Interact'),
  ('Evergreen Secondary', 'Interact'),
  ('Global Indian International School', 'Interact'),
  ('Hwa Chong Institution', 'Interact'),
  ('Interact Club of Sembawang', 'Interact'),
  ('Jurong Pioneer Junior College', 'Interact'),
  ('Nanyang Junior College', 'Interact'),
  ('National Junior College', 'Interact'),
  ('NPS International School', 'Interact'),
  ('Punggol Secondary School', 'Interact'),
  ('Raffles Institution', 'Interact'),
  ('Tampines Meridian Junior College', 'Interact'),
  ('Tanjong Katong Girls'' School', 'Interact'),
  ('Lotus Bridge International School', 'Interact'),
  ('Stamford American Interact Club', 'Interact'),
  ('Victoria Junior College', 'Interact');
