-- ILTS registration is open to everyone approved (interactors, BOD, coordinators,
-- Teacher Advisors, Rotarians), not just youth roles — replaces the narrower
-- self-register policy from migration 000040.
drop policy if exists "ilts_registrations: self register" on public.ilts_registrations;

create policy "ilts_registrations: self register"
  on public.ilts_registrations for insert to authenticated
  with check (
    volunteer_id = auth.uid()
    and public.is_approved()
  );
