-- Screenshot imports call a paid API, so each person gets a few per day.
create table public.schedule_imports (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index schedule_imports_user_idx on public.schedule_imports (user_id, created_at);
alter table public.schedule_imports enable row level security;
-- No policies: rows are only written and counted by the function below.

create function public.start_schedule_import()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  -- One at a time per person, so parallel requests can't slip past the count.
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 8));
  if (select count(*) from public.schedule_imports
      where user_id = auth.uid() and created_at > now() - interval '1 day') >= 10 then
    raise exception 'You''ve used today''s 10 screenshot imports. Try again tomorrow, or add classes by hand.';
  end if;
  insert into public.schedule_imports (user_id) values (auth.uid());
  delete from public.schedule_imports where created_at < now() - interval '7 days';
end;
$$;
revoke execute on function public.start_schedule_import() from public, anon;
grant execute on function public.start_schedule_import() to authenticated;
