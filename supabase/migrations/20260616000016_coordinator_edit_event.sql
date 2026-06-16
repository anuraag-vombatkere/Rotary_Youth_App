-- Allow the assigned coordinator to update events they are assigned to.
-- Coordinator can edit all fields but cannot reassign coordinator_id to someone else.
CREATE POLICY "Coordinator can update their assigned events"
  ON public.events
  FOR UPDATE
  TO authenticated
  USING (coordinator_id = auth.uid())
  WITH CHECK (coordinator_id = auth.uid());
