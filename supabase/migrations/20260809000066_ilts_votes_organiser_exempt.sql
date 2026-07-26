-- Re-adds the ILTS-organiser exemption to voting that migration 000052
-- dropped. Organisers run the election and are trusted to vote without
-- needing to also be assigned as their school's delegate voter; 000052's
-- narrowing turned out to be unwanted for organisers who aren't also
-- Rotarians. Rotarians remain exempt as before.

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
      or public.am_i_ilts_organiser()
      or exists (
        select 1 from public.ilts_election_roles r
        where r.id = ilts_votes.role_id
          and public.am_i_assigned_voter(r.ilts_event_id)
      )
    )
  );
