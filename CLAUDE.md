# Rotary Youth App — CLAUDE.md

Centralized volunteer management platform for the Interact Coordinating Committee (ICC) Singapore and Rotary Advisory Board. Connects all 27 Interact/Rotaract clubs across Singapore.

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
| `rotarian` | Super Admin (Rotary Singapore Master Administrator) | Highest authority. Global read/write/delete across all clubs. Manages chapters, audits all users, controls system settings. Not selectable on sign-up. |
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

- `member` → auto-approved on sign-up
- `bod` → requires Advisor approval (email sent via Resend)
- `advisor` → requires Rotarian approval (email sent via Resend)
- `rotarian` → manually activated by an existing Rotarian only
- `coordinator` → assigned by BOD (not self-selected)
- `alumni` → transitioned by BOD from outgoing BOD members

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
| email | Text | unique |
| club_id | UUID | FK → clubs |
| role | user_role enum | default `member` |
| approved | Boolean | default `false` |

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

### Key Triggers & Functions

- `handle_new_user()` — fires `after insert on auth.users`, creates the profile row from auth metadata, auto-approves `member` and `coordinator` roles
- `get_my_role()` — helper used in RLS policies
- `get_my_club_id()` — helper used in RLS policies
- `is_approved()` — helper used in RLS policies

All four functions are `SECURITY DEFINER` with `SET search_path = ''` (migration `000005`). Always use fully-qualified names (`public.profiles`, `public.user_role`, etc.) inside any new security-definer functions.

### RLS Summary

All four tables have RLS enabled. Policies enforce:
- Users always see their own profile and registrations
- Members see public events + their club's internal events
- BOD can create events for their own club
- Coordinators can manage registrations for their assigned events
- Advisors and Rotarians have read-all access across all tables
- Advisors approve BOD accounts; Rotarians approve Advisor accounts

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
| 10 | Approval workflow — Rotarian approves/denies Teacher Advisor and Rotarian account requests; expandable cards showing full name, email, club, club type | 🔄 Partial — Advisor→BOD approvals and Resend email notifications not yet built |
| 11 | Global analytics dashboard — advisor/rotarian view across all 27 clubs | ⬜ Not started |
| 12 | Interactor search — look up any member's full participation history | ⬜ Not started |
| 13 | PDF generation — recommendation letters and participation certificates | ⬜ Not started |
| 14 | QR code sign-in — generate QR per event, scan to auto-log attendance | ⬜ Not started |
| 15 | Final polish + Vercel deployment | ⬜ Not started |

---

## Clubs (current dropdown set — 20 Interact clubs)

The signup club dropdown was scoped to this curated list (Interact clubs) per product request. These are seeded via a migration file in `supabase/migrations/20260614000002_update_clubs.sql` — run it (or paste the SQL) in Supabase SQL Editor to apply.

- Anglo-Chinese Junior College
- Anglo-Chinese School (Independent)
- Bukit Gombak EAGLES Interact Club
- Catholic Junior College
- Duman Secondary
- Evergreen Secondary
- Global Indian International School
- Hwa Chong Institution
- Interact Club of Sembawang
- Jurong Pioneer Junior College
- Nanyang Junior College
- National Junior College
- NPS International School
- Punggol Secondary School
- Raffles Institution
- Tampines Meridian Junior College
- Tanjong Katong Girls' School
- Lotus Bridge International School
- Stamford American Interact Club
- Victoria Junior College

---

## UI Conventions

