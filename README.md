# Lecture Attendance

Compete with your friends on lecture attendance. Next.js (App Router) + Supabase + Vercel.
Installable on phones (Share → Add to Home Screen on iPhone, Install app on Android).

## Local setup

1. `npm install`
2. Copy `.env.example` to `.env.local` and fill in the Supabase URL and anon key.
3. Run each file in `supabase/migrations/` in order in the Supabase SQL Editor.
4. `npm run dev` and open http://localhost:3000

`supabase/legacy/` holds the original 3-person version's SQL. `supabase/reset.sql`
removes it from a database before the new migrations run.

## Deployment

Vercel deploys `main` automatically. It needs `NEXT_PUBLIC_SUPABASE_URL` and
`NEXT_PUBLIC_SUPABASE_ANON_KEY` set in the Vercel project's Environment Variables.

## Supabase auth settings

- Email provider on, "Confirm email" off.
- Custom SMTP through Resend (`smtp.resend.com`, port 465, user `resend`).
- Reset Password email template links to
  `{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=recovery`.
- Redirect URLs include `<site>/auth/confirm` for each site (localhost and Vercel).
