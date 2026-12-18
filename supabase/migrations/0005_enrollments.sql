-- Which classes each person takes. Keyed by email so it can be filled in
-- before someone signs in for the first time. Edit it in the SQL Editor.
create table public.enrollments (
  email text not null references public.allowed_emails (email) on delete cascade,
  course_id int not null references public.courses (id) on delete cascade,
  primary key (email, course_id)
);

alter table public.enrollments enable row level security;

create policy "members read enrollments" on public.enrollments
  for select to authenticated using (public.is_member());

-- Today's lectures, only for classes the signed-in user is enrolled in.
create or replace view public.sessions_today with (security_invoker = true) as
select s.id, s.starts_at, s.ends_at, s.cancelled, c.code as course_code
from public.sessions s
join public.courses c on c.id = s.course_id
where (s.starts_at at time zone 'America/Los_Angeles')::date
    = (now() at time zone 'America/Los_Angeles')::date
  and exists (
    select 1
    from public.enrollments e
    join public.profiles p on p.email = e.email
    where p.id = auth.uid() and e.course_id = s.course_id
  )
order by s.starts_at;

-- Per person: quota and score over the semester and over the current week
-- (Monday 00:00 Berkeley time onward). Only the person's own classes count.
drop view public.leaderboard;
create view public.leaderboard with (security_invoker = true) as
with week as (
  select (date_trunc('week', now() at time zone 'America/Los_Angeles')
          at time zone 'America/Los_Angeles') as start
),
my_sessions as (
  select p.id as user_id, s.id as session_id, s.starts_at
  from public.profiles p
  join public.enrollments e on e.email = p.email
  join public.sessions s on s.course_id = e.course_id
  where not s.cancelled and s.starts_at <= now()
)
select
  p.id,
  p.display_name,
  count(ms.session_id)::int as quota,
  count(sub.id)::int as score,
  (count(ms.session_id) filter (where ms.starts_at >= week.start))::int as week_quota,
  (count(sub.id) filter (where ms.starts_at >= week.start))::int as week_score
from public.profiles p
cross join week
left join my_sessions ms on ms.user_id = p.id
left join public.submissions sub
  on sub.user_id = p.id and sub.session_id = ms.session_id and sub.status = 'accepted'
group by p.id, p.display_name, week.start;

-- Same as in 0003, plus: you can only submit for classes you're enrolled in.
create or replace function public.create_submission(
  p_user_id uuid,
  p_session_id int,
  p_files jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.sessions;
  new_id uuid;
begin
  if not exists (select 1 from public.profiles where id = p_user_id) then
    raise exception 'Not a member';
  end if;

  select * into s from public.sessions where id = p_session_id;
  if not found then
    raise exception 'Lecture not found';
  end if;
  if not exists (
    select 1
    from public.enrollments e
    join public.profiles p on p.email = e.email
    where p.id = p_user_id and e.course_id = s.course_id
  ) then
    raise exception 'You are not enrolled in this class';
  end if;
  if s.cancelled then
    raise exception 'This lecture was cancelled';
  end if;
  if now() < s.starts_at then
    raise exception 'This lecture has not started yet';
  end if;
  if (s.starts_at at time zone 'America/Los_Angeles')::date
     <> (now() at time zone 'America/Los_Angeles')::date then
    raise exception 'Notes must be submitted on the day of the lecture';
  end if;

  if jsonb_typeof(p_files) <> 'array' or jsonb_array_length(p_files) = 0 then
    raise exception 'No files uploaded';
  end if;

  begin
    insert into public.submissions (user_id, session_id)
    values (p_user_id, p_session_id)
    returning id into new_id;
  exception when unique_violation then
    raise exception 'You already submitted notes for this lecture';
  end;

  begin
    insert into public.submission_files (submission_id, storage_path, sha256)
    select new_id, f ->> 'path', f ->> 'sha256'
    from jsonb_array_elements(p_files) as f;
  exception when unique_violation then
    raise exception 'One of these files has been uploaded before';
  end;

  return new_id;
end;
$$;