- Split-panel layout for all auth pages: left navy `#17458f` panel (desktop, `lg:flex`), right white/gray-50 form panel. Mobile collapses to single column with a compact logo header.
- Official Rotary International logo lives at `public/rotary-logo.webp`. Reference as `<img src="/rotary-logo.webp">`. Do **not** recreate it as an SVG.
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
| `src/pages/SignUp.tsx` | Feature 3. Zod schema, club fetch grouped by type, `SIGNUP_ROLE_OPTIONS` array (4 selectable roles), split-panel layout. |
| `src/pages/Login.tsx` | Login + forgot password page. On success navigates to `/dashboard`. |
| `src/pages/AwaitingApproval.tsx` | Awaiting approval screen for BOD/Advisor/Rotarian. |
| `src/context/AuthContext.tsx` | `AuthProvider` + `useAuth`. Listens to Supabase auth state, fetches `profiles` row, exposes `session`, `profile`, `loading`, `signOut`. |
| `src/components/ProtectedRoute.tsx` | Route guard. Redirects unauthenticated → `/login`, unapproved → `/awaiting-approval`, wrong-role → `/dashboard`. Accepts optional `allowedRoles`. |
| `src/layouts/DashboardLayout.tsx` | Shared dashboard shell. Navy sidebar (desktop) / top bar (mobile). Role-specific nav with "Soon" badges for unbuilt items. Exports `StatCard`. |
| `src/pages/dashboard/DashboardRedirect.tsx` | Reads `profile.role` from context, redirects to the correct role dashboard URL. |
| `src/pages/dashboard/MemberDashboard.tsx` | Youth member dashboard shell (Feature 5). |
| `src/pages/dashboard/BodDashboard.tsx` | BOD dashboard shell (Feature 5). |
| `src/pages/dashboard/CoordinatorDashboard.tsx` | Coordinator dashboard shell (Feature 5). |
| `src/pages/dashboard/AdvisorDashboard.tsx` | Teacher Advisor dashboard shell (Feature 5). |
| `src/pages/dashboard/RotarianDashboard.tsx` | Rotarian / Super Admin dashboard shell (Feature 5). |
| `src/pages/dashboard/events/EventFeed.tsx` | Features 6 + 8. Shared across all roles. Fetches events + user registrations in parallel. Filter tabs, search, skeleton loaders, event cards. BOD sees Open/Close reg toggle + Edit + Delete. Coordinator sees "Manage Attendees" button. Members see Register / status badge. |
| `src/pages/dashboard/events/CreateEvent.tsx` | Feature 7. BOD-only event creation form. Zod schema with cross-field deadline validation. Coordinator dropdown from club members. |
| `src/pages/dashboard/events/EditEvent.tsx` | Feature 7b. Pre-populates all fields via `reset()`. `toDatetimeLocal()` helper for UTC→datetime-local. Danger zone with two-step delete confirmation. |
| `src/pages/dashboard/events/CoordinatorQueue.tsx` | Feature 9. Pending tab (approve/deny applicants) + Attendees tab (mark present/absent, log check-in/check-out, auto-calculate hours). Only accessible to the event's assigned coordinator. |
| `src/pages/dashboard/rotarian/PendingApprovals.tsx` | Feature 10 (partial). Lists unapproved `advisor` and `rotarian` profiles grouped by role. Expandable accordion cards with full profile details. Approve sets `approved = true`; Deny deletes the profile. |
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
| `SETUP_AUTH.md` | Setup guide for Supabase auth, migrations, and testing. |
| `public/rotary-logo.webp` | Official Rotary International logo. Used as `<img>` in auth pages. |

---

## Current State

Features 1–10 (partial) are implemented. Features 11–15 are not started.

Notes / current state:
- All migrations under `supabase/migrations/` must be applied manually via the Supabase SQL Editor — they are not auto-applied by the CLI in this project.
- The `club_type` enum now has three values: `Interact | Rotaract | Rotary`. Migration `000008` seeds 26 Interact + 3 Rotaract + 1 Rotary club. Migration `000009` adds `absent` to `registration_status`. Both must be run.
- Sign-up flow is role-first: selecting a role filters the club dropdown to the matching club type. Teacher Advisors see an intermediate "Interact / Rotaract" toggle before the club list appears.
- After login, users route to `/dashboard` → `DashboardRedirect` → `/dashboard/{role}`. Dashboard shells show placeholder stat cards.
- Event feed is shared across all roles at `/dashboard/{role}/events`. RLS filters server-side — members see `is_public = true` OR same club; advisors/rotarians see all.
- BOD members can create events (`/dashboard/bod/create-event`) and edit/delete their club's events (`/dashboard/bod/edit-event/:eventId`). Coordinator is assigned from the club's approved members (role=`member`).
- Registration open/close is controlled by `registration_open` (boolean) + optional `registration_deadline` (timestamptz). Both columns were added in migration `000007`. The effective open state is `registration_open AND (deadline IS NULL OR now() < deadline)`.
- Coordinator Queue lives at `/dashboard/member/coordinator-queue/:eventId` (accessible via "Manage Attendees" button on the event card). Only the assigned coordinator can access it. Attendance flow: Pending → approve/deny → Attendees tab → mark Present/Absent → log check-in/check-out → hours auto-calculated.
- Rotarian "Advisor Approvals" page (`/dashboard/rotarian/advisor-approvals`) lists unapproved `advisor` and `rotarian` profiles. Expanding a card shows full name, email, club, and club type. Approve sets `approved = true`; Deny deletes the profile. Migration `000010` adds the required RLS policies.
- Advisor→BOD approvals and all Resend email notifications are not yet built (Feature 10 partial).

# Interact Clubs List
Anglo-Chinese Junior College
Anglo-Chinese School (Independent)
Anglo-Chinese School (International)
Bukit Gombak EAGLES
Catholic Junior College
Dunman Secondary School
Evergreen Secondary School
GIIS TOP TALK
Global Indian International School-Smart Campus
Hwa Chong Institution
Jurong Pioneer Junior College 
Lotus Bridge International School
Nanyang Junior College
National Jr College
NPS International School
One World International School
Overseas Family School
Punggol Secondary School
Raffles Institution
Sembawang 
Stamford American Interact Club
St. Joseph's Institution International
Tampines Meridian Junior College
Tanjong Katong Girls' School
Victoria Junior College
Yishun Junior College

# Rotaract Clubs List
Rotaract Club of Singapore
Rotaract Club of Singapore City
Rotaract Club of Bukit Gombak

# Rotary Clubs List
Rotary Club of Singapore