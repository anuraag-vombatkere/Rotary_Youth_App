# Rotary Youth App — CLAUDE.md

Centralized volunteer management platform for the Interact Coordinating Committee (ICC) Singapore and Rotary Advisory Board. Connects 27 Interact + 17 Rotaract + 13 Rotary clubs across Singapore (57 total).

---

## Tech Stack

| Layer | Choice |
|---|---|
| Frontend | React + TypeScript |
| Styling | Tailwind CSS + shadcn/ui |
| Auth + Database | Supabase (PostgreSQL with Row-Level Security) |
| Email | Resend — server-side only, via Supabase Edge Functions |
| Forms | React Hook Form + Zod |
| Hosting | Vercel |
| Version control | GitHub |

---

## Colour System

Use these exact hex values via Tailwind's arbitrary value syntax. Never use generic Tailwind defaults like `blue-500` or `indigo-600`.

| Token | Hex | Usage |
|---|---|---|
| Primary navy | `#17458f` | Main buttons, navigation bar, headings |
| Accent gold | `#f7a81b` | Highlights, badges, active states, CTAs |
| Bright blue | `#0067c8` | Links, secondary actions, hover states |
| Background | `#ffffff` | Page background |

**Examples:** `bg-[#17458f]`, `text-[#f7a81b]`, `hover:text-[#0067c8]`

---

## Roles & Permissions

| DB Role | Display Name | Description |
|---|---|---|
| `rotarian` | Super Admin (Rotary Singapore Master Administrator) | Highest authority. Global read/write/delete across all clubs. Manages chapters, audits all users, controls system settings. Not selectable on sign-up. One Rotarian per Rotary club can additionally be flagged as **Youth Services Director (YSD)** — see below. |
| `advisor` | Rotarian Advisor / Teacher Advisor | Adult mentor at club level. Dispute resolution, manual hour overrides, club administration, moderation. Approve/reject BOD accounts. |
| `bod` | BOD (Board of Directors) | Youth leaders. Create/edit/cancel events, assign coordinators, promote members to BOD, transition alumni, broadcast announcements. Not selectable on sign-up — assigned internally. |
| `coordinator` | On-Ground Project Coordinator | Project-specific role assigned by BOD. Log volunteer start/stop times, review and finalise hours for a specific event. Not selectable on sign-up — assigned internally. |
| `member` | Interactor / Rotaractor | Standard youth member. View events, RSVP, view auto-logged hours, raise hour disputes, view announcements, edit own profile. |
| `alumni` | Alumni | Former BOD. Advisory access — view events, directories, announcements, mentor current BOD. Cannot create events or modify active club data. *(DB enum not yet added — planned.)* |

### Sign-Up Dropdown Options

Only these four roles are shown on the sign-up page (no Super Admin, BOD, or Coordinator self-selection):

| Dropdown Label | Maps to DB Role |
|---|---|
| Interactor | `member` |
| Rotaractor | `member` |
| Teacher Advisor | `advisor` |
| Rotarian | `rotarian` |

### Approval Chain

- `member` → requires Advisor or BOD approval (migration `000013` removed auto-approve)
- `bod` → requires Advisor approval (email sent via Resend)
- `advisor` → requires approval from the **Youth Services Director (YSD)** of the Rotary club sponsoring the advisor's Interact/Rotaract club (see `club_sponsorships` below). Falls back to any Rotarian in that sponsoring club if no YSD has been assigned yet. Email sent via Resend.
- `rotarian` → manually activated by an existing Rotarian **from the same Rotary club only**
- `coordinator` → assigned by BOD (not self-selected)
- `alumni` → transitioned by BOD from outgoing BOD members

### Youth Services Director (YSD) & Club Sponsorships

- Rotary clubs sponsor Interact/Rotaract clubs, tracked in the `club_sponsorships` table (`rotary_club_id` → `sponsored_club_id`, both FK to `clubs`).
- Any Rotarian can view/manage sponsorships (Rotarian-only write RLS); read is open to all authenticated users.
- Each Rotary club can flag one of its approved Rotarian members as `is_youth_services_director` (boolean on `profiles`) via `/dashboard/rotarian/club-members` (`RotarianClubMembers` component). Assigning a new YSD unassigns the previous one client-side (two sequential updates). Only the club's current YSD can reassign the role once one exists; before that, any Rotarian in the club can assign the first one (bootstrap case) — enforced by the `profiles_enforce_ysd_assignment` trigger (migration `000047`), since the pre-existing "rotarian approve same-club rotarian" RLS policy's `USING` clause was accidentally broad enough to let any same-club Rotarian flip this column.
- Only the YSD (or, if none assigned yet, any Rotarian in that club) can approve/deny a Teacher Advisor sign-up for a school sponsored by their Rotary club — enforced via RLS helpers `get_sponsor_rotary_club_id()`, `club_has_ysd()`, `am_i_ysd()` (migration `000035`) and policies in migration `000036`.
- Rotarian-approves-Rotarian is now scoped to the same club (`club_id = get_my_club_id()`), not global — migration `000036` replaced the old any-rotarian-approves-any-rotarian policy.

---

## Database Schema

### Enums

```sql
club_type:            Interact | Rotaract | Rotary
user_role:            member | bod | coordinator | advisor | rotarian
registration_status:  pending | approved | denied | attended | absent
```

### Tables

**clubs**
| Column | Type | Notes |
|---|---|---|
| id | UUID PK | `uuid_generate_v4()` |
| club_name | Text | |
| club_type | club_type enum | |

**profiles**
| Column | Type | Notes |
|---|---|---|
| id | UUID PK | FK → auth.users |
| full_name | Text | |
| prefix | Text | nullable — added migration 000063. Title (Professor/Doctor/Mr/Ms/Mrs) selected on the sign-up form, stored separately from `full_name` and combined only for display via `formatDisplayName()` in `src/lib/utils.ts`. Rows created before this column existed may still have the title baked into `full_name` itself (the old sign-up flow concatenated prefix + name into one string) — this migration does not attempt to split historical data. |
| email | Text | unique |
| club_id | UUID | FK → clubs |
| role | user_role enum | default `member` |
| approved | Boolean | default `false` |
| is_youth_services_director | Boolean | default `false` — added migration 000034; meaningful only when `role = 'rotarian'` |
| is_ilts_organiser | Boolean | default `false` — added migration 000039 as `is_icc`, renamed to `is_ilts_organiser` by migration 000045. Multi-holder, any role — any Rotarian can flag/unflag any approved profile of any role (interactors, rotaractors, Teacher Advisors, other Rotarians) as an ILTS organiser, platform-wide, not scoped to club or sponsorship. |
| is_super_admin | Boolean | default `false` — added migration 000056. No UI to assign/unassign it (unlike `is_youth_services_director`/`is_ilts_organiser`) — set by hand in the Supabase SQL Editor for three hand-picked Rotarian accounts (deliberately not listed in this public repo). Originally just an approval-chain bypass; migrations `000059`–`000061` widened it to a full platform bypass — a super admin can create/read/update/delete any row on any table (any club, any role, any approval status), including changing anyone's `role` directly from `AuditLog.tsx`, via `public.am_i_super_admin()`. |
| registration_consent_at | Timestamptz | nullable — added migration 000062. When the user accepted the PDPA Registration Consent checklist on the sign-up form. Stamped server-side with `now()` by `handle_new_user()` when auth metadata carries `registration_consent = 'true'`; never taken from the client. Null for accounts created before consent was collected. |
| declaration_accepted_at | Timestamptz | nullable — added migration 000062. Same, for the post-verification Account Creation Declaration (`declaration_accepted = 'true'`). |
| consent_version | Text | nullable — added migration 000062. Which revision of the consent text was agreed to (`CONSENT_VERSION` in `ConsentChecklist.tsx`). Bump that constant whenever the wording changes. |

