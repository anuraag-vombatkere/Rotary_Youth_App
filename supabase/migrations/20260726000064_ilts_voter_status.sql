-- Lets ILTS organisers and super admins see WHICH assigned voters have cast
-- their ballot yet, per election role, without exposing WHO they voted for.
--
-- ilts_votes rows are intentionally RLS-private (a user can only read their
-- own row — see migration 000042/000048's "self read" policy), so a regular
-- select against ilts_votes can't answer "has this voter voted" for anyone
-- else. This adds a narrow security-definer function that only reports a
-- boolean per (voter, role) — never the chosen candidate_id — and self-checks
-- the caller is an ILTS organiser or super admin before returning anything.
create or replace function public.ilts_voter_status(p_event_id uuid)
returns table (
  club_id uuid,
  volunteer_id uuid,
  role_id uuid,
  has_voted boolean
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (public.am_i_ilts_organiser() or public.am_i_super_admin()) then
    raise exception 'Not authorized';
  end if;

  return query
  select
    v.club_id,
    v.volunteer_id,
    r.id as role_id,
    exists (
      select 1
      from public.ilts_votes vo
      where vo.voter_id = v.volunteer_id
        and vo.role_id = r.id
    ) as has_voted
  from public.ilts_voters v
  cross join public.ilts_election_roles r
  where v.ilts_event_id = p_event_id
    and r.ilts_event_id = p_event_id;
end;
$$;

grant execute on function public.ilts_voter_status(uuid) to authenticated;
