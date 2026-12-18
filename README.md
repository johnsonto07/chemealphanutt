# Lecture Attendance

Compete with your friends on lecture attendance at https://presence.johnsonto.com. Next.js (App Router) + Supabase + Vercel.
Installable on phones (Share → Add to Home Screen on iPhone, Install app on Android).

## Local setup

1. `npm install`
2. Copy `.env.example` to `.env.local` and fill in the Supabase URL, anon key,
   service role (secret) key, and any random string for `CRON_SECRET`.
3. Run each file in `supabase/migrations/` in order in the Supabase SQL Editor.
4. `npm run dev` and open http://localhost:3000

`supabase/legacy/` holds the original 3-person version's SQL. `supabase/reset.sql`
removes it from a database before the new migrations run.

## Deployment

Vercel deploys `main` automatically. Environment Variables in the Vercel project:

- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`: server only. Used to hash check-in photos and delete old ones.
- `CRON_SECRET`: Vercel sends it to `/api/cleanup`, which runs daily (`vercel.json`) and
  deletes check-in photos older than 48 hours.

## How it works

- Classes: each person adds their own. Lectures are generated for dates that haven't
  started yet, skipping the dates in the `holidays` table. Removing a class deletes only
  future lectures.
- Check-in: the app opens the back camera (no photo library). Tapping Take photo captures
  the back camera, switches to the front camera for a selfie about a second later, and
  combines them into one JPEG with the selfie in the top-left corner. It's uploaded to the
  private `checkins` bucket. `/api/checkin` hashes it and calls `create_checkin`,
  which accepts it only between the lecture's start and end by the database clock. The
  phone's location is reduced to near campus yes/no (1.5 km from Sather Tower) and never
  blocks a check-in.
- Groups: join with the group's 4-character code (letters and numbers, typed on the
  Groups tab) or its invite link `/join/CODE`. One check-in counts in every group. Anyone sharing a group
  can see your lectures and check-ins, reject a check-in within 48 hours, and undo a
  cancellation within 48 hours.
- Leaderboard (`group_leaderboard`): attended / counted lectures within the group's dates,
  for this week (Monday start, Berkeley time) and overall.

## Speed

Vercel runs the server code in `pdx1` (Portland), next to the Supabase project in
`us-west-2` (Oregon). Pages check the login token locally with `getClaims` instead of
asking Supabase each time.

## Supabase auth settings

- Email provider on, "Confirm email" off.
- Custom SMTP through Resend (`smtp.resend.com`, port 465, user `resend`).
- Reset Password email template links to
  `{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=recovery`.
- Redirect URLs include `<site>/auth/confirm` for each site (localhost and Vercel).
