-- Bugfix: a candidate denied for one election role could never nominate for
-- ANY role again, including the correct one, because the "one candidacy per
-- election" check added by migration 000044 counted candidacy rows of every
-- status -- pending, approved, AND denied. A common real-world case is
-- self-nominating for the wrong role by mistake; once an organiser denies
-- it, the candidate is permanently locked out of that election.
--
-- Fix: exclude denied rows from the one-candidacy-per-election check, so a
-- denial only blocks re-running for that SAME role (still guarded by the
-- unique (role_id, candidate_id) constraint), not every other role in the
-- election. Also add a self-delete policy scoped to the candidate's own
-- denied rows, so they can clear a denied candidacy and re-nominate for that
-- same role too if that's what they meant to run for.

drop policy if exists "ilts_candidates: self nominate" on public.ilts_candidates;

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
        and c2.status <> 'denied'
    )
  );

create policy "ilts_candidates: self delete denied"
  on public.ilts_candidates for delete to authenticated
  using (candidate_id = auth.uid() and status = 'denied');
