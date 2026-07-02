-- Let the event's assigned coordinator also be allocated volunteer hours: marked present/absent
-- on the day of the event with check-in/check-out times, same as the BOD-hours flow. The
-- coordinator may not be BOD (they're picked from member/BOD of the host + collaborating clubs),
-- so migration 000030's "manage bod attendance" policy (which requires role = 'bod') doesn't
-- cover them — this is a parallel, additive INSERT policy keyed on coordinator_id instead of role.
-- Either the coordinator themselves or a host/collaborating club's BOD can create the row; once
-- it exists, the existing "registrations: coordinator update" / "bod update event-involved club"
-- policies already cover further edits.
create policy "registrations: manage coordinator attendance"
  on public.registrations for insert
  to authenticated
  with check (
    public.is_approved()
    and exists (
      select 1 from public.events e
      where e.id = public.registrations.event_id
        and e.coordinator_id = public.registrations.volunteer_id
        and (
          e.coordinator_id = auth.uid()
          or (
            public.get_my_role() = 'bod'
            and public.event_involves_club(e.id, public.get_my_club_id())
          )
        )
    )
  );
