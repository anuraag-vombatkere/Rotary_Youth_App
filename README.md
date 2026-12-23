# Rotary Youth App

A volunteer management platform for Singapore's Interact, Rotaract and Rotary clubs. Built by a team of three students in a project with the Rotary Club of Singapore.

**Status:** the app isn't currently hosted. The code is here to show how it was built.

## Features

- **Role-based dashboards** for members, board members, project coordinators, advisors and Rotarians
- **Approval flow** so new accounts are checked before they get access
- **Events:** creation, sign-ups, approvals, a shared calendar and QR code check-in
- **Service hours:** tracking for volunteers, with review by coordinators
- **Statistics** at club level and across all clubs
- **Project showcase** for clubs to share their work
- **Leadership training events** with attendance and elections
- **Consent records:** sign-up asks for consent under Singapore's Personal Data Protection Act (PDPA) and records when it was given

## Tech stack

| Area | Tools |
|---|---|
| Frontend | React, TypeScript, Vite, Tailwind CSS, shadcn/ui |
| Forms | React Hook Form and Zod |
| Backend | Supabase (Postgres, authentication and Edge Functions) |
| Email | Resend |

Access rules are enforced in the database with Postgres row-level security, as well as in the interface.

## Run it locally

You'll need your own Supabase project.

1. Run `npm install`.
2. Run `cp .env.example .env.local` and add your Supabase URL and anon key.
3. Apply the database migrations in `supabase/migrations/`.
4. Run `npm run dev`.

Use made-up data when testing. Email features also need a Resend API key, stored as a Supabase Edge Function secret.

## Project structure

- `src/pages/`: sign-up, login and dashboards for each role
- `src/components/`: shared interface components
- `supabase/migrations/`: database schema and access rules
- `supabase/functions/`: email, verification and account deletion
