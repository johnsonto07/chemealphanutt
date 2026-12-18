-- A check-in is one live photo taken during a lecture. It counts in every
-- group the person is in.
create table public.checkins (
  id uuid primary key default gen_random_uuid(),
  lecture_id uuid not null unique references public.lectures (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  photo_path text not null,
  -- Kept after the photo is deleted, so the same photo can't be used twice.
  photo_sha256 text not null unique,
  -- Whether the phone said it was near campus. Null when location wasn't
  -- available. Coordinates are never stored.
  on_campus boolean,
  status text not null default 'accepted' check (status in ('accepted', 'rejected')),
  rejected_by uuid references public.profiles (id) on delete set null,
  reject_reason text,
  rejected_at timestamptz,
  photo_deleted_at timestamptz
);

create index checkins_user_idx on public.checkins (user_id, created_at);
create index checkins_photo_cleanup_idx on public.checkins (created_at) where photo_deleted_at is null;

alter table public.checkins enable row level security;
create policy "group mates read check-ins" on public.checkins
  for select to authenticated using (public.shares_group(user_id));

-- Photos: private bucket, one folder per person.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('checkins', 'checkins', false, 5242880, array['image/jpeg']);

create policy "upload own check-in photos" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'checkins' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "group mates view check-in photos" on storage.objects
  for select to authenticated
  using (bucket_id = 'checkins' and public.shares_group(((storage.foldername(name))[1])::uuid));

-- Called by the server (service role) after it has hashed the uploaded photo.
-- The time check uses the database clock, so a wrong phone clock doesn't matter.
create function public.create_checkin(
  p_user uuid,
  p_lecture uuid,
  p_path text,
  p_sha text,
  p_on_campus boolean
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
  if now() > l.ends_at then raise exception 'This lecture is over'; end if;
  if p_path not like p_user::text || '/' || p_lecture::text || '/%' then
    raise exception 'Bad photo path';
  end if;

  begin
    insert into public.checkins (lecture_id, user_id, photo_path, photo_sha256, on_campus)
    values (p_lecture, p_user, p_path, p_sha, p_on_campus)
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

-- Anyone in a group with you can reject your check-in within 48 hours.
create function public.reject_checkin(p_checkin uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.checkins;
  clean_reason text := btrim(coalesce(p_reason, ''));
begin
  select * into c from public.checkins where id = p_checkin for update;
  if not found or not public.shares_group(c.user_id) then raise exception 'Check-in not found'; end if;
  if c.user_id = auth.uid() then raise exception 'You can''t reject your own check-in'; end if;
  if c.status <> 'accepted' then raise exception 'Already rejected'; end if;
  if now() > c.created_at + interval '48 hours' then
    raise exception 'The 48-hour window to reject this has passed';
  end if;
  if clean_reason = '' or length(clean_reason) > 200 then
    raise exception 'Give a reason (up to 200 characters)';
  end if;

  update public.checkins
  set status = 'rejected', rejected_by = auth.uid(), reject_reason = clean_reason, rejected_at = now()
  where id = p_checkin;
end;
$$;

-- Leaderboard for one group, over the group's dates and over the current
-- week (Monday to Sunday, Berkeley time). A lecture counts once it has ended,
-- or as soon as it has a check-in. Cancelled lectures don't count.
create function public.group_leaderboard(p_group uuid)
returns table (
  user_id uuid,
  username text,
  quota int,
  score int,
  week_quota int,
  week_score int
)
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
      and (l.ends_at <= now() or c.id is not null)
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

revoke execute on function public.create_checkin from public, anon, authenticated;
grant execute on function public.create_checkin to service_role;
revoke execute on function public.reject_checkin, public.group_leaderboard from public, anon;
grant execute on function public.reject_checkin, public.group_leaderboard to authenticated;
