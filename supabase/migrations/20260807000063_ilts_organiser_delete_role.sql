-- Lets an ILTS organiser delete an election role (e.g. "President", "VP"),
-- not just any Rotarian. Previously only "ilts_election_roles: rotarian
-- delete" (migration 000042) existed, so an organiser who wasn't also a
-- Rotarian had no way to remove a role they'd added by mistake.
--
-- Deleting a role cascades (on delete cascade, migration 000042) to that
-- role's candidates and votes.

drop policy if exists "ilts_election_roles: organiser delete" on public.ilts_election_roles;

create policy "ilts_election_roles: organiser delete"
  on public.ilts_election_roles for delete to authenticated
  using (public.is_approved() and public.am_i_ilts_organiser());
