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
club_type:            Interact | Rotaract
user_role:            member | bod | coordinator | advisor | rotarian
registration_status:  pending | approved | denied | attended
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
| created_at | Timestamptz | |

**registrations**
| Column | Type | Notes |
|---|---|---|
| id | UUID PK | |
| event_id | UUID | FK → events |
| volunteer_id | UUID | FK → profiles |
| status | registration_status enum | default `pending` |
| hours_clocked | Numeric | nullable |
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
| 3 | Sign-up page — name, email, password, club dropdown, role selection, approval logic | ✅ Complete |
| 4 | Log in page + forgot password + awaiting approval screen | ✅ Complete |
| 5 | Role-based routing — each role lands on a different dashboard shell | ✅ Complete |
| 6 | Event feed — members see public events + their club's internal events | ✅ Complete |
| 7 | Event creation form — BOD only, visibility toggle, coordinator assignment | ⬜ Not started |
| 8 | Volunteer registration — one-click apply, creates pending registration record | ⬜ Not started |
| 9 | Coordinator queue — approve/deny volunteers, attendance sheet, hour confirmation | ⬜ Not started |
| 10 | Approval workflow — advisor approves BOD, rotarian approves advisor, Resend emails | ⬜ Not started |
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
| `src/pages/dashboard/events/EventFeed.tsx` | Feature 6. Fetches events with `clubs!host_club_id` join (RLS filters per role automatically). Filter tabs (Upcoming/Past/All), search, pulse skeletons, event cards with club/visibility/hours badges, empty state. Register button disabled (Feature 8). |
| `supabase/migrations/20260613000001_initial_schema.sql` | Full schema: enums, tables, RLS, triggers. |
| `supabase/migrations/20260614000002_update_clubs.sql` | Replaces clubs with the curated 20-club Interact list. |
| `supabase/migrations/20260614000003_fix_clubs_policy.sql` | Allows public reads on `clubs` (RLS policy). |
| `supabase/migrations/20260614000004_profiles_insert_policy.sql` | Allows `profiles` INSERTs required by the auth trigger. |
| `supabase/migrations/20260614000005_fix_trigger_search_path.sql` | Recreates all security-definer functions with `set search_path = ''` — required by Supabase for enum types and public schema tables to resolve correctly. |
| `SETUP_AUTH.md` | Setup guide for Supabase auth, migrations, and testing (generated during implementation).
| `public/rotary-logo.webp` | Official Rotary International logo. Used as `<img>` in auth pages. |

---

## Current State

Features 1–5 (scaffold, schema, sign-up, login + awaiting-approval, role-based routing + dashboard shells) are implemented in the repo.

Notes / current state:
- Migration files to update clubs and fix RLS policies exist under `supabase/migrations/` but must be applied to your Supabase project (via Supabase CLI or the SQL Editor) to take effect in your remote database.
- If you see "Could not load clubs" in the UI, ensure `.env.local` contains the correct `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, then restart the dev server. If clubs fail to appear, run the club migration and ensure the `clubs` table has a public select policy.
- The auth sign-up trigger `handle_new_user()` inserts into `profiles`. RLS must allow that insert — we've provided a `profiles: authenticated insert` policy migration to apply.
- After login, users are routed to `/dashboard` → `DashboardRedirect` reads `profile.role` and sends them to `/dashboard/{role}`. All dashboard shells currently show placeholder stat cards (all zeros) with "coming soon" notices.
- The sign-up role dropdown shows 4 options: Interactor, Rotaractor (both map to `member`), Teacher Advisor (`advisor`), Rotarian (`rotarian`). BOD and Coordinator are not self-selectable — they are assigned internally.
- Events feed is live at `/dashboard/{role}/events` for all roles. RLS handles per-role filtering server-side — members see `is_public = true` OR `host_club_id = their club`; advisors/rotarians see all events. The `EventFeed` component is shared across all roles.
- The `DashboardLayout` sidebar now has "Events" (or "All Events" / "My Events") as a live nav link for all roles; remaining items still carry the "Soon" badge.

Next: Feature 7 — Event creation form (BOD only, visibility toggle, coordinator assignment).
