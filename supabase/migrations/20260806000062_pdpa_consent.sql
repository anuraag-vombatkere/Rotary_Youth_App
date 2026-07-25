-- PDPA consent audit trail.
--
-- Sign-up gates on two separate checklists (see src/components/signup/ConsentChecklist.tsx):
--   1. Registration Consent  — ticked on the sign-up form, before the verification email is sent
--   2. Declaration           — ticked after email verification, immediately before account creation
--
-- Both are recorded here so there's a record of who agreed to what, and when.
-- Timestamps are stamped server-side with now() inside the security-definer
-- signup trigger — never taken from the client — so they can't be back-dated.
-- `consent_version` records WHICH revision of the consent text was agreed to,
-- so a future wording change can be told apart from the current one.
--
-- Safe to re-run: add column if not exists / create or replace / drop trigger
-- if exists throughout. If you applied the earlier draft of this file that was
-- numbered 000056, RE-RUN THIS ONE — that draft's handle_new_user() was missing
-- the .edu email check from migration 000057 and reverted it on the live DB.

alter table public.profiles
  add column if not exists registration_consent_at timestamptz,
  add column if not exists declaration_accepted_at timestamptz,
  add column if not exists consent_version text;

comment on column public.profiles.registration_consent_at is
  'When the user accepted the PDPA Registration Consent checklist at sign-up. Null for accounts created before this was collected.';
comment on column public.profiles.declaration_accepted_at is
  'When the user accepted the Account Creation Declaration at sign-up. Null for accounts created before this was collected.';
comment on column public.profiles.consent_version is
  'Version identifier of the consent/declaration text the user agreed to (CONSENT_VERSION in the frontend).';

-- Recreate the signup trigger so it also stamps the consent columns. The
-- client passes boolean flags plus the consent version in auth metadata; the
-- trigger supplies the timestamps itself.
--
-- IMPORTANT: `create or replace function` replaces the WHOLE body, so every
-- concern this function has accumulated has to be repeated here. As of this
-- migration that's three:
--   1. role + approved defaults   (migration 000013)
--   2. the .edu email rejection   (migration 000057)  <-- easy to lose
--   3. consent stamping           (this migration)
-- An earlier draft of this migration was built from the 000013 body alone and
-- silently reverted (2) on the live database. Any future migration touching
-- this function must carry all three forward.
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
    id, email, full_name, club_id, role, approved,
    registration_consent_at, declaration_accepted_at, consent_version
  )
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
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

-- Consent records are append-only. `profiles: own update` (migration 000001)
-- lets a user update their own row, which would otherwise let them rewrite or
-- clear their own consent audit trail. RLS can't restrict a single column, so
-- enforce it with a trigger: a null column may be stamped once (leaving room
-- for a re-consent flow when the text is revised), but an existing timestamp
-- can never be changed or cleared.
--
-- Deliberately has NO super-admin escape hatch, unlike enforce_ysd_assignment()
-- (migration 000061): a consent audit trail an admin can rewrite isn't much of
-- an audit trail. Add one only if there's a concrete need to fix bad records.
create or replace function public.enforce_consent_append_only()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if old.registration_consent_at is not null
     and new.registration_consent_at is distinct from old.registration_consent_at then
    raise exception 'Consent records cannot be modified once recorded';
  end if;

  if old.declaration_accepted_at is not null
     and new.declaration_accepted_at is distinct from old.declaration_accepted_at then
    raise exception 'Declaration records cannot be modified once recorded';
  end if;

  return new;
end;
$$;

drop trigger if exists profiles_enforce_consent_append_only on public.profiles;

create trigger profiles_enforce_consent_append_only
  before update on public.profiles
  for each row
  execute function public.enforce_consent_append_only();
