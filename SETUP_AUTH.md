# Supabase Connection & Login/SignUp Setup Guide

## 📋 What's Been Built

### ✅ New Pages Created
1. **Login.tsx** (`/src/pages/Login.tsx`)
   - Sign in with email/password
   - Forgot password functionality
   - Split-panel layout with Rotary branding
   - Success message for newly registered users

2. **AwaitingApproval.tsx** (`/src/pages/AwaitingApproval.tsx`)
   - Shown to users pending role approval (BOD, Advisor, Rotarian)
   - Explains approval workflow and timeline
   - Auto-checks approval status and redirects when approved

3. **Updated SignUp.tsx**
   - Now links to Login page
   - Redirects auto-approved roles to `/login?registered=true`
   - Redirects approval-pending roles to `/awaiting-approval`

4. **Updated App.tsx**
   - Connected all auth routes to real components
   - Root `/` now redirects to `/login`

### ✅ Migrations & Database
- New migration file: `supabase/migrations/20260614000002_update_clubs.sql`
- Contains your 20 clubs (all Interact type)

---

## 🔗 Supabase Connection Steps

### Step 1: Ensure Environment Variables Are Set
Check your `.env.local` file at the project root:

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key-here
```

**Where to find these:**
1. Go to [Supabase Dashboard](https://supabase.com/dashboard)
2. Select your project: **`Rotary_Youth_App`**
3. **Settings** → **API** → Copy:
   - `Project URL` → `VITE_SUPABASE_URL`
   - `anon public` → `VITE_SUPABASE_ANON_KEY`

### Step 2: Apply Database Migrations

#### Option A: Using Supabase CLI (Recommended)
```bash
# Install Supabase CLI (if not already done)
npm install -g supabase

# Login to your Supabase account
supabase login

# Navigate to your project directory
cd path/to/Rotary_Youth_App

# Push migrations to remote database
supabase db push
```

The CLI will:
- Detect new migration files in `supabase/migrations/`
- Apply them to your Supabase PostgreSQL database
- Confirm success in the terminal

#### Option B: Manual SQL in Supabase Console
1. Go to [Supabase Dashboard](https://supabase.com/dashboard)
2. Your project → **SQL Editor**
3. Click **New Query**
4. Copy the entire content from `supabase/migrations/20260614000002_update_clubs.sql`
5. Paste and click **Run**

### Step 3: Verify Database Setup
In Supabase console:
1. **Table Editor** → Check `clubs` table
2. Should show your 20 clubs (all Interact type)
3. Check `profiles` table is empty (will populate on sign-up)

---

## 🚀 Testing the Auth Flow

### Prerequisites
- Dev server running: `npm run dev`
- `.env.local` configured with Supabase credentials
- Database migrations applied

### Test Signup → Auto-Approved (Member)
1. Navigate to `http://localhost:5173/signup`
2. Fill form:
   - **Name:** Jane Tan
   - **Email:** jane.member@example.com
   - **Password:** Password123
   - **Club:** Anglo-Chinese Junior College
   - **Role:** Member (Interactor/Rotaractor) ✓ Auto-approved
3. Click **Create account**
4. You'll be redirected to `/login?registered=true` with success message
5. Sign in with credentials
6. Should navigate to `/dashboard`

### Test Signup → Approval Pending (BOD)
1. Navigate to `http://localhost:5173/signup`
2. Fill form:
   - **Name:** John BOD
   - **Email:** john.bod@example.com
   - **Password:** Password123
   - **Club:** Raffles Institution
   - **Role:** BOD (Board of Directors) ⏳ Needs approval
3. Click **Create account**
4. You'll be redirected to `/awaiting-approval`
5. Shows "Account Pending — Awaiting Teacher Advisor approval"
6. **To test approval flow:** In Supabase, update the profile:
   ```sql
   update profiles
   set approved = true
   where email = 'john.bod@example.com';
   ```
   Then refresh the page → should redirect to `/dashboard`

### Test Login
1. Navigate to `http://localhost:5173/login`
2. Enter email/password of a registered user
3. Should log in successfully and redirect to `/dashboard`

### Test Forgot Password
1. Navigate to `http://localhost:5173/login`
2. Click **Forgot password?**
3. Enter your email
4. Supabase sends a reset link to your email (check spam folder)
5. Click the link in the email
6. (Note: Reset page not yet implemented, but email is sent)

---

## 📁 File Structure

```
src/
├── pages/
│   ├── SignUp.tsx           ← Existing, now links to Login
│   ├── Login.tsx            ← NEW: Login + forgot password
│   ├── AwaitingApproval.tsx ← NEW: Approval pending screen
│   └── placeholder.tsx      ← Still used for Dashboard
├── lib/
│   └── supabase.ts          ← Client (already configured)
└── ...

supabase/
├── migrations/
│   ├── 20260613000001_initial_schema.sql     ← Initial schema
│   └── 20260614000002_update_clubs.sql       ← NEW: Your 20 clubs
└── ...
```

---

## 🔐 Supabase Configuration Notes

### Email Confirmation
**Currently disabled** (as per CLAUDE.md):
- Users can log in immediately after sign-up
- No email confirmation required
- If you want to re-enable: Supabase console → **Auth** → **Providers** → **Email** → Toggle **Confirm email**

### Resend Email Service
- Ready for approval workflow (BOD → Advisor, Advisor → Rotarian)
- Configured via Supabase Edge Functions (not yet implemented)
- API key stored in Supabase secrets, never in frontend

### Row-Level Security (RLS)
- All tables have RLS enabled
- Policies enforce role-based access
- Users see only their own data + role-appropriate data

---

## 🧪 Database Schema (Current)

### Enums
```sql
club_type: 'Interact' | 'Rotaract'
user_role: 'member' | 'bod' | 'coordinator' | 'advisor' | 'rotarian'
registration_status: 'pending' | 'approved' | 'denied' | 'attended'
```

### Tables
- **clubs** — Club list (now has your 20 clubs)
- **profiles** — User profiles (created on auth sign-up trigger)
- **events** — Volunteer events
- **registrations** — Volunteer registrations

---

## 🛠️ Next Steps (After This)

1. **Feature 5:** Role-based dashboards
2. **Feature 6:** Event feed & filtering
3. **Feature 7:** Event creation (BOD only)
4. **Feature 8:** Volunteer registration
5. **Feature 9:** Coordinator queue & attendance
6. **Feature 10:** Approval workflow + Resend emails
7. **Feature 11:** Analytics dashboard (Advisor/Rotarian)

---

## ❌ Troubleshooting

### "Supabase is not configured" Error
- Check `.env.local` exists in project root (not in src/)
- Verify `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are filled
- Restart dev server: `npm run dev`

### Migrations Not Applying
- Ensure you've run `supabase db push`
- Check migration file syntax (SQL errors will show in terminal)
- Verify `.sql` file is in `supabase/migrations/` folder

### Clubs Not Appearing in Dropdown
- Check: `supabase.from("clubs").select()` in browser console
- Verify clubs were inserted in database
- Clear browser cache if stuck

### "Email already exists" on Sign-up
- Supabase requires unique emails
- Use a new test email or delete the user from Supabase Auth console

---

## 📞 Resources
- [Supabase Docs](https://supabase.com/docs)
- [Supabase Auth](https://supabase.com/docs/guides/auth)
- [Row-Level Security](https://supabase.com/docs/guides/auth/row-level-security)
- [Supabase CLI](https://supabase.com/docs/reference/cli/introduction)
