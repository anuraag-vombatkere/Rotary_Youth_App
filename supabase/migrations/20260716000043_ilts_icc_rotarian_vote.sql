-- ICC and Rotarians can vote in the ICC election regardless of whether they
-- were marked present on any day of ILTS — replaces the attendance-only
-- self-cast policy from migration 000042.
drop policy if exists "ilts_votes: self cast" on public.ilts_votes;

create policy "ilts_votes: self cast"
  on public.ilts_votes for insert to authenticated
  with check (
    voter_id = auth.uid()
    and public.is_approved()
    and (
      public.am_i_icc()
      or public.get_my_role() = 'rotarian'
      or exists (
        select 1 from public.ilts_attendance a
        join public.ilts_election_roles r on r.id = role_id
        where a.ilts_event_id = r.ilts_event_id
          and a.volunteer_id = auth.uid()
          and a.status = 'present'
      )
    )
  );
