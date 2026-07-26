-- Separate the sign-up "Title" (Mr/Mrs/Ms/Doctor/Professor) from full_name.
--
-- Previously SignUp.tsx concatenated prefix + first + middle + last into a
-- single string and stored the whole thing as profiles.full_name (see
-- buildDisplayName() in SignUp.tsx before this migration). That meant editing
-- your name in ProfileCard.tsx also edited — and could corrupt — your title,
-- since the UI had no way to know part of the string wasn't really "name".
--
-- This migration adds a dedicated column so the title is stored (and later
-- editable) independently of the name itself. Existing rows keep whatever
-- they already have baked into full_name — this migration does not attempt
-- to split historical data, since the prefix words ("Mr", "Doctor", ...)
-- aren't reliably distinguishable from a first name after the fact. New
-- signups populate this column directly instead of concatenating.
--
-- Safe to re-run: add column if not exists / create or replace throughout.

alter table public.profiles
  add column if not exists prefix text;

comment on column public.profiles.prefix is
  'Optional title (Mr/Mrs/Ms/Doctor/Professor) selected at sign-up, stored separately from full_name. Null for accounts created before this column existed — those may still have the title baked into full_name itself.';

-- Recreate the signup trigger to also stamp prefix from auth metadata.
--
-- IMPORTANT: `create or replace function` replaces the WHOLE body, so every
-- concern this function has accumulated has to be repeated here. As of this
-- migration that's four:
--   1. role + approved defaults   (migration 000013)
--   2. the .edu email rejection   (migration 000057)
--   3. consent stamping           (migration 000062)
--   4. prefix stamping            (this migration)
-- Any future migration touching this function must carry all four forward.
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  _role public.user_role;
  _approved boolean;
  _consented boolean;
  _declared boolean;
begin
  -- (2) DB-level school/edu email block — migration 000057
  if new.email ~* '\.edu(\.[a-z]{2,})?$' then
    raise exception 'School/edu email addresses are not allowed. Please use a personal email address.';
  end if;

  _role := coalesce(
    (new.raw_user_meta_data->>'role')::public.user_role,
    'member'
  );

  _approved := _role = 'coordinator';

  _consented := coalesce(new.raw_user_meta_data->>'registration_consent', '') = 'true';
  _declared  := coalesce(new.raw_user_meta_data->>'declaration_accepted', '') = 'true';

  insert into public.profiles (
    id, email, full_name, prefix, club_id, role, approved,
    registration_consent_at, declaration_accepted_at, consent_version
  )
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    nullif(new.raw_user_meta_data->>'prefix', ''),
    nullif(new.raw_user_meta_data->>'club_id', '')::uuid,
    _role,
    _approved,
    case when _consented then now() end,
    case when _declared  then now() end,
    nullif(new.raw_user_meta_data->>'consent_version', '')
  );

  return new;
end;
$$;
