# RoadSOS

Premium mobile-first emergency assistance app built with React, Tailwind CSS, Supabase, and OpenStreetMap (Leaflet).

## Quick start

```bash
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) — the app renders centered at **430px** max width (mobile frame).

## Supabase setup

Run `supabase/schema.sql` in your [Supabase SQL Editor](https://supabase.com/dashboard) to create tables and RLS policies.

## Auth setup (required in Supabase Dashboard)

1. **Authentication → URL Configuration**
   - Site URL: `http://localhost:5173` (or your dev port)
   - Redirect URLs: `http://localhost:5173/auth/callback`, `http://localhost:5176/auth/callback`

2. **Authentication → Providers → Email**
   - Enable Email provider
   - For easiest testing: **disable “Confirm email”** (otherwise you must click the link before sign-in works)
   - Enable **Email OTP** if using “Sign in with email code”

3. **Authentication → Providers → Phone**
   - Requires **Twilio** (or another SMS provider). Without it, OTP sends return 200 but no SMS arrives — use **Email** instead.

4. Run `supabase/schema.sql` if profile save fails after login.

### Auth methods in the app

| Method | How |
|--------|-----|
| Email + password | **Email** tab → Sign In / Create Account |
| Email code | **Email** tab → “Sign in with email code” |
| Phone OTP | **Phone** tab (needs Twilio) |

## Environment

Copy `.env` (already configured) or set:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
Maps use **free OpenStreetMap** tiles (Carto dark) via Leaflet — no Google billing required.

## Routes

| Route | Screen |
|-------|--------|
| `/splash` | Splash |
| `/onboarding` | Onboarding |
| `/auth` | Phone / Email login |
| `/setup` | Profile setup |
| `/home` | Home |
| `/sos` | Emergency SOS |
| `/map` | Safe zones map |
| `/community` | Community |
| `/profile` | Profile |
