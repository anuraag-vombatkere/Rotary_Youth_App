-- ============================================================
-- Let any approved Rotarian (which includes super admins, since
-- is_super_admin is a flag on top of the rotarian role) delete any
-- profile from the Audit Log — not just pending signups, which is
-- all the existing approval-chain delete policies cover.
-- ============================================================

create policy "profiles: rotarian delete any"
on public.profiles
for delete
using (
  public.get_my_role() = 'rotarian'::public.user_role
  and public.is_approved()
);
