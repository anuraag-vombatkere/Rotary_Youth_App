-- Allow users to delete their own registrations (needed before profile delete)
CREATE POLICY "Users can delete own registrations"
  ON public.registrations FOR DELETE
  TO authenticated
  USING (volunteer_id = auth.uid());

-- Allow users to delete their own profile
CREATE POLICY "Users can delete own profile"
  ON public.profiles FOR DELETE
  TO authenticated
  USING (id = auth.uid());
