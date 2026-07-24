-- ============================================================
-- Block school/edu email addresses at the DB level.
--
-- The "no school email" rule (src/lib/emailValidation.ts,
-- supabase/functions/send-signup-otp) only ran client-side and in
-- the pre-signup OTP edge function — neither runs on the actual
-- account-creation path (supabase.auth.signUp, via the public anon
-- key), so anyone bypassing the normal sign-up form's OTP step
-- could still register with an .edu / .edu.<cc> address (e.g.
-- lotusbridge.edu.sg). Enforcing it here, inside handle_new_user(),
-- closes that gap regardless of how auth.signUp() is invoked.
-- ============================================================

create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  _role public.user_role;
  _approved boolean;
begin
  if new.email ~* '\.edu(\.[a-z]{2,})?$' then
    raise exception 'School/edu email addresses are not allowed. Please use a personal email address.';
  end if;

  _role := coalesce(
    (new.raw_user_meta_data->>'role')::public.user_role,
    'member'
  );

  _approved := _role = 'coordinator';

  insert into public.profiles (id, email, full_name, club_id, role, approved)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    nullif(new.raw_user_meta_data->>'club_id', '')::uuid,
    _role,
    _approved
  );

  return new;
end;
$$;
