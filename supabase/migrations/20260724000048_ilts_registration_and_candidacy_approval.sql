-- Adds an approval gate to two self-service ILTS actions:
--
-- 1. ilts_registrations: signing up for ILTS no longer immediately puts you
--    on the attendance roster — an ILTS organiser (or YSD) must approve the
--    registration first. `approved` defaults to false. The existing
--    "ilts_registrations: organiser ysd mark attendance" policy (migration
--    000045) already lets organisers/YSD update arbitrary columns, so no new
--    update policy is needed to approve one — but a delete policy is added
--    so they can reject (remove) a pending registration outright.
--
-- 2. ilts_candidates: self-nominating for an election role no longer
--    immediately appears on the ballot — an ILTS organiser must approve the
--    candidacy first. `status` defaults to 'pending'; only 'approved'
--    candidates are eligible to receive votes (enforced in ilts_votes RLS
--    below) and are shown to voters client-side.

alter table public.ilts_registrations
  add column approved boolean not null default false;

alter table public.ilts_candidates
  add column status text not null default 'pending' check (status in ('pending', 'approved', 'denied'));

create policy "ilts_registrations: organiser ysd delete"
  on public.ilts_registrations for delete to authenticated
  using (public.am_i_ilts_organiser() or public.am_i_ysd());

create policy "ilts_candidates: organiser review"
  on public.ilts_candidates for update to authenticated
  using (public.am_i_ilts_organiser())
  with check (public.am_i_ilts_organiser());

-- Only approved candidates can receive votes.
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
      public.am_i_ilts_organiser()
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
