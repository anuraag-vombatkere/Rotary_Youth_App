-- Narrows the "ilts_votes: self cast" policy from migration 000051 — ILTS
-- organisers are no longer exempt from the voter-assignment requirement.
-- Only Rotarians can vote without being assigned as their school's voter;
-- interactors and rotaractors (including ones who are also ILTS organisers)
-- must be the assigned voter for that event to cast a vote.
drop policy if exists "ilts_votes: self cast" on public.ilts_votes;
create policy "ilts_votes: self cast"
  on public.ilts_votes for insert to authenticated
  with check (
    voter_id = auth.uid()
    and public.is_approved()
    and exists (
      select 1 from public.ilts_candidates c
      where c.id = candidate_id
        and c.status = 'approved'
    )
    and (
      public.get_my_role() = 'rotarian'
      or exists (
        select 1 from public.ilts_election_roles r
        where r.id = role_id
          and public.am_i_assigned_voter(r.ilts_event_id)
      )
    )
  );
