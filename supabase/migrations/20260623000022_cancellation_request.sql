-- STEP 1: Run this ALTER TYPE statement alone first (enum additions must be committed
-- separately in PostgreSQL before they can be referenced in the same transaction).
ALTER TYPE public.registration_status ADD VALUE 'cancellation_requested';

-- STEP 2: After Step 1 is committed, run the remainder of this file.

-- Store the member's stated reason when they request a cancellation.
ALTER TABLE public.registrations
  ADD COLUMN IF NOT EXISTS cancellation_reason TEXT;

-- Members may flip their own approved registration to cancellation_requested.
-- USING restricts which rows are eligible (old status = approved, own row).
-- WITH CHECK restricts the new state (must become cancellation_requested).
CREATE POLICY "members can request cancellation"
  ON public.registrations
  FOR UPDATE
  USING (
    volunteer_id = auth.uid()
    AND status = 'approved'
  )
  WITH CHECK (
    volunteer_id = auth.uid()
    AND status = 'cancellation_requested'
  );

-- Coordinators and BOD of the host club may delete registrations so they can
-- remove a volunteer once a cancellation request has been approved.
-- Uses SECURITY DEFINER helpers to avoid infinite RLS recursion on profiles.
CREATE POLICY "coordinator bod can delete registrations"
  ON public.registrations
  FOR DELETE
  USING (
    event_id IN (
      SELECT e.id
      FROM public.events e
      WHERE e.coordinator_id = auth.uid()
         OR (
           e.host_club_id = public.get_my_club_id()
           AND public.get_my_role() IN ('bod', 'advisor', 'rotarian')
         )
    )
  );
