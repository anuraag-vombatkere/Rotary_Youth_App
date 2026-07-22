-- Restricts the election_enabled on/off toggle (and ilts_events updates in
-- general) to ILTS organisers only. Migration 000045 let any Rotarian update
-- ilts_events so they could flip election_enabled; that's now too broad —
-- only people with is_ilts_organiser = true should be able to open/close an
-- election. Organisers already have full update rights via the
-- "ilts_events: ilts organiser update" policy, so this just drops the
-- Rotarian-wide grant.
drop policy if exists "ilts_events: rotarian update" on public.ilts_events;
