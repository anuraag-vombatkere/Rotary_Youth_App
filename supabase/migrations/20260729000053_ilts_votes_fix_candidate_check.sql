-- Fixes a bug present since migration 000048: inside the "ilts_votes: self
-- cast" policy's EXISTS subquery, the bare identifier `candidate_id` was
-- ambiguous between the outer ilts_votes row and ilts_candidates' own
-- candidate_id column (a profiles.id, unrelated to ilts_candidates.id).
-- Postgres silently resolved it to the inner column, so the check compiled
-- to "c.id = c.candidate_id" — comparing a row's own primary key to its
-- own candidate_id, which is never true for real data. This made the
-- "candidate must be approved" condition always false, so no vote could
-- ever be cast. Fix: qualify the outer column explicitly.
drop policy if exists "ilts_votes: self cast" on public.ilts_votes;
create policy "ilts_votes: self cast"
  on public.ilts_votes for insert to authenticated
  with check (
    voter_id = auth.uid()
    and public.is_approved()
    and exists (
      select 1 from public.ilts_candidates c
      where c.id = ilts_votes.candidate_id
        and c.status = 'approved'
    )
    and (
      public.get_my_role() = 'rotarian'
      or exists (
        select 1 from public.ilts_election_roles r
        where r.id = ilts_votes.role_id
          and public.am_i_assigned_voter(r.ilts_event_id)
      )
    )
  );
