-- ============================================================
-- FIX: Allow unauthenticated users to read clubs (needed for signup)
-- ============================================================

-- Drop the old policy that requires authentication
drop policy if exists "clubs: authenticated read" on clubs;

-- Create new policy allowing everyone (authenticated or not) to read clubs
create policy "clubs: public read"
  on clubs for select
  using (true);
