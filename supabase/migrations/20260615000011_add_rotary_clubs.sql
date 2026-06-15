-- Add missing Rotary club
INSERT INTO public.clubs (club_name, club_type)
VALUES
  ('Rotary Club of Marina City', 'Rotary')
ON CONFLICT DO NOTHING;
