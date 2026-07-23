-- Elections now default closed: an ILTS organiser must explicitly open one
-- (via the toggle in IltsElection.tsx) rather than it being open the moment
-- an event/election day is created. Only affects the default for new rows —
-- existing events keep their current election_enabled value.
alter table public.ilts_events
  alter column election_enabled set default false;
