-- A member can only run for one position in a given ILTS election, and can't
-- switch positions afterward. Replaces the self-nominate policy from
-- migration 000042 (which only prevented duplicate rows for the *same* role)
-- and drops the self-withdraw policy entirely (candidacy is now immutable
-- once cast).
drop policy if exists "ilts_candidates: self nominate" on public.ilts_candidates;
drop policy if exists "ilts_candidates: self withdraw" on public.ilts_candidates;

create policy "ilts_candidates: self nominate"
  on public.ilts_candidates for insert to authenticated
  with check (
    candidate_id = auth.uid()
    and public.is_approved()
    and public.get_my_role() in ('member', 'bod', 'coordinator')
    and exists (
      select 1 from public.ilts_attendance a
      join public.ilts_election_roles r on r.id = role_id
      where a.ilts_event_id = r.ilts_event_id
        and a.volunteer_id = auth.uid()
        and a.status = 'present'
    )
    and not exists (
      select 1 from public.ilts_candidates c2
      join public.ilts_election_roles r2 on r2.id = c2.role_id
      join public.ilts_election_roles r3 on r3.id = role_id
      where c2.candidate_id = auth.uid()
        and r2.ilts_event_id = r3.ilts_event_id
    )
  );
