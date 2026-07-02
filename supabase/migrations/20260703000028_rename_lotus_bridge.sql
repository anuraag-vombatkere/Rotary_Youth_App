-- Rename sponsored club: "Lotus Bridge International School" -> "Lotus Bridge International Academy"
update public.clubs
set club_name = 'Lotus Bridge International Academy'
where club_name = 'Lotus Bridge International School';
