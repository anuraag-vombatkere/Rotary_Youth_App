-- Allow the assigned coordinator to delete events they are assigned to.
CREATE POLICY "Coordinator can delete their assigned events"
  ON public.events
  FOR DELETE
  TO authenticated
  USING (coordinator_id = auth.uid());
