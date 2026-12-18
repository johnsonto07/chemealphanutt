-- No-lecture days, skipped when a class's lectures are generated.
create table public.holidays (
  day date primary key,
  name text not null
);

alter table public.holidays enable row level security;
create policy "anyone signed in reads holidays" on public.holidays
  for select to authenticated using (true);

insert into public.holidays (day, name) values
  ('2027-01-18', 'Martin Luther King Jr. Day'),
  ('2027-02-15', 'Presidents'' Day'),
  ('2027-03-22', 'Spring recess'),
  ('2027-03-23', 'Spring recess'),
  ('2027-03-24', 'Spring recess'),
  ('2027-03-25', 'Spring recess'),
  ('2027-03-26', 'Cesar Chavez Day');

create table public.classes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  code text not null,
  weekdays int[] not null,
  start_time time not null,
  end_time time not null,
  first_day date not null,
  last_day date not null,
  created_at timestamptz not null default now(),
  removed_at timestamptz
);

-- One row per lecture. user_id is copied from the class so visibility
-- and scoring don't need a join.
create table public.lectures (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  cancelled_at timestamptz,
  cancel_reason text,
  -- Set when someone in your groups undoes your cancellation, so it can't
  -- be cancelled again.
  cancel_undone_by uuid references public.profiles (id) on delete set null,
  unique (class_id, starts_at)
);

create index lectures_user_starts_idx on public.lectures (user_id, starts_at);

alter table public.classes enable row level security;
alter table public.lectures enable row level security;

create policy "group mates read classes" on public.classes
  for select to authenticated using (public.shares_group(user_id));
create policy "group mates read lectures" on public.lectures
  for select to authenticated using (public.shares_group(user_id));

-- Adds a class and generates its lectures. Only lectures that haven't started
-- yet are created, so adding a class mid-semester doesn't create misses.
-- weekdays uses ISO numbering: 1 = Monday ... 7 = Sunday. Times are Berkeley time.
create function public.add_class(
  p_code text,
  p_weekdays int[],
  p_start time,
  p_end time,
  p_first_day date,
  p_last_day date
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  cid uuid;
  clean_code text := upper(btrim(coalesce(p_code, '')));
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  if clean_code = '' or length(clean_code) > 30 then
    raise exception 'Class name must be 1–30 characters';
  end if;
  if p_weekdays is null or cardinality(p_weekdays) = 0
     or not (p_weekdays <@ array[1, 2, 3, 4, 5, 6, 7]) then
    raise exception 'Pick at least one day';
  end if;
  if p_start is null or p_end is null or p_end <= p_start then
    raise exception 'End time must be after start time';
  end if;
  if p_first_day is null or p_last_day is null or p_last_day < p_first_day then
    raise exception 'Last day must be on or after the first day';
  end if;
  if p_last_day - p_first_day > 200 then
    raise exception 'A class can run at most 200 days';
  end if;

  insert into public.classes (user_id, code, weekdays, start_time, end_time, first_day, last_day)
  values (auth.uid(), clean_code, p_weekdays, p_start, p_end, p_first_day, p_last_day)
  returning id into cid;

  insert into public.lectures (class_id, user_id, starts_at, ends_at)
  select
    cid,
    auth.uid(),
    (d::date + p_start) at time zone 'America/Los_Angeles',
    (d::date + p_end) at time zone 'America/Los_Angeles'
  from generate_series(p_first_day, p_last_day, interval '1 day') as d
  where extract(isodow from d)::int = any (p_weekdays)
    and not exists (select 1 from public.holidays h where h.day = d::date)
    and (d::date + p_start) at time zone 'America/Los_Angeles' > now();

  return cid;
end;
$$;

-- Removing a class deletes its future lectures. Past lectures, and any
-- misses among them, stay.
create function public.remove_class(p_class uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.classes set removed_at = now()
  where id = p_class and user_id = auth.uid() and removed_at is null;
  if not found then raise exception 'Class not found'; end if;
  delete from public.lectures where class_id = p_class and starts_at > now();
end;
$$;

-- You can mark your own lecture cancelled (the professor called it off), up to
-- 48 hours after it started, unless you already checked in or someone undid a
-- cancellation of it before.
create function public.cancel_lecture(p_lecture uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  l public.lectures;
begin
  select * into l from public.lectures where id = p_lecture for update;
  if not found or l.user_id <> auth.uid() then raise exception 'Lecture not found'; end if;
  if l.cancelled_at is not null then raise exception 'Already cancelled'; end if;
  if l.cancel_undone_by is not null then
    raise exception 'Someone in your group undid a cancellation of this lecture';
  end if;
  if now() > l.starts_at + interval '48 hours' then
    raise exception 'You can only cancel a lecture up to 48 hours after it started';
  end if;
  if exists (select 1 from public.checkins where lecture_id = p_lecture) then
    raise exception 'You already checked in to this lecture';
  end if;

  update public.lectures
  set cancelled_at = now(), cancel_reason = nullif(left(btrim(coalesce(p_reason, '')), 100), '')
  where id = p_lecture;
end;
$$;

-- Anyone in a group with you can undo your cancellation within 48 hours.
-- You can also undo your own.
create function public.undo_cancel(p_lecture uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  l public.lectures;
begin
  select * into l from public.lectures where id = p_lecture for update;
  if not found or not public.shares_group(l.user_id) then
    raise exception 'Lecture not found';
  end if;
  if l.cancelled_at is null then raise exception 'This lecture is not cancelled'; end if;
  if l.user_id <> auth.uid() and now() > l.cancelled_at + interval '48 hours' then
    raise exception 'The 48-hour window to undo this has passed';
  end if;

  update public.lectures
  set cancelled_at = null,
      cancel_reason = null,
      cancel_undone_by = case when l.user_id = auth.uid() then null else auth.uid() end
  where id = p_lecture;
end;
$$;

-- Today's lectures in Berkeley time, for anyone you can see.
create view public.lectures_today with (security_invoker = true) as
select l.id, l.user_id, l.starts_at, l.ends_at, l.cancelled_at, c.code
from public.lectures l
join public.classes c on c.id = l.class_id
where (l.starts_at at time zone 'America/Los_Angeles')::date
    = (now() at time zone 'America/Los_Angeles')::date;

revoke execute on function public.add_class, public.remove_class from public, anon;
grant execute on function public.add_class, public.remove_class to authenticated;
revoke execute on function public.cancel_lecture, public.undo_cancel from public, anon;
grant execute on function public.cancel_lecture, public.undo_cancel to authenticated;