All three consent columns are **append-only** — the `profiles_enforce_consent_append_only` trigger (migration 000062) lets a null timestamp be stamped once but blocks any change to an existing one, since the `profiles: own update` policy would otherwise let a user rewrite their own consent audit trail (RLS can't restrict a single column). Note this trigger deliberately has **no super-admin bypass**, unlike `enforce_ysd_assignment` (migration 000061) — an audit trail that an admin can rewrite isn't much of an audit trail. Add one only if there's a real need to correct bad records.

**ilts_events** — added migration 000040; `num_days`/`election_day_number` added migration 000042; `election_enabled` added migration 000045, default flipped to `false` by migration 000050
| Column | Type | Notes |
|---|---|---|
| id | UUID PK | `uuid_generate_v4()` |
| title | Text | e.g. "ILTS 2026" |
| description | Text | default `''` |
| event_date | Timestamptz | start date/time of Day 1 |
| num_days | Integer | default `1`, check `>= 1` — day N's date is derived client-side as `event_date + (N-1) days`, no separate per-day date storage |
| election_day_number | Integer | nullable — which day (1-indexed) is the election day, if any |
| election_enabled | Boolean | default `false` — added migration 000045 as default `true`, flipped to default `false` by migration 000050 (elections now start closed; an organiser must explicitly open one, existing rows unaffected); on/off toggle for the election, independent of whether `election_day_number` is set. Only ILTS organisers (`is_ilts_organiser = true`) can flip it via `IltsElection.tsx` (migration `000046` narrowed this from any Rotarian). |
| registration_open | Boolean | default `true` |
| registration_deadline | Timestamptz | nullable |
| created_by | UUID | FK → profiles, `on delete set null` |
| created_at | Timestamptz | default `now()` |

**ilts_registrations** — added migration 000040; `approved` added migration 000048
| Column | Type | Notes |
|---|---|---|
| id | UUID PK | `uuid_generate_v4()` |
| ilts_event_id | UUID | FK → ilts_events, `on delete cascade` |
| volunteer_id | UUID | FK → profiles, `on delete cascade` |
| status | Text | `registered` \| `present` \| `absent`, default `registered` (check constraint, not an enum). Since migration 000042, only ever `registered` in practice — per-day attendance moved to `ilts_attendance` below; this column is no longer written to. |
| approved | Boolean | default `false` — added migration 000048. An ILTS organiser or the YSD must approve a registration (`IltsAttendance.tsx`'s "Registrations" tab) before the volunteer appears on the attendance roster / can be marked present or absent. |
| created_at | Timestamptz | default `now()` |

Unique constraint on `(ilts_event_id, volunteer_id)`. Deliberately separate from `events`/`registrations` — ILTS is a single Singapore-wide annual event (no `host_club_id`), not club-scoped.

**ilts_attendance** — added migration 000042
| Column | Type | Notes |
|---|---|---|
| id | UUID PK | `uuid_generate_v4()` |
| ilts_event_id | UUID | FK → ilts_events, `on delete cascade` |
| volunteer_id | UUID | FK → profiles, `on delete cascade` |
| day_number | Integer | check `>= 1` |
| status | Text | `present` \| `absent`, default `absent` |
| created_at | Timestamptz | default `now()` |

Unique constraint on `(ilts_event_id, volunteer_id, day_number)` — one attendance row per person per day, upserted by ILTS organisers/YSD.

**ilts_election_roles** — added migration 000042
| Column | Type | Notes |
|---|---|---|
| id | UUID PK | `uuid_generate_v4()` |
| ilts_event_id | UUID | FK → ilts_events, `on delete cascade` |
| title | Text | e.g. "Chairperson" |
| description | Text | default `''` |
| created_by | UUID | FK → profiles, `on delete set null` |
| created_at | Timestamptz | default `now()` |

**ilts_candidates** — added migration 000042; `status` added migration 000048
| Column | Type | Notes |
|---|---|---|
| id | UUID PK | `uuid_generate_v4()` |
| role_id | UUID | FK → ilts_election_roles, `on delete cascade` |
| candidate_id | UUID | FK → profiles, `on delete cascade` |
| status | Text | `pending` \| `approved` \| `denied`, default `pending` (check constraint, not an enum) — added migration 000048. An ILTS organiser reviews self-nominations in `IltsElection.tsx`'s "Election Approval" tab; only `approved` candidates appear on the ballot/leaderboard or can receive votes (enforced in `ilts_votes` RLS). |
| created_at | Timestamptz | default `now()` |

Unique constraint on `(role_id, candidate_id)` — self-nomination, RLS-gated (see RLS Summary).

**ilts_votes** — added migration 000042
| Column | Type | Notes |
|---|---|---|
| id | UUID PK | `uuid_generate_v4()` |
| role_id | UUID | FK → ilts_election_roles, `on delete cascade` |
| voter_id | UUID | FK → profiles, `on delete cascade` |
| candidate_id | UUID | FK → **ilts_candidates** (the candidate row, not the profile directly), `on delete cascade` |
| created_at | Timestamptz | default `now()` |

Unique constraint on `(role_id, voter_id)` — one vote per voter per role. Ballots are intentionally private (RLS only lets a voter read their own row); live tallies are exposed only through the aggregate-only `public.ilts_vote_counts(p_role_id)` security-definer function, never by reading raw `ilts_votes` rows.

**ilts_voters** — added migration 000051
| Column | Type | Notes |
|---|---|---|
| id | UUID PK | `uuid_generate_v4()` |
| ilts_event_id | UUID | FK → ilts_events, `on delete cascade` |
| club_id | UUID | FK → clubs, `on delete cascade` |
| volunteer_id | UUID | FK → profiles, `on delete cascade` — the person assigned to cast that school's vote |
| created_at | Timestamptz | default `now()` |

Unique constraint on `(ilts_event_id, club_id)` — exactly one voter per school per ILTS event, enforcing one vote per school. Assigned by an ILTS organiser from the attendance roster in `IltsAttendance.tsx` (upsert on `(ilts_event_id, club_id)`, so assigning a new voter for a club replaces the previous one). Readable by all authenticated approved users (so `IltsElection.tsx` can check the current user's own voter status and `IltsAttendance.tsx` can show who's currently assigned); only ILTS organisers can insert/update/delete. `public.am_i_assigned_voter(p_event_id)` security-definer helper checks whether the current user is the assigned voter for the given event, used in `ilts_votes` RLS.

**club_sponsorships** — added migration 000035
| Column | Type | Notes |
|---|---|---|
| id | UUID PK | `uuid_generate_v4()` |
| rotary_club_id | UUID | FK → clubs (the sponsoring Rotary club) |
| sponsored_club_id | UUID | FK → clubs (the Interact/Rotaract club it sponsors) |
| created_at | Timestamptz | default `now()` |

**events**
| Column | Type | Notes |
|---|---|---|
| id | UUID PK | |
| title | Text | |
| description | Text | |
| event_date | Timestamptz | |
| host_club_id | UUID | FK → clubs |
| coordinator_id | UUID | FK → profiles |
| is_public | Boolean | default `false` |
| hours_allocated | Numeric | |
| registration_open | Boolean | default `false` — added migration 000007 |
| registration_deadline | Timestamptz | nullable — added migration 000007 |
| created_at | Timestamptz | |

**registrations**
| Column | Type | Notes |
|---|---|---|
| id | UUID PK | |
| event_id | UUID | FK → events |
| volunteer_id | UUID | FK → profiles |
| status | registration_status enum | default `pending` |
| hours_clocked | Numeric | nullable |
| checkin_time | Timestamptz | nullable — added migration 000007 |
| checkout_time | Timestamptz | nullable — added migration 000007 |
| created_at | Timestamptz | |

Unique constraint on `(event_id, volunteer_id)`.

**otp_verifications**
| Column | Type | Notes |
|---|---|---|
| email | Text PK | |
| otp | Text | |
| expires_at | Timestamptz | |
| created_at | Timestamptz | default `now()` |

RLS enabled, no public policies — only accessible via service role in Edge Functions (sign-up email OTP verification).

### Key Triggers & Functions

- `handle_new_user()` — fires `after insert on auth.users`, creates the profile row from auth metadata, auto-approves `member` and `coordinator` roles. Rejects (raises exception, aborting the whole signup transaction) any email matching `\.edu(\.[a-z]{2,})?$` — school/edu addresses of any country (not just `.edu.sg`) — since migration `000057`, closing a gap where the client Zod check and `send-signup-otp` edge function could be bypassed by calling `supabase.auth.signUp()` directly with the public anon key
- `get_my_role()` — helper used in RLS policies
- `get_my_club_id()` — helper used in RLS policies
- `is_approved()` — helper used in RLS policies
- `get_sponsor_rotary_club_id(p_club_id)` — returns the Rotary club sponsoring a given Interact/Rotaract club, or null (migration `000035`)
- `club_has_ysd(p_rotary_club_id)` — true if that Rotary club already has an approved YSD assigned (migration `000035`)
- `am_i_ysd()` — true if the current user is their own club's YSD (migration `000035`)
- `ilts_voter_status(p_event_id)` — returns one row per `(assigned voter, election role)` for the given ILTS event, with a `has_voted` boolean and no candidate info. Raises an exception unless the caller is an ILTS organiser or super admin (`am_i_ilts_organiser()` / `am_i_super_admin()`). Exists because `ilts_votes` rows are RLS-private (a voter can only read their own ballot), so this is the only way an organiser can see who has/hasn't voted yet without exposing anyone's actual vote (migration `000064`). Backs the "Voter Status" tab in `IltsElection.tsx`.

All functions above are `SECURITY DEFINER` with `SET search_path = ''` (migration `000005` for the first three, `000035` for the YSD/sponsorship helpers, `000064` for `ilts_voter_status`). Always use fully-qualified names (`public.profiles`, `public.user_role`, etc.) inside any new security-definer functions.

### RLS Summary

All tables have RLS enabled. Policies enforce:
- Users always see their own profile and registrations
- Members see public events + their club's internal events
- BOD can create events for their own club
- Coordinators can manage registrations for their assigned events
- Advisors and Rotarians have read-all access across all tables
- Members (interactors) require Advisor or BOD approval before accessing the platform
- Advisors approve/deny members + BOD from their own club; can promote approved members to BOD
- BOD can approve/deny new interactor sign-ups from their own club; can also UPDATE registrations (approve/deny applicants, mark attendance, log hours) for events hosted by their club
- BOD can read registrations where the volunteer belongs to their club, even for events hosted by other clubs (needed for cross-club hour attribution in ClubStats)
- Rotarians approve/deny Rotarian accounts **only from their own Rotary club** (migration `000036`, replacing the old any-rotarian-approves-any-rotarian policy)
- Rotarians approve/deny Teacher Advisor accounts only if they are the YSD of the sponsoring Rotary club (or, absent a YSD, any Rotarian in that club) — migration `000036`
- A profile with `is_super_admin = true` can approve (update) or deny (delete) any pending `member`, `advisor`, or `rotarian` profile platform-wide, bypassing all the club/sponsorship/YSD scoping above (migration `000056`, `profiles: super admin approve`/`deny` policies via `public.am_i_super_admin()`)
- A profile with `is_super_admin = true` gets a `for all` bypass policy on every user-data table (`profiles`, `clubs`, `events`, `registrations`, `event_collaborating_clubs`, `event_feedback`, `club_sponsorships`, all `ilts_*` tables, `projects`, `project_media`) — full create/read/update/delete on any row, any club, regardless of every other scoping policy (migration `000060`). The `enforce_ysd_assignment` trigger also has a matching bypass since it's a trigger, not RLS (migration `000061`).
- `club_sponsorships` is readable by all authenticated users; only Rotarians can insert/update/delete sponsorship rows (migration `000035`)
- Any Rotarian can flag/unflag `is_ilts_organiser` on any approved profile of any role, platform-wide (migration `000039`, opened up from YSD-only/member-bod-coordinator-only by migration `000045`)
- `ilts_events` is readable by all authenticated approved users; only ILTS organisers (`is_ilts_organiser = true`) can insert/update/delete (migration `000040`, update policy briefly opened to any Rotarian by `000045` so they could toggle `election_enabled`, then narrowed back to organisers-only by `000046`); `ilts_registrations` can be read/inserted by the registrant themselves and deleted by the registrant (while `status = 'registered'`) or by an ILTS organiser/YSD (migration `000048`, for rejecting a pending registration) — self-registration is open to every approved role, not just interactors (migration `000041`) (migration `000040`). New registrations default to `approved = false`; organisers/YSD approve via the existing organiser/YSD update policy (migration `000048`)
- `ilts_attendance` (per-day present/absent) is readable by the volunteer themselves or by ILTS organisers/YSD; only ILTS organisers/YSD can insert/update it (migration `000042`)
- `ilts_election_roles` is readable by all authenticated approved users; only Rotarians (any Rotarian, not just YSD) can insert/update/delete (migration `000042`)
- `ilts_candidates` is readable by all authenticated approved users; a user can self-nominate (insert with `candidate_id = auth.uid()`) only if they're an interactor (`member`/`bod`/`coordinator`) marked `present` on at least one `ilts_attendance` day for that event, **and only for one role per election** — no self-withdraw, candidacy is immutable once cast (migration `000044` replaced migration `000042`'s per-role-only uniqueness and dropped the self-withdraw policy). New candidacies default to `status = 'pending'`; only an ILTS organiser can update `status` to `approved`/`denied` (migration `000048`, `"ilts_candidates: organiser review"` policy)
- `ilts_votes` ballots are private — a user can only read their own vote row, never anyone else's; insert requires the target candidate to have `status = 'approved'` (migration `000048`) **and** either a Rotarian, an ILTS organiser, or be that event's assigned voter for their school (`public.am_i_assigned_voter()`, migration `000051`, narrowed by `000052` to drop the ILTS-organiser exemption then restored by `000066` — organisers are trusted to vote without needing a voter assignment, same as Rotarians; replaces the earlier "any `present` `ilts_attendance` day" rule from migration `000043`/`000045`, so voting is one-per-school via `ilts_voters` for everyone else rather than open to every attendee), one vote per `(role_id, voter_id)`; live tallies are exposed only via the aggregate-only `public.ilts_vote_counts()` function, never by reading raw rows (migration `000042`). Casting is further gated client-side (and should be gated by policy authors extending this) on `ilts_events.election_enabled` — only an ILTS organiser can toggle elections open/closed independent of `election_day_number` (migration `000045`, restricted from any-Rotarian to organiser-only by `000046`)
- `ilts_voters` is readable by all authenticated approved users; only ILTS organisers can insert/update/delete, enforced via `am_i_ilts_organiser()` (migration `000051`). The `(ilts_event_id, club_id)` unique constraint is what actually enforces one voter — and therefore one vote — per school per event; candidacy (`ilts_candidates`) and being marked `present` in `ilts_attendance` are unaffected and still work as before.

---

## Environment Variables

| Variable | Where | Notes |
|---|---|---|
| `VITE_SUPABASE_URL` | `.env.local` | Never commit |
| `VITE_SUPABASE_ANON_KEY` | `.env.local` | Never commit |
| `RESEND_API_KEY` | Supabase Edge Function secret only | Never in frontend |

Set Edge Function secrets via: `supabase secrets set RESEND_API_KEY=your_key`

---

## Feature List

| # | Feature | Status |
|---|---|---|
| 1 | Project scaffold — Vite + React + TS, Tailwind, shadcn/ui, folder structure, env files | ✅ Complete |
| 2 | Supabase schema — tables, enums, FK, RLS, clubs seed data | ✅ Complete |
| 3 | Sign-up page — role-first flow, club list filtered by role type (Interact/Rotaract/Rotary), Teacher Advisor intermediate toggle, full 30-club list | ✅ Complete |
| 4 | Log in page + forgot password + awaiting approval screen | ✅ Complete |
| 5 | Role-based routing — each role lands on a different dashboard shell | ✅ Complete |
| 6 | Event feed — filter tabs (Upcoming/Past/All), search, skeleton loading, event cards with club/visibility/hours/registration badges | ✅ Complete |
| 7 | Event creation form — BOD only, visibility toggle (club/public), coordinator assignment from club members, registration open/close toggle + optional deadline with cross-field Zod validation | ✅ Complete |
| 7b | Event edit + delete — BOD of host club only; pre-populates all fields; two-step delete confirmation; danger zone UI | ✅ Complete |
| 8 | Volunteer registration — one-click Register button; status tracking per event (pending / approved / denied / attended / absent); BOD can open/close registration; registration respects deadline | ✅ Complete |
| 9 | Coordinator queue — approve/deny applicants; mark attendees present or absent on event day; check-in/check-out time entry with live hours preview; auto-calculated hours saved on Log Hours; undo absent | ✅ Complete |
| 10 | Approval workflow — full chain: Rotarian approves Advisor/Rotarian; Advisor approves/denies members + BOD + promotes members to BOD; BOD approves/denies new interactor sign-ups; Resend email on every approve/deny/promote; member sign-ups no longer auto-approved | ✅ Complete |
| 11 | Global analytics dashboard — advisor/rotarian view across all 27 clubs; advisor "My Club Members" tab with per-member hours, attendance rate, sortable table | ✅ Complete |
| 12 | Interactor search — look up any member's full participation history; split-panel list + detail view; search by name/email/club; available to advisor + rotarian | ✅ Complete |
| 13 | Final polish + Vercel deployment | ⬜ Not started |

---

## Clubs (full list — migrations 000008, 000011, 000031, 000049, 000054)

Seeded via `supabase/migrations/20260615000008_update_clubs_complete.sql` (26 Interact + 3 Rotaract), `000011` (Rotary Club of Singapore + Marina City), `000031` (remaining 11 Rotary clubs), `000049` (remaining 14 Rotaract clubs), and `000054` (Invictus International School — Centrium Square). Apply in the Supabase SQL Editor.

**Interact (27)**
- Anglo-Chinese Junior College
- Anglo-Chinese School (Independent)
- Anglo-Chinese School (International)
- Bukit Gombak EAGLES
- Catholic Junior College
- Dunman Secondary School
- Evergreen Secondary School
- GIIS TOP TALK
- Global Indian International School-Smart Campus
- Hwa Chong Institution
- Invictus International School — Centrium Square
- Jurong Pioneer Junior College
- Lotus Bridge International School
- Nanyang Junior College
- National Jr College
- NPS International School
- One World International School
- Overseas Family School
- Punggol Secondary School
- Raffles Institution
- Sembawang
- Stamford American Interact Club
- St. Joseph's Institution International
- Tampines Meridian Junior College
- Tanjong Katong Girls' School
- Victoria Junior College
- Yishun Junior College

**Rotaract (17)**
- Rotaract Club of Bukit Gombak
- Rotaract Club of Choa Chu Kang
- Rotaract Club of ITE College Central
- Rotaract Club of ITE College East
- Rotaract Club of ITE College West
- Rotaract Club of Nanyang Technological University
- Rotaract Club of National University of Singapore
- Rotaract Club of Ngee Ann Polytechnic
- Rotaract Club of North West
- Rotaract Club of Raffles City
- Rotaract Club of Singapore
- Rotaract Club of Singapore City
- Rotaract Club of Singapore Institute of Technology
- Rotaract Club of Singapore Management University
- Rotaract Club of Singapore Polytechnic
- Rotaract Club of Singapore University of Technology and Design
- Rotaract Club of Singapore West (Healing Hands)

**Rotary (13)**
- Rotary Club of Singapore
- Rotary Club of Marina City
- Rotary Club of Changi
- Rotary Club of Suntec City
- Rotary Club of Novena
- Rotary Club of Kampong Gelam
- Rotary Club of Tanglin
- Rotary Club of Singapore West
- Rotary Club of Jurong Town
- Rotary Club of Singapore Heartlands
- Rotary Club of Pandan Valley
- Rotary Club of Raffles City
- Rotary Club of Singapore East

---

## UI Conventions

- Split-panel layout for all auth pages: left navy `#17458f` panel (desktop, `lg:flex`), right white/gray-50 form panel. Mobile collapses to single column with a compact logo header.
- Official logo lockups (icon + wordmark + "Clubs in Singapore", white text for use on the navy `#17458f` background) live at `public/rotary-logo-full.png`, `public/interact-logo.png`, `public/rotaract-logo.png`. Reference as `<img src="/rotary-logo-full.png">` etc. Do **not** recreate them as SVGs, and don't reintroduce the old icon-only `rotary-logo.png`/`rotary-logo.webp` files (removed — every usage now points at `rotary-logo-full.png`). On a white background, wrap the logo in a `bg-[#17458f]` pill/badge so the white text stays legible (see the mobile header pattern in `AwaitingApproval.tsx` / `ResetPassword.tsx`).
- Decorative background: translucent white circles (`bg-white/5`, `bg-white/10`) and gold circles (`bg-[#f7a81b]/10`) with `absolute` positioning for depth on the navy panel.
- Role note indicator: green text + ✓ for auto-approved roles; amber text + ⏳ for roles needing approval.

---

## Key Files

| File | Purpose |
|---|---|
| `src/lib/supabase.ts` | Supabase client. Exports `supabase` and `isSupabaseConfigured` (boolean). Never throws at module load — uses `\|\| ""` fallback. Always guard Supabase calls with `isSupabaseConfigured`. |
| `src/types/index.ts` | `Role`, `ClubType`, `RegistrationStatus` type aliases; `Club`, `Profile`, `Event`, `Registration` interfaces matching DB schema. |
| `src/lib/utils.ts` | `cn()` helper (clsx + tailwind-merge). |
| `src/components/ui/` | shadcn/ui components styled with project hex tokens. `button.tsx` default=`bg-[#17458f]`, hover=`bg-[#0067c8]`; secondary=`bg-[#f7a81b]`. |
| `src/lib/emailValidation.ts` | Exports `isSchoolEmail()` — regex `\.edu(\.[a-z]{2,})?$` blocking any school/edu email (any country, not just Singapore's `.edu.sg`), used by `SignUp.tsx`'s Zod refine. UX-layer only — the real enforcement is the DB-level check in `handle_new_user()` (migration `000057`, carried forward by `000062`), since this and the matching check in `send-signup-otp` can both be bypassed by calling `supabase.auth.signUp()` directly. |
| `src/pages/SignUp.tsx` | Feature 3. Zod schema, club fetch grouped by type, `SIGNUP_ROLE_OPTIONS` array (4 selectable roles), split-panel layout. Four-step flow: `form` → `otp` → `declaration` → `success`. The form step gates its "Send Verification Email" button on the 5-item PDPA Registration Consent checklist; `supabase.auth.signUp()` runs only in the `declaration` step, gated on the 4-item Account Creation Declaration, so no account exists until both checklists are accepted. Consent flags + `CONSENT_VERSION` go into the `signUp` auth metadata for `handle_new_user()` to stamp. |
| `src/components/signup/ConsentChecklist.tsx` | PDPA consent UI + text. Exports `REGISTRATION_CONSENT_ITEMS` (5 items, shown on the sign-up form), `DECLARATION_ITEMS` (4 items, shown after email verification), `PLATFORM_SCOPE_BLURB`, `CONSENT_VERSION`, the `useConsentChecklist` state hook (`checked` / `toggle` / `allChecked` / `showError`), and the presentational `ConsentChecklist` component (native checkboxes styled `accent-[#17458f]`). `PRIVACY_POLICY_URL` / `TERMS_OF_USE_URL` at the top of the file are **empty** — while empty, those references render as plain emphasised text; set them once the documents are hosted and they become links automatically. |
| `src/pages/Login.tsx` | Login + forgot password page. On success navigates to `/dashboard`. |
| `src/pages/AwaitingApproval.tsx` | Awaiting approval screen for BOD/Advisor/Rotarian. |
| `src/context/AuthContext.tsx` | `AuthProvider` + `useAuth`. Listens to Supabase auth state, fetches `profiles` row, exposes `session`, `profile`, `loading`, `signOut`, `refreshProfile`. |
| `src/components/ProtectedRoute.tsx` | Route guard. Redirects unauthenticated → `/login`, unapproved → `/awaiting-approval`, wrong-role → `/dashboard`. Accepts optional `allowedRoles`. |
| `src/layouts/DashboardLayout.tsx` | Shared dashboard shell. Navy sidebar (desktop) / top bar (mobile). Role-specific nav (no more "Soon" badges — all items are built). Exports `StatCard`. |
| `src/pages/dashboard/DashboardRedirect.tsx` | Reads `profile.role` from context, redirects to the correct role dashboard URL. |
| `src/pages/dashboard/MemberDashboard.tsx` | Youth member dashboard shell (Feature 5). |
| `src/pages/dashboard/BodDashboard.tsx` | BOD dashboard shell (Feature 5). |
| `src/pages/dashboard/CoordinatorDashboard.tsx` | Coordinator dashboard shell (Feature 5). |
| `src/pages/dashboard/AdvisorDashboard.tsx` | Teacher Advisor dashboard shell (Feature 5). |
| `src/pages/dashboard/RotarianDashboard.tsx` | Rotarian / Super Admin dashboard shell (Feature 5). |
| `src/pages/dashboard/events/EventFeed.tsx` | Features 6 + 8. Shared across all roles. Fetches events + user registrations in parallel. Filter tabs, search, skeleton loaders, event cards. BOD sees Open/Close reg toggle + Edit + Delete + Register/status badge. Coordinator sees "Manage Attendees" button. Members see Register / status badge. Advisors/Rotarians see no registration UI. |
| `src/pages/dashboard/events/CreateEvent.tsx` | Feature 7. BOD-only event creation form. Zod schema with cross-field deadline validation. Coordinator dropdown from club members. |
| `src/pages/dashboard/events/EditEvent.tsx` | Feature 7b. Pre-populates all fields via `reset()`. `toDatetimeLocal()` helper for UTC→datetime-local. Danger zone with two-step delete confirmation. |
| `src/pages/dashboard/events/CoordinatorQueue.tsx` | Feature 9. Pending tab (approve/deny applicants) + Attendees tab (mark present/absent, log check-in/check-out, auto-calculate hours). Route `/dashboard/coordinator-queue/:eventId` is protected for `["bod", "coordinator"]` but the component itself enforces coordinator-only access — BOD previously had a read-only view which has been removed. |
| `src/pages/ResetPassword.tsx` | Password reset landing page. Listens for `PASSWORD_RECOVERY` auth event, verifies link within 3 s, shows new-password form, redirects to `/login` on success. |
| `src/pages/dashboard/analytics/GlobalAnalytics.tsx` | Feature 11. Global stats (clubs/members/events/hours), top-5 clubs bar chart, full club breakdown table. Advisor gets a second "My Club Members" tab with per-member hours + attendance rate. |
| `src/pages/dashboard/search/MemberSearch.tsx` | Feature 12. Search all approved members by name/email/club. Click to open a sticky detail panel showing participation history, total hours, attendance rate. Available to advisor + rotarian. For super admins only (`profile.is_super_admin`), a selected `member`-role profile's detail panel shows a "Promote to BOD" button that updates the row's role directly — backed by the `profiles: super admin bypass` RLS policy (migration `000060`). |
| `src/pages/dashboard/rotarian/PendingApprovals.tsx` | Feature 10. Lists unapproved `advisor` and `rotarian` profiles (via the read-all RLS policy), then filters client-side to only the rows the current Rotarian can actually act on: same-club Rotarians, and advisors whose club's sponsor matches the current user's club (only if they're the YSD, or no YSD is assigned yet). RLS (migration `000036`) is the real enforcement; the client filter just keeps the list relevant. Approve/deny with Resend email notification. If `profile.is_super_admin` (migration `000056`), the page instead fetches **all** pending `member`/`bod`/`advisor`/`rotarian` profiles platform-wide with no club/sponsorship filtering, adds "Member Requests" and "BOD Requests" sections, and shows a gold "Super Admin" badge next to the page title — enforced by the `profiles: super admin bypass` RLS policy (migration `000060`), not just the client-side query. |
| `src/pages/dashboard/rotarian/ClubMembers.tsx` (`RotarianClubMembers`) | Lists approved Rotarians in the current user's own Rotary club (or, for a super admin, a Rotary club chosen from a dropdown selector that lists all 13). Assign/remove buttons for the `is_youth_services_director` flag are only shown when `canManageYsd` (the viewer is the current YSD, the club has no YSD yet, or the viewer is a super admin) — everyone else gets a read-only list plus an explanatory line. Assigning a new YSD unassigns the previous one client-side (two sequential updates); the DB-level `profiles_enforce_ysd_assignment` trigger (migration `000047`, super admin bypass added by `000061`) is the actual enforcement. Route: `/dashboard/rotarian/club-members`. |
| `src/pages/dashboard/rotarian/IltsOrganisers.tsx` (`IltsOrganisers`) | Rotarian-only page (client-side guard, redirects to `/dashboard` otherwise — formerly `IccMembers.tsx`, YSD-only). Cross-club search/filter over **all** approved profiles of any role (interactors, rotaractors, Teacher Advisors, Rotarians); toggles `is_ilts_organiser` per person — multi-holder, no "unassign previous" step (unlike YSD assignment). Route: `/dashboard/rotarian/ilts-organisers`, linked from the sidebar for every Rotarian. |
| `src/pages/dashboard/ilts/Ilts.tsx` (`Ilts`) | Shared ILTS landing page, visible to every role via the sidebar. Lists all `ilts_events` with the derived day range (`event_date` through `event_date + num_days - 1`) and an "Election Day: Day N" badge when `election_day_number` is set; ILTS organisers see a "Create ILTS Event" button; organisers/YSD see a "Manage Attendance" link per event; an "Election" link (visible to everyone) appears once an election day is configured; everyone else sees Register/"Pending approval"/"Registered ✓" status and can self-register or cancel (while `registered`) — new registrations default to `approved = false` (migration `000048`) and show as "Pending approval" until an organiser approves them. ILTS organisers only (`is_ilts_organiser` — the YSD alone cannot, matching the DB-level `ilts_events: icc delete` policy, which checks `am_i_ilts_organiser()`) see a trash-icon delete control per event card with an inline two-step confirm ("Confirm"/"Cancel") and a warning that deletion cascades to that event's registrations, attendance, election roles, candidates, and votes. Route: `/dashboard/ilts`, no `allowedRoles` — gating is in-component. |
| `src/pages/dashboard/ilts/CreateIlts.tsx` (`CreateIlts`) | ILTS-organiser-only event creation form (client-side guard, redirects to `/dashboard/ilts` otherwise) — title, description, start date, number of days, optional election day (Select populated from the watched day count), registration open/close + optional deadline. No club/coordinator/visibility fields (ILTS has none). Route: `/dashboard/ilts/create`. |
| `src/pages/dashboard/ilts/IltsAttendance.tsx` (`IltsAttendance`) | ILTS-organiser/YSD-only page (client-side guard, redirects to `/dashboard/ilts` otherwise). Two tabs: **Attendance** (day-tab bar, marks the election day; present/absent counts and the roster are scoped to `approved = true` registrants only; mark present/absent is an upsert into `ilts_attendance` on `(ilts_event_id, volunteer_id, day_number)`, same pattern as `CoordinatorQueue.tsx`'s BOD "Team Hours" tab; name/club search + club filter; when the event has an election day, a banner explains each school gets one vote, and each roster row gets a "Set as voter"/"Reassign voter" button — upsert into `ilts_voters` on `(ilts_event_id, club_id)`, migration `000051` — or, if that row is the currently-assigned voter, a gold "Voter" badge plus an "Unassign" button that deletes the row; assigning a new voter for a club silently replaces the old one via the upsert) and **Registrations** (tab label shows a pending-count badge; lists `approved = false` registrants with Approve/Reject buttons — Approve sets `approved = true`, Reject deletes the row via the `ilts_registrations: organiser ysd delete` policy, migration `000048`). Route: `/dashboard/ilts/:eventId`. |
| `src/pages/dashboard/ilts/IltsElection.tsx` (`IltsElection`) | Open to everyone (in-component gating). Only ILTS organisers (`is_ilts_organiser`) see an "Open elections"/"Close elections" toggle in the header that flips `ilts_events.election_enabled` (migration `000046` narrowed this from any Rotarian); when closed, run/vote actions are hidden platform-wide (client-side gate) and a banner explains elections are closed, though results remain viewable. Four tabs — **Vote** (candidate list + ballot per `ilts_election_roles`, no vote counts shown, so voting is blind — the candidate list and radio options only ever show `status = 'approved'` candidacies; a self-nominated user instead sees their own status as "Pending approval" / "You're running" / "Not approved to run"), **Leaderboard** (read-only, one `VoteBarChart` per role fetched via `ilts_vote_counts()` RPC, also filtered to `approved` candidates — split into its own tab so results aren't visible while casting a ballot), **Election Approval** (ILTS-organiser-only, tab hidden otherwise, shows a pending-count badge; lists every `pending`/`approved` candidacy per role with Approve/Deny buttons that update `ilts_candidates.status` — migration `000048`; a `denied` candidacy drops off this list entirely once denied, per the `000065` re-nomination fix below, rather than lingering with a "denied" badge), and **Voter Status** (ILTS-organiser-or-super-admin-only, tab hidden otherwise, migration `000064`) — a table of every assigned voter (from `ilts_voters`) with one column per election role showing a check/cross for whether that voter has cast a ballot for that role yet, plus an overall "voted N/total" badge; fetched via the `ilts_voter_status()` RPC rather than reading `ilts_votes` directly, since ballots are RLS-private and the RPC deliberately returns only a `has_voted` boolean, never the chosen candidate — so organisers can chase down non-voters without being able to see anyone's actual vote. Any Rotarian also gets an inline "Add role" form (Vote tab only). Interactors (`member`/`bod`/`coordinator`) marked `present` on at least one `ilts_attendance` day get a "Run for this role" button (self-nominate into `ilts_candidates`, defaults to `status = 'pending'`), gated on `election_enabled` — candidacy eligibility is unchanged by the voter-assignment rework below. Voting eligibility (`canVote`) is `role === 'rotarian'` OR `is_ilts_organiser`/`is_super_admin` (`isOrganiser`) OR the current user being their school's assigned voter for this event (`isVoter`, checked via a `maybeSingle()` lookup against `ilts_voters` on `(ilts_event_id, volunteer_id)` — migration `000051` replaced the old "any `present` attendance day" rule so only one person per school can vote; migration `000052` then dropped the ILTS-organiser exemption, `000066` restored it), also gated on `election_enabled`; eligible users get a one-shot radio-vote UI per role (into `ilts_votes`, DB-enforced to only accept `approved` candidates as of `000048` and, as of `000066`, to require Rotarian/organiser/voter status) that switches to "You voted for X ✓" once cast; non-eligible users (attendees who aren't Rotarians/organisers and weren't assigned as their school's voter) see a banner plus a read-only candidate list. Route: `/dashboard/ilts/:eventId/election`, no sidebar entry — reached only via the "Election" link on the event card in `Ilts.tsx`. |
| `src/components/ilts/VoteBarChart.tsx` (`VoteBarChart`) | Presentational ranked leaderboard list (not a bar chart — no progress-bar fill) for one election role's live vote tally: numbered rank badge (gold for #1), initials avatar, name/club, vote count + percentage of total, crown icon on the sole leader, sorted descending. |
| `src/pages/dashboard/rotarian/AuditLog.tsx` | Audit Log page for Rotarian. Table of all users in the system — searchable and filterable by role/club/approval status. Every row except the viewer's own gets a "Delete" action (inline two-step confirm/cancel) that calls `admin-delete-account`, removing the account (any role, approved or not) from both `profiles` and `auth.users` — backed by the `profiles: rotarian delete any` RLS policy (migration `000058`), so any approved Rotarian or super admin can prune any account, not just pending signups. For super admins only (`profile.is_super_admin`), the Role column becomes an inline `<select>` (Interactor/Rotaractor, BOD, Coordinator, Teacher Advisor, Rotarian) that updates the row's role directly on change — backed by the `profiles: super admin manage roles`/`profiles: super admin bypass` RLS policies (migrations `000059`/`000060`), so a super admin can promote/demote/reassign anyone, including turning a member into BOD. |
| `src/pages/dashboard/profile/ProfileCard.tsx` | Shared profile form component. Editable full_name, read-only email/role/club, inline password change (verifies current password via `signInWithPassword` before `updateUser`). Danger Zone: two-step delete account (type "DELETE" to confirm) — deletes own registrations + profile then signs out. |
| `src/pages/dashboard/profile/MemberProfile.tsx` | Member profile page. Shows total hours + events attended stat cards + ProfileCard. |
| `src/pages/dashboard/profile/BodProfile.tsx` | BOD profile page. Shows club events + club member count + ProfileCard. |
| `src/pages/dashboard/profile/CoordinatorProfile.tsx` | Coordinator profile page. Shows events assigned + volunteers managed + ProfileCard. |
| `src/pages/dashboard/profile/AdvisorProfile.tsx` | Advisor profile page. Shows club members + pending approvals + ProfileCard. |
| `src/pages/dashboard/profile/RotarianProfile.tsx` | Rotarian profile page. Shows total clubs + total members + ProfileCard. |
| `src/pages/dashboard/member/MyHours.tsx` | Member + BOD hours history. Table of attended events with hours clocked, plus total/monthly summary stat cards. Available at `/dashboard/member/hours` and `/dashboard/bod/hours`. |
| `src/pages/dashboard/bod/ClubStats.tsx` | BOD + Advisor club statistics. Member count, event count, total hours (reads cross-club via migration 000021 — attributes hours to member's club not the host club), top 5 members by hours, recent events list. Available at `/dashboard/bod/stats` and `/dashboard/advisor/stats`. |
| `src/pages/dashboard/coordinator/VolunteerQueue.tsx` | Coordinator's assigned events list. Shows pending/approved/attended counts per event with "Manage" link to CoordinatorQueue. |
| `src/pages/dashboard/coordinator/HourTracking.tsx` | Coordinator hour tracking. Per-event breakdown of volunteers, attendance, and confirmed hours with summary stats. |
| `src/pages/dashboard/advisor/ClubDirectory.tsx` | Feature 10. Tabbed page: Pending (approve/deny members + BOD), Members (with Promote to BOD), BOD (with Demote to Member). |
| `src/pages/dashboard/advisor/BodApprovals.tsx` | Feature 10. Standalone advisor page for pending BOD only (kept for direct URL `/dashboard/advisor/approvals` but not in sidebar — ClubDirectory supersedes it). |
| `src/pages/dashboard/bod/ClubMembers.tsx` | `BodClubMembers`. Tabbed page: Pending (approve/deny unapproved member sign-ups with Resend email), Members (read-only list of approved members), BOD (read-only list of approved BOD). Route: `/dashboard/bod/club-members`. Supersedes `PendingMembers.tsx`. |
| `src/pages/dashboard/bod/PendingMembers.tsx` | Legacy — file still exists but not routed in App.tsx. Superseded by `ClubMembers.tsx` (which has Pending/Members/BOD tabs). |
| `supabase/functions/send-approval-email/index.ts` | Edge Function. Sends Resend emails for approved / denied / promoted decisions. FROM currently `onboarding@resend.dev` (no domain yet — swap to `noreply@rotaryyouthapp.sg` once domain is verified). |
| `supabase/functions/delete-account/index.ts` | Edge Function. Verifies the caller's JWT then uses `SUPABASE_SERVICE_ROLE_KEY` (auto-injected) to call `auth.admin.deleteUser()`, which hard-deletes the auth user and cascades to the profile row. Called by ProfileCard's delete account flow. Deploy with: `supabase functions deploy delete-account`. |
| `supabase/functions/admin-delete-account/index.ts` | Edge Function (renamed from `deny-signup` 2026-08-03 once its use widened beyond denying pending signups). First deletes the target `profiles` row using the *caller's own JWT* — RLS is the actual authorization check: either an approval-chain policy (denying a pending signup) or the `profiles: rotarian delete any` policy (migration `000058`, any approved Rotarian/super admin pruning any account from the Audit Log) — a 0-row delete result means "not authorized" and returns 403. Then uses `SUPABASE_SERVICE_ROLE_KEY` to `auth.admin.deleteUser()` the corresponding auth account, so the email is fully freed for re-signup. Called by every deny handler (`PendingApprovals.tsx`, `BodApprovals.tsx`, `ClubDirectory.tsx`, `bod/ClubMembers.tsx`) and by `AuditLog.tsx`'s row delete action. Deploy with: `supabase functions deploy admin-delete-account`. |
| `supabase/migrations/20260613000001_initial_schema.sql` | Full schema: enums, tables, RLS, triggers. |
| `supabase/migrations/20260614000002_update_clubs.sql` | Original 20-club Interact list (superseded by 000008). |
| `supabase/migrations/20260614000003_fix_clubs_policy.sql` | Allows public reads on `clubs` (RLS policy). |
| `supabase/migrations/20260614000004_profiles_insert_policy.sql` | Allows `profiles` INSERTs required by the auth trigger. |
| `supabase/migrations/20260614000005_fix_trigger_search_path.sql` | Recreates all security-definer functions with `set search_path = ''`. |
| `supabase/migrations/20260615000006_bod_event_delete.sql` | RLS policy: BOD can delete events belonging to their own club. |
| `supabase/migrations/20260615000007_registration_and_attendance.sql` | Adds `registration_open`, `registration_deadline` to events; `checkin_time`, `checkout_time` to registrations; coordinator profile-read policy. |
| `supabase/migrations/20260615000008_update_clubs_complete.sql` | Adds `Rotary` enum value; replaces all clubs with 26 Interact + 3 Rotaract + 1 Rotary (run Step 1 `ALTER TYPE` alone first, then Step 2). |
| `supabase/migrations/20260615000009_add_absent_status.sql` | Adds `absent` to `registration_status` enum (run alone — enum values need their own commit). |
| `supabase/migrations/20260615000010_rotarian_approve_profiles.sql` | RLS policies: Rotarians can update (approve) and delete (deny) unapproved advisor/rotarian profiles. |
| `supabase/migrations/20260615000011_add_rotary_clubs.sql` | Adds Rotary Club of Marina City to clubs table. |
| `supabase/migrations/20260615000012_advisor_approve_bod.sql` | RLS policies: Advisors can approve/deny unapproved BOD from their own club. |
| `supabase/migrations/20260615000013_member_approval_flow.sql` | Updates `handle_new_user()` trigger — members no longer auto-approved. Adds RLS: Advisor can approve/deny/promote members+BOD in their club; BOD can approve/deny unapproved members in their club. |
| `supabase/migrations/20260615000014_bod_view_registrations.sql` | RLS policy: BOD can view registrations for events hosted by their own club. |
| `supabase/migrations/20260616000015_public_profile_read.sql` | RLS policy: All authenticated users can read basic info (`id`, `full_name`, etc.) for approved profiles — required for event cards and coordinator queue to display member details. |
| `supabase/migrations/20260616000016_coordinator_edit_event.sql` | RLS policy: Coordinator can UPDATE events they are assigned to (cannot change `coordinator_id`). |
| `supabase/migrations/20260616000017_coordinator_delete_event.sql` | RLS policy: Coordinator can DELETE events they are assigned to. |
| `supabase/migrations/20260618000018_user_delete_own_account.sql` | RLS policies: Users can DELETE their own registrations and profile (required for account deletion flow). |
| `supabase/migrations/20260620000019_otp_verifications.sql` | Creates `otp_verifications` table for sign-up email OTP. No public RLS — service role only via Edge Functions. |
| `supabase/migrations/20260621000019_bod_manage_registrations.sql` | RLS policy: BOD can UPDATE registrations for events hosted by their own club (approve/deny applicants, mark attendance, log hours). Note: file timestamp is `20260621` despite same `000019` sequence number as `otp_verifications` — both must be applied. |
| `supabase/migrations/20260621000021_bod_read_member_registrations.sql` | RLS policy: BOD can read registrations where the volunteer belongs to their club, even for events hosted by other clubs — required for ClubStats to correctly attribute hours. |
| `supabase/migrations/20260703000031_rotary_clubs_full_list.sql` | Adds the remaining Rotary clubs (Changi, Suntec City, Novena, Kampong Gelam, Tanglin, Singapore West, Jurong Town, Singapore Heartlands, Pandan Valley, Raffles City, Singapore East) beyond the original Singapore + Marina City. |
| `supabase/migrations/20260703000034_youth_services_director.sql` | Adds `is_youth_services_director` boolean to `profiles` (default `false`). |
| `supabase/migrations/20260703000035_club_sponsorships.sql` | Creates `club_sponsorships` table (`rotary_club_id` → `sponsored_club_id`) with RLS (authenticated read, Rotarian-only write). Adds security-definer helpers `get_sponsor_rotary_club_id()`, `club_has_ysd()`, `am_i_ysd()`. |
| `supabase/migrations/20260703000036_ysd_approval_flow.sql` | Drops the old any-rotarian-approves-any-advisor/rotarian policies. Adds: Rotarian approve/deny same-club Rotarian only; Rotarian approve/deny Advisor only if YSD of the sponsoring club (or no YSD assigned yet). |
| `supabase/migrations/20260703000037_seed_interact_club_sponsorships.sql` | Seeds `club_sponsorships` for all 26 Interact clubs -> their sponsoring Rotary club, matched by `club_name`. Rotaract club sponsorships are not yet seeded — pending the user's mapping. |
| `supabase/migrations/20260705000039_icc_flag.sql` | Adds `is_icc` boolean to `profiles` (default `false`, renamed to `is_ilts_organiser` by migration `000045`). Adds security-definer helper `am_i_icc()` (renamed `am_i_ilts_organiser()` by `000045`). RLS as shipped: any YSD can assign/unassign `is_icc` on any approved `member`/`bod`/`coordinator` profile platform-wide (not scoped to sponsored clubs) — superseded by `000045`. |
| `supabase/migrations/20260705000040_ilts.sql` | Creates `ilts_events` + `ilts_registrations` tables (separate from `events`/`registrations`) for the annual, Singapore-wide Interact Leadership Training Seminar. RLS: everyone approved reads events; only ICC (now ILTS organisers) creates/edits/deletes events; anyone with role `member`/`bod`/`coordinator` can self-register/self-cancel (while still `registered`); ICC/organisers and YSD can read the full roster and mark attendance (`registered`/`present`/`absent`). |
| `supabase/migrations/20260716000041_ilts_open_registration.sql` | Replaces the `ilts_registrations` self-register policy from migration 000040 — drops the `role in ('member','bod','coordinator')` restriction so every approved role (including Teacher Advisors and Rotarians) can self-register for ILTS. Additive, doesn't edit the shipped 000040 file. |
| `supabase/migrations/20260716000042_ilts_multiday_election.sql` | Makes ILTS multi-day and adds the ICC election. Adds `num_days`/`election_day_number` to `ilts_events`. Creates `ilts_attendance` (per-day present/absent, replacing the single status on `ilts_registrations`), `ilts_election_roles` (any-Rotarian-created), `ilts_candidates` (interactor self-nomination gated on having a `present` `ilts_attendance` row for the event), `ilts_votes` (one per voter per role, gated the same way, ballots RLS-private), and the aggregate-only `public.ilts_vote_counts(p_role_id)` function used for the live tally. |
| `supabase/migrations/20260716000043_ilts_icc_rotarian_vote.sql` | Replaces the `ilts_votes` self-cast policy from migration 000042 — ICC and Rotarians can now vote regardless of `ilts_attendance`, everyone else still needs a `present` day. Candidacy (`ilts_candidates`) is unchanged, still attendance-gated. |
| `supabase/migrations/20260716000044_ilts_one_candidacy.sql` | Replaces the `ilts_candidates` self-nominate policy and drops self-withdraw — a member can only run for one role per ILTS election (not per role), and candidacy is immutable once cast. |
| `supabase/migrations/20260722000045_ilts_organiser_and_election_toggle.sql` | Renames `profiles.is_icc` → `is_ilts_organiser` and `am_i_icc()` → `am_i_ilts_organiser()`, re-pointing every dependent policy (`ilts_events`, `ilts_registrations`, `ilts_attendance`, `ilts_votes`). Replaces the YSD-only, role-restricted "manage icc flag" policy with "any Rotarian can assign/unassign `is_ilts_organiser` on any approved profile of any role." Adds an `ilts_events.rotarian update` policy so any Rotarian (not just organisers) can update events — needed for the new `election_enabled` toggle. Adds `ilts_events.election_enabled` (boolean, default `true`). Note: dropping `am_i_icc()` must cascade (`drop function ... cascade`), since it's still referenced by policies not yet dropped at that point in the script. |
| `supabase/migrations/20260723000046_ilts_election_toggle_organiser_only.sql` | Drops the `ilts_events: rotarian update` policy from `000045` — election toggling (and `ilts_events` updates generally) is now restricted to ILTS organisers only, not every Rotarian. `IltsElection.tsx`'s toggle button is gated on `is_ilts_organiser` instead of `role === 'rotarian'`. |
| `supabase/migrations/20260724000047_ysd_assignment_ysd_only.sql` | Adds the `profiles_enforce_ysd_assignment` `before update` trigger — blocks changes to `is_youth_services_director` unless the actor is the club's current YSD, except when the club has no YSD yet (bootstrap), where any Rotarian in that club may assign the first one. Needed because the pre-existing "rotarian approve same-club rotarian" RLS policy's `USING` clause didn't check `approved`, so it accidentally let any same-club Rotarian flip this column; RLS can't restrict a single column, hence the trigger. |
| `supabase/migrations/20260724000048_ilts_registration_and_candidacy_approval.sql` | Adds `ilts_registrations.approved` (boolean, default `false`) and `ilts_candidates.status` (`pending`\|`approved`\|`denied`, default `pending`). Adds `"ilts_registrations: organiser ysd delete"` so organisers/YSD can reject a pending registration (approving one reuses the existing organiser/YSD update policy). Adds `"ilts_candidates: organiser review"` so only ILTS organisers can update candidacy `status`. Re-points `"ilts_votes: self cast"` to additionally require the target candidate have `status = 'approved'`. |
| `supabase/migrations/20260725000049_add_rotaract_clubs.sql` | Adds the remaining 14 Rotaract clubs (Choa Chu Kang, North West, Raffles City, Singapore West (Healing Hands), ITE College Central/East/West, NTU, NUS, Ngee Ann Polytechnic, SIT, SMU, Singapore Polytechnic, SUTD) beyond the original 3 (Singapore, Singapore City, Bukit Gombak), bringing the Rotaract total to 17. |
| `supabase/migrations/20260726000050_ilts_election_default_closed.sql` | Flips `ilts_events.election_enabled`'s column default from `true` to `false` — new ILTS events now start with their election closed until an organiser opens it via `IltsElection.tsx`. Does not touch existing rows' values. |
| `supabase/migrations/20260727000051_ilts_voting_delegates.sql` | Creates `ilts_voters` (`ilts_event_id`, `club_id`, `volunteer_id`), unique on `(ilts_event_id, club_id)` so each school has exactly one voter per event. RLS: authenticated read, ILTS-organiser-only write. Adds `public.am_i_assigned_voter(p_event_id)` security-definer helper. Replaces the `ilts_votes: self cast` policy from `000048` — interactors must now be their school's assigned voter to vote (organisers/Rotarians still exempt at this point, unchanged from `000043`/`000045` — narrowed further by `000052`); the old "any `present` `ilts_attendance` day" rule is gone. |
| `supabase/migrations/20260728000052_ilts_votes_rotarian_only_exempt.sql` | Narrows the `ilts_votes: self cast` policy from `000051` — drops the ILTS-organiser exemption from voting, leaving Rotarians as the only role exempt from the voter-assignment requirement. An organiser who isn't also a Rotarian must now be assigned as their school's voter (same as any interactor/rotaractor) to cast a vote. |
| `supabase/migrations/20260729000053_ilts_votes_fix_candidate_check.sql` | Bugfix, live since `000048`: the `ilts_votes: self cast` policy's candidate-approval `EXISTS` subquery referenced the bare column `candidate_id` inside a `from public.ilts_candidates c` scope, which Postgres resolved to `ilts_candidates.candidate_id` (a `profiles.id`) instead of the intended outer `ilts_votes.candidate_id` — compiling to `c.id = c.candidate_id`, comparing a candidate row's own PK to its own `candidate_id`, which is never true for real data. This silently made the "candidate must be approved" check always false, so **no vote could ever be cast** regardless of voter/organiser/Rotarian status. Fixed by qualifying both `candidate_id` and `role_id` with `ilts_votes.` explicitly. |
| `supabase/migrations/20260730000054_add_invictus_interact_club.sql` | Adds a 27th Interact club: "Invictus International School — Centrium Square," stored as a bare institution name (no `Interact Club of` prefix), matching the convention used by every other seeded Interact club. |
| `supabase/migrations/20260730000055_seed_invictus_sponsorship.sql` | Seeds the `club_sponsorships` row for the Invictus club (000054) → Rotary Club of Singapore. Same join-on-`club_name` + `NOT EXISTS` pattern as 000037. |
| `supabase/migrations/20260801000056_super_admin_global_approvals.sql` | Adds `profiles.is_super_admin` (boolean, default `false`) and `public.am_i_super_admin()` security-definer helper. Adds `profiles: super admin approve`/`profiles: super admin deny` policies letting a flagged profile update/delete any pending `member`/`advisor`/`rotarian` row regardless of club, bypassing every other approval-scoping policy. Does **not** grant the flag to anyone — the three super admin accounts are set by hand in the SQL Editor so they aren't advertised in this public repo. No UI exists to grant/revoke this flag by design. |
| `supabase/migrations/20260802000057_block_edu_email_signup.sql` | Recreates `handle_new_user()` to reject (raise exception) any signup email matching `\.edu(\.[a-z]{2,})?$` before inserting the profile row — enforces the "no school/edu email" rule at the DB trigger level, closing the bypass where calling `supabase.auth.signUp()` directly (with the public anon key) skipped the client-side Zod check and the `send-signup-otp` edge-function check entirely. Broadened from the prior Singapore-only `.edu.sg` pattern to any country's `.edu`/`.edu.<cc>` domain. |
| `supabase/migrations/20260803000058_rotarian_delete_any_profile.sql` | Adds `"profiles: rotarian delete any"` — any approved Rotarian (`get_my_role() = 'rotarian' and is_approved()`) can delete any profile row, of any role and any approval status, not just pending signups. Backs the new delete action on `AuditLog.tsx`. Super admins are covered too since `is_super_admin` is a flag layered on top of the `rotarian` role, not a separate one. |
| `supabase/migrations/20260804000059_super_admin_manage_roles.sql` | Adds `"profiles: super admin manage roles"` — lets a super admin update any approved profile regardless of its current role, closing the gap where `"profiles: super admin approve"` (migration `000056`) only covered rows whose current role was `member`/`advisor`/`rotarian` (so it couldn't touch an already-approved `bod`/`coordinator` row). Backs the inline role-change `<select>` on `AuditLog.tsx`. Superseded in practice by `000060`'s full bypass, but kept as its own migration. |
| `supabase/migrations/20260805000060_super_admin_full_bypass.sql` | Adds a `for all` "super admin bypass" policy (`using`/`with check` both `public.am_i_super_admin()`) to every user-data table — `profiles`, `clubs`, `events`, `registrations`, `event_collaborating_clubs`, `event_feedback`, `club_sponsorships`, all seven `ilts_*` tables, `projects`, `project_media`. A super admin can now create/read/update/delete any row on any of these tables, fully bypassing club/sponsorship/YSD/ILTS-organiser scoping. Permissive policies OR together, so this sits alongside every existing scoped policy without editing them. Deliberately excludes `otp_verifications` (internal OTP storage, not app data). Each table is wrapped in its own `to_regclass(...) is not null` guard inside a `do $$ ... $$` block — this project's migrations are applied manually and out of order across environments, so a project missing a newer table (e.g. `event_feedback` from migration `000027`) would otherwise abort the whole script's transaction and silently roll back every policy created earlier in the same run. |
| `supabase/migrations/20260805000061_ysd_trigger_super_admin_bypass.sql` | Adds a `public.am_i_super_admin()` escape hatch as the first check inside the `enforce_ysd_assignment()` trigger function (migration `000047`), which is a `before update` trigger and therefore isn't covered by the RLS bypass in `000060` — a super admin can now reassign `is_youth_services_director` for any Rotary club, not just one they already run or are YSD of. |
| `supabase/migrations/20260806000062_pdpa_consent.sql` | PDPA consent audit trail. Adds `registration_consent_at`, `declaration_accepted_at`, `consent_version` to `profiles`. Recreates `handle_new_user()` to stamp both timestamps with server-side `now()` when the corresponding auth-metadata flag is `'true'` — **and carries forward the `.edu` email rejection from migration `000057`**, since `create or replace function` replaces the whole body and would otherwise silently drop it (which is exactly what an earlier draft of this migration did on the live database). Adds the `profiles_enforce_consent_append_only` before-update trigger so an existing consent timestamp can never be altered or cleared (no super-admin bypass, unlike `000061`). Any future migration touching `handle_new_user()` must preserve both the edu check and the consent stamping. |
| `supabase/migrations/20260716000044_ilts_one_candidacy.sql` | Replaces the `ilts_candidates` self-nominate policy and drops self-withdraw — a member can only run for one role per ILTS election (not per role), and candidacy is immutable once cast (no more withdraw/switch). |
| `supabase/migrations/20260726000063_profile_prefix.sql` | Adds `profiles.prefix` (nullable text). Recreates `handle_new_user()` to stamp `prefix` from auth metadata alongside the existing role/approval defaults, `.edu` rejection, and consent stamping — carrying forward all three prior concerns per the rule of thumb in migration `000062`'s note. Does not attempt to split the prefix out of existing rows' `full_name` — those keep whatever they already had baked in. |
| `supabase/migrations/20260726000064_ilts_voter_status.sql` | Adds `public.ilts_voter_status(p_event_id)`, a security-definer function returning `(club_id, volunteer_id, role_id, has_voted)` for every assigned voter × election role of the given ILTS event. Self-checks the caller is an ILTS organiser or super admin (raises otherwise) since it has to read `ilts_votes` — normally RLS-private — to compute `has_voted`, but deliberately never returns `candidate_id`, so it can't be used to see who anyone voted for. Backs the new "Voter Status" tab in `IltsElection.tsx`. |
| `supabase/migrations/20260807000063_ilts_organiser_delete_role.sql` | Adds `"ilts_election_roles: organiser delete"` — lets an ILTS organiser (not just any Rotarian, per the pre-existing `000042` policy) delete a role, e.g. one added by mistake; cascades to that role's candidates and votes. Note: numbered `000063`, colliding with `20260726000063_profile_prefix.sql` — both must be applied, the collision is filename-only. |
| `supabase/migrations/20260808000065_ilts_candidacy_renominate_after_denial.sql` | Bugfix: the `ilts_candidates: self nominate` policy from `000044` counted a candidacy row of *any* status — including `denied` — against the "one candidacy per election" rule, so a candidate denied for one role (e.g. self-nominated for the wrong one by mistake) was permanently locked out of running for any role in that election. Excludes `denied` rows from that check, and adds `"ilts_candidates: self delete denied"` so a candidate can clear their own denied row and re-nominate for that exact same role too (blocked otherwise by the `(role_id, candidate_id)` unique constraint). `IltsElection.tsx`'s `myCandidacyRole` and per-role `myCandidacy` now both ignore denied rows, and `handleRun()` deletes a stale denied row for that role before re-inserting. |
| `supabase/migrations/20260809000066_ilts_votes_organiser_exempt.sql` | Restores the ILTS-organiser exemption from voter assignment that `000052` had dropped — rewrites `"ilts_votes: self cast"` to allow a Rotarian **or** an ILTS organiser (`am_i_ilts_organiser()`) to vote without being their school's assigned voter, same as before `000052`. `IltsElection.tsx`'s `canVote` updated to `isVoter \|\| isRotarian \|\| isOrganiser`. |
| `SETUP_AUTH.md` | Setup guide for Supabase auth, migrations, and testing. |
| `public/rotary-logo-full.png` | Official Rotary "Clubs in Singapore" logo lockup (white text, gold gear) — for the navy `#17458f` background. Used across auth pages and the dashboard sidebar/top bar. |
| `public/interact-logo.png` | Official Interact "Clubs in Singapore" logo lockup (white text, white gear) — for the navy background. Used on the Login page. |
| `public/rotaract-logo.png` | Official Rotaract "Clubs in Singapore" logo lockup (white text, white gear) — for the navy background. Used on the Login page. |

---

## Current State

Features 1–12 are complete, plus all dashboard sub-pages (profile, My Hours, Club Stats, Volunteer Queue, Hour Tracking, Audit Log). Feature 13 (Final polish + Vercel deployment) is not started.

Notes / current state:
- All migrations under `supabase/migrations/` must be applied manually via the Supabase SQL Editor — they are not auto-applied by the CLI in this project.
- The `club_type` enum has three values: `Interact | Rotaract | Rotary`. Migrations `000008`, `000009`, `000011`, `000012`, `000013` must all be run.
- Sign-up flow is role-first: selecting a role filters the club dropdown to the matching club type. Teacher Advisors see an intermediate "Interact / Rotaract" toggle before the club list appears.
- **Member sign-ups are no longer auto-approved** (migration `000013`). New interactors see the awaiting-approval screen until an Advisor or BOD approves them.
- After login, users route to `/dashboard` → `DashboardRedirect` → `/dashboard/{role}`. Dashboard shells show placeholder stat cards.
- Event feed is shared across all roles at `/dashboard/{role}/events`. RLS filters server-side — members see `is_public = true` OR same club; advisors/rotarians see all.
- BOD members can create events (`/dashboard/bod/create-event`) and edit/delete their club's events (`/dashboard/bod/edit-event/:eventId`). Coordinator is assigned from the club's approved members.
- Registration open/close is controlled by `registration_open` (boolean) + optional `registration_deadline` (timestamptz). The effective open state is `registration_open AND (deadline IS NULL OR now() < deadline)`.
- Coordinator Queue lives at `/dashboard/coordinator-queue/:eventId` (route allows `bod` and `coordinator` roles, but the component enforces coordinator-only — the earlier BOD read-only view has been removed). Flow: Pending → approve/deny → Attendees tab → mark Present/Absent → log check-in/check-out → hours auto-calculated.
- Approval chain: interactor signs up → Advisor or BOD approves (`/dashboard/advisor/club-members`, `/dashboard/bod/club-members`) → BOD signs up → Advisor approves (same Club Members page, Pending tab) → Advisor signs up → Rotarian approves (`/dashboard/rotarian/advisor-approvals`).
- BOD can demote a BOD member back to `member` via the ClubDirectory BOD tab (`/dashboard/advisor/club-members`). Advisor can also demote.
- ClubStats (`/dashboard/bod/stats`, `/dashboard/advisor/stats`) reads volunteer hours via the cross-club RLS policy (migration `000021`) — hours are attributed to the volunteer's home club, not the event's host club.
- Resend email (via `send-approval-email` Edge Function) fires on every approve / deny / promote. Currently sending from `onboarding@resend.dev` — swap `FROM_EMAIL` and redeploy once a domain is verified.
- Advisor dashboard shows the advisor's own club name (fetched from `clubs` table) in the welcome hero.
- BOD Approvals page (`/dashboard/advisor/approvals`) still exists as a standalone route but is not in the advisor sidebar — the Club Members page (`/dashboard/advisor/club-members`) supersedes it.
- Forgot-password / reset flow: `supabase.auth.resetPasswordForEmail()` on Login page sends Supabase's own system email (not Resend). The link opens `/reset-password` which listens for the `PASSWORD_RECOVERY` auth event and calls `supabase.auth.updateUser()`. To route reset emails through Resend, configure a custom SMTP relay in Supabase Dashboard → Auth → SMTP Settings.
- Global Analytics (`/dashboard/advisor/analytics`, `/dashboard/rotarian/analytics`) shows cross-club stat cards, top-5 hours bar chart, and a full club breakdown table. Advisors also see a "My Club Members" tab with per-member hours, events registered/attended, and attendance rate.
- Member Search (`/dashboard/advisor/search`, `/dashboard/rotarian/search`) lists all approved users across all clubs; selecting one opens a sticky detail panel with full participation history and summary stats.
- Coordinator RLS (migrations 000016, 000017) now lets the assigned coordinator edit and delete their own event. The approved-profile read policy (migration 000015) lets any authenticated user see basic info on approved profiles — needed for event card coordinator names and coordinator queue member details.
- **Youth Services Director (YSD) + club sponsorships (migrations 000034–000037, not yet applied to Supabase as of 2026-07-03):** Rotary clubs now sponsor specific Interact/Rotaract clubs via `club_sponsorships`. Each Rotary club can designate one approved Rotarian as YSD (`/dashboard/rotarian/club-members`). Advisor sign-up approval now routes to that YSD specifically (falling back to any Rotarian in the sponsoring club if no YSD is set), and Rotarian-approves-Rotarian is now scoped to same-club only — both previously open to any Rotarian platform-wide. Migration `000037` seeds sponsorships for all 26 Interact clubs. **Still pending:** the 17 Rotaract clubs' sponsoring Rotary clubs still need to be seeded in a follow-up migration once the user provides that mapping.
- **ILTS Organiser + ILTS (migrations 000039–000048, apply status must be confirmed against the live Supabase project):** Formerly "ICC" — migration `000045` (2026-07-22) renamed `profiles.is_icc` to `is_ilts_organiser` and opened up assignment: any Rotarian (not just the YSD) can now flag/unflag any approved profile of any role — interactors, rotaractors, Teacher Advisors, other Rotarians — as an ILTS organiser via `/dashboard/rotarian/ilts-organisers` (`IltsOrganisers.tsx`, formerly `IccMembers.tsx`). Still platform-wide and multi-holder (no single-holder invariant like YSD). ILTS organisers run **ILTS** (Interact Leadership Training Seminar), a Singapore-wide, **multi-day** annual event tracked in `ilts_events`/`ilts_registrations`/`ilts_attendance` tables, deliberately separate from the club-scoped `events`/`registrations` system. The `/dashboard/ilts` tab is visible to every role: an ILTS organiser creates the yearly event (e.g. "ILTS 2026") with a start date, number of days, and an optional election day; every approved role (interactors, BOD, coordinators, Teacher Advisors, Rotarians) can self-register (migration `000041` opened this beyond youth roles), but as of migration `000048` a new registration defaults to `approved = false` and shows as "Pending approval" until an organiser/YSD approves it in `IltsAttendance.tsx`'s new "Registrations" tab — only approved registrants appear on the attendance roster or can be marked present/absent. If an election day is set, everyone gets an "Election" link to `/dashboard/ilts/:eventId/election`: only ILTS organisers can toggle `ilts_events.election_enabled` on/off from that page to open or close the election independent of the configured day (migration `000045` first let any Rotarian do this, `000046` narrowed it to organisers-only) — while closed, running and voting are hidden client-side and a banner explains the closure, though results stay viewable; any Rotarian adds election roles (`ilts_election_roles`); interactors marked present on any ILTS day can self-nominate (`ilts_candidates`, defaulting to `status = 'pending'` as of `000048`) but no longer appear on the ballot until an ILTS organiser approves the candidacy in the new "Election Approval" tab; everyone who attended any day can cast one vote per role (`ilts_votes`, DB-enforced since `000048` to only accept votes for `approved` candidates) — ballots are RLS-private, and the live tally (`VoteBarChart`) is read only through the aggregate-only `ilts_vote_counts()` function.
- **`PendingApprovals.tsx` blank-page bug (fixed 2026-07-15):** the empty-state check compared against the unfiltered `profiles` fetch (all pending advisor/rotarian accounts platform-wide) instead of the per-section, per-club-filtered `advisorPending`/`rotarianPending` arrays actually rendered. When there were pending accounts elsewhere but none the current Rotarian could act on, the page silently rendered nothing instead of the "All caught up" empty state. Now checks `advisorPending.length === 0 && rotarianPending.length === 0`.
- **Rotaract club expansion (2026-07-23, migration `000049`, not yet applied to Supabase):** grew from 3 to 17 Rotaract clubs (14 new: Choa Chu Kang, North West, Raffles City, Singapore West (Healing Hands), and 10 tertiary-institution clubs — ITE College Central/East/West, NTU, NUS, Ngee Ann Poly, SIT, SMU, Singapore Poly, SUTD). Total clubs platform-wide is now 56 (26 Interact + 17 Rotaract + 13 Rotary). Login/SignUp split-panel club-count badges updated from 3 → 17. Sponsorship mapping for the 14 new clubs is not yet seeded (see YSD/club-sponsorships note above).
- **Delete ILTS event (2026-07-23, `Ilts.tsx`):** each event card shows a trash-icon delete control, gated on `profile.is_ilts_organiser` only (not the YSD), matching the existing DB-level `ilts_events: icc delete` RLS policy — the UI just exposes a capability the database already restricted. Inline two-step confirm ("Confirm"/"Cancel") plus a warning that deletion cascades to that event's registrations, attendance, election roles, candidates, and votes.
- **Elections default closed (2026-07-23, migration `000050`):** `ilts_events.election_enabled`'s column default flipped from `true` to `false`, so newly created ILTS events start with voting/running closed until an organiser explicitly opens the election via the toggle in `IltsElection.tsx`. `CreateIlts.tsx` never set this column explicitly, so it always relied on the DB default. Existing events' current `election_enabled` values are untouched by the migration. The client-side fallback in `IltsElection.tsx` (`event?.election_enabled ?? …`, used only for the instant before the event loads) was updated from `?? true` to `?? false` to match.
- **One vote per school via assigned voters (2026-07-23, migration `000051`):** replaces "anyone marked present on any ILTS day can vote" with "each school gets exactly one vote, cast by a voter an ILTS organiser assigns." New `ilts_voters` table, unique on `(ilts_event_id, club_id)`, is the actual enforcement — assignment is an upsert on that same key, so picking a new voter for a school silently replaces the old one. Organisers assign from `IltsAttendance.tsx`'s existing roster (per-row "Set as voter"/"Reassign voter" button, or "Unassign" + gold badge once someone is assigned) — nothing requires the assignee to actually be marked `present`, since the organiser is trusted to pick from people they can see on the roster. Candidacy (`ilts_candidates`, still gated on a `present` `ilts_attendance` day) is untouched.
- **Voting exemption narrowed to Rotarians only (2026-07-28, migration `000052`):** the `canVote` rule from `000051` originally exempted both ILTS organisers and Rotarians from needing a voter assignment. `000052` drops the organiser half of that — an ILTS organiser who isn't also a Rotarian must now be assigned as their school's voter, same as any interactor/rotaractor. `IltsElection.tsx`'s `canVote` is now `role === 'rotarian'` OR `isVoter` (a lookup against `ilts_voters` for the current user + event), no `is_ilts_organiser` check. Enforced DB-side via the rewritten `ilts_votes: self cast` policy, not just client-side.
- **`ilts_votes: self cast` candidate-approval check was silently broken since 000048 (found + fixed 2026-07-29, migration `000053`):** the policy's `EXISTS` subquery used a bare `candidate_id` reference inside `from public.ilts_candidates c`, which Postgres bound to `ilts_candidates.candidate_id` (the candidate's own `profiles.id`) instead of the outer `ilts_votes.candidate_id` it was meant to check — so the compiled check was `c.id = c.candidate_id`, comparing a row's own PK against an unrelated FK, never true for real data. Every vote insert failed RLS with a generic "new row violates row-level security policy" error, for every voter type, since the policy was introduced. Root-caused by manually inspecting `pg_get_expr(polwithcheck, polrelid)` for the live policy (column-shadowing bugs like this don't show up by reading the migration SQL alone — Postgres's actual name resolution has to be checked against the deployed policy). Fixed by qualifying the column as `ilts_votes.candidate_id`.
- **Invictus International School — Centrium Square added as a 27th Interact club (2026-07-30, migration `000054`):** stored as a bare institution name with no `Interact Club of` prefix, matching every other seeded Interact club.
- **Super admin global approvals (2026-07-24, migration `000056`, recreated 2026-08-01 after being accidentally deleted from an earlier commit):** three specific Rotarian accounts (not listed here — repo is public) are flagged `profiles.is_super_admin = true`, granting them platform-wide approve/deny power over every pending `member`, `advisor`, and `rotarian` sign-up — not just their own club or sponsored clubs. `PendingApprovals.tsx` detects the flag and switches to an unscoped fetch (adding a "Member Requests" section that never appears for ordinary Rotarians) plus a gold "Super Admin" badge next to the page title. Enforced DB-side via the `profiles: super admin approve`/`deny` policies, not just client-side — a non-flagged Rotarian hitting the same table still only gets the normal same-club/YSD-scoped rows. There's intentionally no UI to grant or revoke this flag; it's set only by hand in the SQL Editor. Note: this migration has been renumbered twice due to filename collisions with unrelated externally-added migrations (`000054` → `000055` → `000056`), and the `000055`-numbered `.sql` file was accidentally deleted entirely in a later commit that kept only the CLAUDE.md description — the migration was rewritten (idempotently, with `add column if not exists` / `drop policy if exists`) as `000056`.
- **Denied signups now fully freed for re-signup (2026-08-02, `admin-delete-account` Edge Function, initially named `deny-signup`):** denying a `member`/`advisor`/`rotarian`/`bod` signup previously only deleted the `profiles` row client-side — the `auth.users` row survived (unique on email), so a denied applicant's email was permanently blocked from ever signing up again, even for a fixable mistake like picking the wrong club. All four deny handlers (`PendingApprovals.tsx`, `BodApprovals.tsx`, `ClubDirectory.tsx`, `bod/ClubMembers.tsx`) now call the Edge Function instead: it deletes the `profiles` row using the caller's own JWT (so the existing RLS approval-chain policies remain the real authorization check — a 0-row result means "not authorized," returned as a 403), then uses the service role to `auth.admin.deleteUser()` the corresponding auth account. Requires `supabase functions deploy admin-delete-account` (no new secrets — reuses `SUPABASE_SERVICE_ROLE_KEY`, already set for `delete-account`).
- **Audit Log: any-account delete for Rotarians + super admins (2026-08-03, migration `000058`, function renamed `deny-signup` → `admin-delete-account`):** extends the same "delete profile + delete auth user" mechanism from the deny flow to `AuditLog.tsx` — every row now gets a "Delete" action (inline two-step confirm/cancel, hidden on the viewer's own row) letting any approved Rotarian (super admins included, since that's a flag on the rotarian role, not a separate one) remove *any* account platform-wide, approved or pending, any role — not just pending signups like the existing approval-chain delete policies. New RLS policy `"profiles: rotarian delete any"` is the actual authorization boundary; the Edge Function was renamed from `deny-signup` to `admin-delete-account` to reflect that it's no longer solely about denying pending signups. The four existing deny handlers were updated to call the new function name — no behavior change for them, since the RLS check they rely on (the approval-chain delete policies) is untouched.
- **Super admin: full platform bypass + role management (2026-08-04/05, migrations `000059`–`000061`):** extends the super admin flag from just approvals into "can do everything." (1) `AuditLog.tsx`'s Role column becomes an inline `<select>` for super admins (any role except their own row), backed by `000059`/`000060`. (2) `000060` adds a blanket RLS bypass to every user-data table, so a super admin can act on any club's data regardless of the normal BOD/coordinator/advisor/YSD/ILTS-organiser scoping. (3) Client-side gates were opened up to match, since RLS allowing a write is useless if the UI never lets you reach it: `ProtectedRoute.tsx` lets `is_super_admin` through any `allowedRoles` check; `EventFeed.tsx`'s `canManage` (Edit/Delete/Manage Attendees) and `EditEvent.tsx`'s access + save/delete queries (now scoped to the event's own `host_club_id` via local state instead of the actor's `club_id`, so they work cross-club) accept super admins; `CoordinatorQueue.tsx` admits super admins alongside the assigned coordinator/host BOD; `Ilts.tsx`, `CreateIlts.tsx`, `IltsAttendance.tsx`, `IltsElection.tsx` all treat `is_super_admin` as equivalent to `is_ilts_organiser`; `RotarianClubMembers.tsx` (YSD assignment) gained a Rotary-club selector so a super admin can manage YSD for any Rotary club, not just their own, backed by the `000061` trigger bypass since `enforce_ysd_assignment()` is a `before update` trigger and isn't covered by RLS policies. (4) `PendingApprovals.tsx`'s super-admin unscoped view now also fetches pending `bod` sign-ups (a "BOD Requests" section) alongside member/advisor/rotarian — previously bod approvals were only reachable per-club via the advisor's `ClubDirectory.tsx`. `ClubDirectory.tsx`/`bod/ClubMembers.tsx`/`BodApprovals.tsx` were intentionally left as-is (still scoped to the viewer's own club) since `PendingApprovals.tsx` + `AuditLog.tsx` already cover super admin's account-management needs platform-wide.
- **School/edu email block widened + moved server-side (2026-08-02, migration `000057`):** the "no school email" rule previously only matched Singapore's `.edu.sg` and only ran client-side (`src/lib/emailValidation.ts`'s Zod refine) and in the `send-signup-otp` edge function — neither of which sits on the actual account-creation path. Since the sign-up page uses the public Supabase anon key, anyone could call `supabase.auth.signUp()` directly, skipping the OTP step (and its edge-function check) entirely, and register with any `.edu`/`.edu.<cc>` address (e.g. `lotusbridge.edu.sg`). Fixed two ways: (1) broadened the regex from `\.edu\.sg$` to `\.edu(\.[a-z]{2,})?$` in both `emailValidation.ts` and `send-signup-otp` so any country's school/edu domain is caught, and (2) migration `000057` recreates `handle_new_user()` to `raise exception` on a matching email before inserting the profile row — real enforcement at the DB trigger level, so the client/edge-function checks are now just a UX nicety, not the actual gate. Because the trigger fires in the same transaction as the `auth.users` insert, a rejected signup rolls back cleanly (no orphaned auth user either).
- **PDPA consent gate on sign-up (2026-08-06, migration `000062`):** sign-up now has two mandatory consent checklists, both in `src/components/signup/ConsentChecklist.tsx`. The 5-item **Registration Consent** block sits above the sign-up form's submit button (relabelled "Send Verification Email") and blocks the OTP request until every box is ticked. After the code is verified, a new `declaration` step shows the 4-item **Account Creation Declaration** with a "Create My Account" button — `supabase.auth.signUp()` moved out of the OTP handler into this step, so no auth user or profile row exists until both checklists are accepted. A side benefit of the split: the OTP is single-use and consumed at verification, so a failed `signUp` previously stranded the user on the OTP step with a dead code; now they can retry from the declaration step without resending. Acceptance is recorded on `profiles` (`registration_consent_at`, `declaration_accepted_at`, `consent_version`) — stamped server-side by `handle_new_user()`, append-only via trigger. **Still pending:** `PRIVACY_POLICY_URL` / `TERMS_OF_USE_URL` in `ConsentChecklist.tsx` are empty because no Privacy Policy or Terms of Use document/route exists yet — the checkbox saying "I have read and agree to the Privacy Policy and Terms of Use" currently points at nothing readable, which is the weakest link in the consent chain. Consent status is also not yet surfaced anywhere in the UI (e.g. `AuditLog.tsx`).
- **`handle_new_user()` is now edited by two independent feature lines — check it before recreating it (2026-08-06):** an earlier draft of the consent migration was numbered `000056` and rebuilt `handle_new_user()` from the migration `000013` body, which predates the `.edu` email rejection added by `000057`. Because `create or replace function` swaps the entire body, applying that draft silently reverted the DB-level school-email block on the live database while leaving the client-side Zod check in place — so sign-up still *looked* protected, but the actual gate (the one `000057` existed to add, since the client checks sit off the account-creation path) was gone. Caught by reading `select prosrc from pg_proc where proname = 'handle_new_user'` on the live DB, not by reading the migration files. Renumbered to `000062` with the edu check folded back in. **Rule of thumb:** `handle_new_user()` owns four concerns now — role/approval defaults (`000013`), the `.edu` rejection (`000057`), consent stamping (`000062`), prefix stamping (`000063`). Any migration recreating it must carry all four, and since this project applies migrations by hand, nothing will catch a dropped one.
- **Sign-up "Title" separated from full_name (2026-07-26, migration `000063`):** the sign-up form's Title dropdown (Professor/Doctor/Mr/Ms/Mrs) previously got concatenated into `full_name` at sign-up (`buildDisplayName()` in the old `SignUp.tsx`), so a user editing their name in `ProfileCard.tsx` was unknowingly editing their title too, since the UI had no way to tell the two apart in one string. Added `profiles.prefix` (nullable text) as its own column; `SignUp.tsx` now sends `prefix` separately in `signUp()` auth metadata and builds `full_name` from first/middle/last only (`buildFullName()`), while still combining prefix + name for the OTP/welcome email greetings via the new `formatDisplayName()` helper (`src/lib/utils.ts`). `ProfileCard.tsx`'s "Display Name" card gained a separate "Title" `<select>` that updates `profiles.prefix` independently of `full_name`. Every other place a person's name is displayed across the app was swept to render `formatDisplayName(person)` instead of raw `full_name`, with `prefix` added to the relevant Supabase `select()` calls. **Not retroactive:** rows created before this migration keep whatever they already had baked into `full_name` (their `prefix` column is null), since the old prefix words aren't reliably distinguishable from a first name after the fact.
- **ILTS "Voter Status" tab for organisers/super admins (2026-07-26, migration `000064`):** organisers previously had no way to check whether an assigned voter (`ilts_voters`) had actually cast their ballot yet, because `ilts_votes` rows are RLS-private — a regular query only lets you read your own vote. Added `public.ilts_voter_status(p_event_id)`, a security-definer RPC that self-checks the caller is an ILTS organiser or super admin, then returns `(club_id, volunteer_id, role_id, has_voted)` for every assigned voter × election role of that event — deliberately never the `candidate_id`, so organisers can chase down non-voters without being able to see anyone's actual vote. `IltsElection.tsx` gained a fourth tab, "Voter Status" (gated on the same `isOrganiser` flag as "Election Approval", which already covers both `is_ilts_organiser` and `is_super_admin`), showing a table of every assigned voter with a check/cross per election role and an overall "voted N/total" badge.
- **Denied election candidacy no longer a permanent lockout (2026-08-08, migration `000065`):** the `ilts_candidates: self nominate` policy's one-candidacy-per-election check (`000044`) counted rows of every status, so a candidate denied for one role — commonly from self-nominating for the wrong role by mistake — could never nominate for *any* role in that election again. Denied rows are now excluded from that check, and a new self-delete policy lets a candidate clear their own denied row to re-nominate for that exact same role too (otherwise blocked by the `(role_id, candidate_id)` unique constraint). `IltsElection.tsx` updated to match: `myCandidacyRole` and each role's `myCandidacy` ignore denied rows, `handleRun()` deletes a stale denied row for that role before re-inserting so retrying doesn't hit the unique constraint, and the Election Approval tab's per-role list now filters out `denied` rows entirely (`reviewableCandidates`) so a denied candidate doesn't linger there once the organiser has acted — it simply disappears until/unless the person re-nominates.
- **ILTS organisers exempt from voter assignment again (2026-08-09, migration `000066`):** reverses `000052` — an ILTS organiser can once again cast a vote without being assigned as their school's delegate voter, same as a Rotarian. `"ilts_votes: self cast"` now also allows `am_i_ilts_organiser()`; `IltsElection.tsx`'s `canVote` is `isVoter || isRotarian || isOrganiser`.
