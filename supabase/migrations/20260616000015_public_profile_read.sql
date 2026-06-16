-- Allow all authenticated users to read basic profile info of approved users.
-- This is required so event cards can show coordinator name/email,
-- and coordinator queues can show registrant club/role details.
CREATE POLICY "Authenticated users can view approved profiles"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (approved = true);
