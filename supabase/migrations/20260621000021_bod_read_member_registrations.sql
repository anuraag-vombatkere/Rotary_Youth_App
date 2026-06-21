-- Helper that looks up club_id for any user bypassing RLS (avoids cross-table RLS recursion)
CREATE OR REPLACE FUNCTION public.get_club_id_for_user(user_id uuid)
RETURNS uuid
LANGUAGE sql SECURITY DEFINER SET search_path = '' STABLE
AS $$
  SELECT club_id FROM public.profiles WHERE id = user_id;
$$;

-- Allow BOD to read registrations where the volunteer belongs to their club.
-- Uses get_club_id_for_user() (SECURITY DEFINER) instead of a direct profiles subquery
-- to avoid the cycle: profiles RLS → registrations → profiles RLS → ∞
CREATE POLICY "registrations: bod read own club members"
  ON public.registrations FOR SELECT
  TO authenticated
  USING (
    public.is_approved()
    AND public.get_my_role() = 'bod'
    AND public.get_club_id_for_user(volunteer_id) = public.get_my_club_id()
  );
