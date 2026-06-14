-- ============================================================
-- FIX: Allow authenticated sign-up users to create their profile row
-- ============================================================

-- Create a policy allowing profile inserts for authenticated users.
-- This is required because the auth sign-up trigger inserts into profiles.
create policy "profiles: authenticated insert"
  on profiles for insert
  to authenticated
  with check (true);
