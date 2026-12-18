-- presence: friends, captions, likes, comments, stats, avatars, reminders.

-- Friends ---------------------------------------------------------------

-- One row per pair, stored with the smaller id first.
create table public.friendships (
  user_a uuid not null references public.profiles (id) on delete cascade,
  user_b uuid not null references public.profiles (id) on delete cascade,
  requested_by uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  primary key (user_a, user_b),
  check (user_a < user_b),
  check (requested_by in (user_a, user_b))
);
create index friendships_b_idx on public.friendships (user_b);

alter table public.friendships enable row level security;
create policy "see own friendships" on public.friendships
  for select to authenticated using (auth.uid() in (user_a, user_b));

create function public.is_friend(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.friendships
    where user_a = least(auth.uid(), p_user) and user_b = greatest(auth.uid(), p_user)
      and status = 'accepted'
  );
$$;

-- Who can see someone's classes, lectures, check-ins and photos: yourself,
-- anyone in a group with you, and your friends. (Kept the old name because
-- every policy already uses it.)
create or replace function public.shares_group(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_user = auth.uid()
    or exists (
      select 1
      from public.group_members a
      join public.group_members b on a.group_id = b.group_id
      where a.user_id = auth.uid() and b.user_id = p_user
    )
    or public.is_friend(p_user);
$$;

-- Sends a request, or accepts one if that person already asked you.
create function public.request_friend(p_user uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  f public.friendships;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  if p_user = auth.uid() then raise exception 'That''s you'; end if;
  if not exists (select 1 from public.profiles where id = p_user) then raise exception 'User not found'; end if;

  select * into f from public.friendships
  where user_a = least(auth.uid(), p_user) and user_b = greatest(auth.uid(), p_user) for update;

  if not found then
    insert into public.friendships (user_a, user_b, requested_by)
    values (least(auth.uid(), p_user), greatest(auth.uid(), p_user), auth.uid());
    return 'requested';
  end if;
  if f.status = 'accepted' then return 'friends'; end if;
  if f.requested_by = auth.uid() then return 'requested'; end if;

  update public.friendships set status = 'accepted', accepted_at = now()
  where user_a = f.user_a and user_b = f.user_b;
  return 'friends';
end;
$$;

create function public.accept_friend(p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.friendships set status = 'accepted', accepted_at = now()
  where user_a = least(auth.uid(), p_user) and user_b = greatest(auth.uid(), p_user)
    and status = 'pending' and requested_by = p_user;
  if not found then raise exception 'No request from that person'; end if;
end;
$$;

-- Declines a request, cancels your own, or unfriends.
create function public.remove_friend(p_user uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.friendships
  where user_a = least(auth.uid(), p_user) and user_b = greatest(auth.uid(), p_user);
$$;

-- Groups: no two groups with the same name per owner ----------------------

create unique index groups_owner_name_idx on public.groups (owner_id, lower(name));

create or replace function public.create_group(p_name text, p_starts_on date, p_ends_on date)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  gid uuid;
  clean_name text := btrim(coalesce(p_name, ''));
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  if clean_name = '' or length(clean_name) > 40 then
    raise exception 'Group name must be 1–40 characters';
  end if;
  if p_starts_on is null or p_ends_on is null or p_ends_on < p_starts_on then
    raise exception 'End date must be on or after the start date';
  end if;

  begin
    insert into public.groups (name, owner_id, starts_on, ends_on)
    values (clean_name, auth.uid(), p_starts_on, p_ends_on)
    returning id into gid;
  exception when unique_violation then
    raise exception 'You already have a group called %', clean_name;
  end;
  insert into public.group_members (group_id, user_id) values (gid, auth.uid());
  return gid;
end;
$$;

-- Check-ins: captions, and a window from the start until 10 minutes after the end

alter table public.checkins add column caption text check (char_length(caption) <= 100);

drop function public.create_checkin(uuid, uuid, text, text, boolean);
create function public.create_checkin(
  p_user uuid,
  p_lecture uuid,
  p_path text,
  p_sha text,
  p_on_campus boolean,
  p_caption text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  l public.lectures;
  cid uuid;
begin
  select * into l from public.lectures where id = p_lecture;
  if not found or l.user_id <> p_user then raise exception 'Lecture not found'; end if;
  if l.cancelled_at is not null then raise exception 'This lecture is marked cancelled'; end if;
  if now() < l.starts_at then raise exception 'This lecture has not started yet'; end if;
  if now() > l.ends_at + interval '10 minutes' then raise exception 'Check-in closed 10 minutes after the lecture ended'; end if;
  if p_path not like p_user::text || '/' || p_lecture::text || '/%' then
    raise exception 'Bad photo path';
  end if;

  begin
    insert into public.checkins (lecture_id, user_id, photo_path, photo_sha256, on_campus, caption)
    values (p_lecture, p_user, p_path, p_sha, p_on_campus, nullif(left(btrim(coalesce(p_caption, '')), 100), ''))
    returning id into cid;
  exception when unique_violation then
    if exists (select 1 from public.checkins where lecture_id = p_lecture) then
      raise exception 'You already checked in to this lecture';
    end if;
    raise exception 'This photo was already used';
  end;
  return cid;
end;
$$;
revoke execute on function public.create_checkin from public, anon, authenticated;
grant execute on function public.create_checkin to service_role;

-- Which scheduled lecture of its class this is, counted from the class's
-- first day and skipping holidays. Null if you can't see it.
create function public.lecture_number(p_lecture uuid)
returns int
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::int
  from public.lectures l
  join public.classes c on c.id = l.class_id
  cross join lateral generate_series(c.first_day, (l.starts_at at time zone 'America/Los_Angeles')::date, interval '1 day') d
  where l.id = p_lecture
    and public.shares_group(l.user_id)
    and extract(isodow from d)::int = any (c.weekdays)
    and not exists (select 1 from public.holidays h where h.day = d::date)
  having count(*) > 0;
$$;

-- A lecture counts toward scores once its check-in window has closed, or as
-- soon as it has a check-in.
create or replace function public.group_leaderboard(p_group uuid)
returns table (user_id uuid, username text, quota int, score int, week_quota int, week_score int)
language sql
stable
security definer
set search_path = ''
as $$
  with g as (
    select starts_on, ends_on from public.groups
    where id = p_group and public.is_group_member(p_group)
  ),
  week_start as (
    select date_trunc('week', now() at time zone 'America/Los_Angeles')::date as d
  ),
  counted as (
    select
      l.user_id,
      (l.starts_at at time zone 'America/Los_Angeles')::date as day,
      coalesce(c.status = 'accepted', false) as attended
    from public.lectures l
    join public.group_members m on m.user_id = l.user_id and m.group_id = p_group
    cross join g
    left join public.checkins c on c.lecture_id = l.id
    where l.cancelled_at is null
      and (l.ends_at + interval '10 minutes' <= now() or c.id is not null)
      and (l.starts_at at time zone 'America/Los_Angeles')::date between g.starts_on and g.ends_on
  )
  select
    m.user_id,
    p.username,
    count(c.user_id)::int,
    count(*) filter (where c.attended)::int,
    count(*) filter (where c.day >= (select d from week_start))::int,
    count(*) filter (where c.attended and c.day >= (select d from week_start))::int
  from public.group_members m
  join public.profiles p on p.id = m.user_id
  left join counted c on c.user_id = m.user_id
  where m.group_id = p_group and exists (select 1 from g)
  group by m.user_id, p.username;
$$;

-- Winner of each finished week (Monday to Sunday, Berkeley time) in a group:
-- highest percentage among members with at least one counted lecture, then
-- most lectures attended. Anyone still tied also wins.
create function public.group_week_winners(p_group uuid)
returns table (week_start date, user_id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  with g as (
    select starts_on, ends_on from public.groups
    where id = p_group and public.is_group_member(p_group)
  ),
  per_week as (
    select
      m.user_id,
      date_trunc('week', l.starts_at at time zone 'America/Los_Angeles')::date as wk,
      count(*) as quota,
      count(*) filter (where c.status = 'accepted') as score
    from public.group_members m
    join public.lectures l on l.user_id = m.user_id
    cross join g
    left join public.checkins c on c.lecture_id = l.id
    where m.group_id = p_group
      and l.cancelled_at is null
      and l.ends_at + interval '10 minutes' <= now()
      and (l.starts_at at time zone 'America/Los_Angeles')::date between g.starts_on and g.ends_on
    group by m.user_id, wk
  ),
  ranked as (
    select wk, user_id,
      rank() over (partition by wk order by score::numeric / quota desc, score desc) as r
    from per_week
    where quota > 0
  )
  select wk, user_id from ranked
  where r = 1 and wk + 7 <= (now() at time zone 'America/Los_Angeles')::date
  order by wk;
$$;

-- Your overall numbers: counted lectures, attended, current streak (attended
-- in a row, newest first), and weekly wins across all your groups.
create function public.my_stats()
returns table (quota int, score int, streak int, weekly_wins int)
language sql
stable
security definer
set search_path = ''
as $$
  with mine as (
    select l.starts_at, coalesce(c.status = 'accepted', false) as attended
    from public.lectures l
    left join public.checkins c on c.lecture_id = l.id
    where l.user_id = auth.uid()
      and l.cancelled_at is null
      and (l.ends_at + interval '10 minutes' <= now() or c.id is not null)
  ),
  ordered as (
    select attended, row_number() over (order by starts_at desc) as rn from mine
  )
  select
    (select count(*)::int from mine),
    (select (count(*) filter (where attended))::int from mine),
    coalesce((select min(rn) - 1 from ordered where not attended), (select count(*) from ordered))::int,
    (select count(*)::int
     from public.group_members gm
     cross join lateral public.group_week_winners(gm.group_id) w
     where gm.user_id = auth.uid() and w.user_id = auth.uid());
$$;

-- Your attendance per class (current classes, plus removed ones that have
-- counted lectures).
create function public.my_class_stats()
returns table (class_id uuid, code text, quota int, score int)
language sql
stable
security definer
set search_path = ''
as $$
  select
    cl.id,
    cl.code,
    (count(l.id) filter (where l.ends_at + interval '10 minutes' <= now() or c.id is not null))::int,
    (count(c.id) filter (where c.status = 'accepted'))::int
  from public.classes cl
  left join public.lectures l on l.class_id = cl.id and l.cancelled_at is null
  left join public.checkins c on c.lecture_id = l.id
  where cl.user_id = auth.uid()
  group by cl.id, cl.code, cl.removed_at
  having cl.removed_at is null
    or count(l.id) filter (where l.ends_at + interval '10 minutes' <= now() or c.id is not null) > 0
  order by cl.code;
$$;

-- Likes and comments -----------------------------------------------------

create table public.checkin_likes (
  checkin_id uuid not null references public.checkins (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (checkin_id, user_id)
);

create table public.checkin_comments (
  id uuid primary key default gen_random_uuid(),
  checkin_id uuid not null references public.checkins (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 300),
  created_at timestamptz not null default now()
);
create index checkin_comments_checkin_idx on public.checkin_comments (checkin_id, created_at);

alter table public.checkin_likes enable row level security;
alter table public.checkin_comments enable row level security;

-- You can see and react to a post when you can see the post itself.
create policy "see likes on visible posts" on public.checkin_likes
  for select to authenticated
  using (exists (select 1 from public.checkins c where c.id = checkin_id));
create policy "like visible posts" on public.checkin_likes
  for insert to authenticated
  with check (user_id = auth.uid() and exists (select 1 from public.checkins c where c.id = checkin_id));
create policy "unlike" on public.checkin_likes
  for delete to authenticated using (user_id = auth.uid());

create policy "see comments on visible posts" on public.checkin_comments
  for select to authenticated
  using (exists (select 1 from public.checkins c where c.id = checkin_id));
create policy "comment on visible posts" on public.checkin_comments
  for insert to authenticated
  with check (user_id = auth.uid() and exists (select 1 from public.checkins c where c.id = checkin_id));
create policy "delete own comments" on public.checkin_comments
  for delete to authenticated using (user_id = auth.uid());

-- Avatars ------------------------------------------------------------------

alter table public.profiles add column avatar_path text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', false, 2097152, array['image/jpeg']);

create policy "upload own avatar" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "replace own avatar" on storage.objects
  for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "delete own avatar" on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "signed-in people see avatars" on storage.objects
  for select to authenticated using (bucket_id = 'avatars');

create function public.set_avatar(p_path text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_path is not null and p_path not like auth.uid()::text || '/%' then
    raise exception 'Bad avatar path';
  end if;
  update public.profiles set avatar_path = p_path where id = auth.uid();
end;
$$;

-- Posts as the feed shows them. Runs with the viewer's permissions, so it
-- only returns posts the viewer can see.
create view public.feed_posts with (security_invoker = true) as
select
  c.id,
  c.user_id,
  p.username,
  p.avatar_path,
  c.created_at,
  c.caption,
  c.photo_path,
  c.status,
  c.on_campus,
  l.id as lecture_id,
  l.starts_at,
  cl.code,
  public.lecture_number(l.id) as lecture_number,
  (select count(*)::int from public.checkin_likes k where k.checkin_id = c.id) as like_count,
  exists (select 1 from public.checkin_likes k where k.checkin_id = c.id and k.user_id = auth.uid()) as liked,
  (select count(*)::int from public.checkin_comments m where m.checkin_id = c.id) as comment_count
from public.checkins c
join public.lectures l on l.id = c.lecture_id
join public.classes cl on cl.id = l.class_id
join public.profiles p on p.id = c.user_id;

-- Editing a class ------------------------------------------------------------

-- Changes a class's name, days, times or last day. Past lectures stay as
-- they are. Future lectures without a check-in are rebuilt from the new
-- schedule.
create function public.update_class(
  p_class uuid,
  p_code text,
  p_weekdays int[],
  p_start time,
  p_end time,
  p_last_day date
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.classes;
  clean_code text := upper(btrim(coalesce(p_code, '')));
begin
  select * into c from public.classes where id = p_class and user_id = auth.uid() and removed_at is null for update;
  if not found then raise exception 'Class not found'; end if;
  if clean_code = '' or length(clean_code) > 30 then raise exception 'Class name must be 1–30 characters'; end if;
  if p_weekdays is null or cardinality(p_weekdays) = 0
     or not (p_weekdays <@ array[1, 2, 3, 4, 5, 6, 7]) then
    raise exception 'Pick at least one day';
  end if;
  if p_start is null or p_end is null or p_end <= p_start then raise exception 'End time must be after start time'; end if;
  if p_last_day is null or p_last_day < c.first_day then raise exception 'Last day must be on or after the first day'; end if;
  if p_last_day - c.first_day > 200 then raise exception 'A class can run at most 200 days'; end if;

  update public.classes
  set code = clean_code, weekdays = p_weekdays, start_time = p_start, end_time = p_end, last_day = p_last_day
  where id = p_class;

  delete from public.lectures l
  where l.class_id = p_class and l.starts_at > now()
    and not exists (select 1 from public.checkins k where k.lecture_id = l.id);

  insert into public.lectures (class_id, user_id, starts_at, ends_at)
  select p_class, auth.uid(),
    (d::date + p_start) at time zone 'America/Los_Angeles',
    (d::date + p_end) at time zone 'America/Los_Angeles'
  from generate_series(c.first_day, p_last_day, interval '1 day') as d
  where extract(isodow from d)::int = any (p_weekdays)
    and not exists (select 1 from public.holidays h where h.day = d::date)
    and (d::date + p_start) at time zone 'America/Los_Angeles' > now()
  on conflict (class_id, starts_at) do nothing;
end;
$$;

-- Lecture reminders ----------------------------------------------------------

create table public.push_subscriptions (
  endpoint text primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
create index push_subscriptions_user_idx on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;
create policy "see own devices" on public.push_subscriptions
  for select to authenticated using (user_id = auth.uid());
create policy "add own device" on public.push_subscriptions
  for insert to authenticated with check (user_id = auth.uid());
create policy "remove own device" on public.push_subscriptions
  for delete to authenticated using (user_id = auth.uid());

alter table public.lectures add column reminded_at timestamptz;

-- Grants ---------------------------------------------------------------------

revoke execute on function public.request_friend, public.accept_friend, public.remove_friend,
  public.my_stats, public.my_class_stats, public.group_week_winners, public.lecture_number,
  public.set_avatar, public.update_class, public.is_friend from public, anon;
grant execute on function public.request_friend, public.accept_friend, public.remove_friend,
  public.my_stats, public.my_class_stats, public.group_week_winners, public.lecture_number,
  public.set_avatar, public.update_class, public.is_friend to authenticated;
