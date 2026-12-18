-- Run ONCE in the Supabase SQL Editor on switchover day, before the new migrations.
-- Deletes everything from the old 3-person version, including all user accounts.
-- Afterwards, empty and delete the "notes" bucket under Storage in the dashboard
-- (Supabase doesn't allow deleting storage files from SQL).

drop trigger if exists on_auth_user_change on auth.users;

drop policy if exists "members upload own notes" on storage.objects;
drop policy if exists "members read notes" on storage.objects;

drop view if exists public.leaderboard;
drop view if exists public.sessions_today;

drop function if exists public.create_submission(uuid, int, jsonb);
drop function if exists public.reject_submission(uuid, text);
drop function if exists public.reverse_rejection(uuid);
drop function if exists public.set_session_cancelled(int, boolean);
drop function if exists public.generate_sessions(text, int[], time, time, date, date, date[]);
drop function if exists public.handle_auth_user();

drop table if exists public.submission_files;
drop table if exists public.submissions;
drop table if exists public.enrollments;
drop table if exists public.sessions;
drop table if exists public.courses;
drop table if exists public.profiles;
drop table if exists public.allowed_emails;

drop function if exists public.is_member();
drop function if exists public.is_admin();

delete from auth.users;
