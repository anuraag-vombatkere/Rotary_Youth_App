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

| Role | Description | Permissions |
|---|---|---|
| `member` | Interactor / Rotaractor | View events, register to volunteer, see personal hours dashboard |
| `bod` | Board of Directors | All member permissions + create events, set visibility, assign coordinators |
| `coordinator` | Project Coordinator | Manage volunteer queue for their event, mark attendance, confirm hours |
| `advisor` | Teacher Advisor | Global analytics across all 27 clubs, search any interactor, approve/reject BOD accounts |
| `rotarian` | Super Admin | All advisor permissions + approve/reject advisor accounts, full audit access, generate recommendation letters and PDFs |

### Approval Chain

- `member` → auto-approved on sign-up
- `coordinator` → auto-approved on sign-up
- `bod` → requires Advisor approval (email sent via Resend)
- `advisor` → requires Rotarian approval (email sent via Resend)
- `rotarian` → manually activated by an existing Rotarian only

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
| 4 | Log in page + forgot password + awaiting approval screen | ⬜ Not started |
| 5 | Role-based routing — each role lands on a different dashboard shell | ⬜ Not started |
| 6 | Event feed — members see public events + their club's internal events | ⬜ Not started |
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

## Clubs (27 total)

Seeded in the `clubs` table. Verify this list against ICC Singapore records before going live.

**Interact clubs (21)**
- Anglo-Chinese School (Barker Road)
- Anglo-Chinese School (Independent)
- Anglo-Chinese Junior College
- Catholic High School
- CHIJ St. Nicholas Girls' School
- CHIJ St. Theresa's Convent
- Dunman High School
- Hwa Chong Institution
- Methodist Girls' School
- Nanyang Girls' High School
- National Junior College
- Raffles Girls' School
- Raffles Institution
- River Valley High School
- Rosyth School
- St. Andrew's Junior College
- St. Joseph's Institution
- Temasek Junior College
- Victoria Junior College
- Victoria School
- Woodlands Ring Secondary School

**Rotaract clubs (6)**
- Rotaract Club of NUS
- Rotaract Club of NTU
- Rotaract Club of SMU
- Rotaract Club of SIM
- Rotaract Club of Singapore Polytechnic
- Rotaract Club of Ngee Ann Polytechnic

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
| `src/pages/SignUp.tsx` | Feature 3. Zod schema, club fetch grouped by type, role ROLE_INFO map, split-panel layout. |
| `supabase/migrations/20260613000001_initial_schema.sql` | Full schema: enums, tables, RLS, triggers, 27-club seed. |
| `public/rotary-logo.webp` | Official Rotary International logo. Used as `<img>` in auth pages. |

---

## Current State

- Features 1, 2, and 3 are complete and live.
- Schema is deployed to Supabase (`your-project-ref`).
- `.env.local` is filled in with real Supabase credentials.
- Sign-up page is live at `/signup` with split-panel layout and official Rotary logo.
- Club list in the database needs to be verified against ICC Singapore records before go-live.
- Disable email confirmation in Supabase Auth settings so the approval flow works cleanly (members should be able to log in immediately after sign-up without clicking a confirmation email).
- Next: Feature 4 — log in page + forgot password + awaiting approval screen.
