-- One profile per account. Created automatically on sign-up from the
-- username passed in the sign-up metadata.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_]{3,20}$'),
  is_site_admin boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- Usernames are visible to every signed-in user (needed for groups later).
create policy "signed-in users read profiles" on public.profiles
  for select to authenticated using (true);

-- Lets the sign-up form check a username before creating the account.
-- Callable before sign-in, and returns only true/false.
create function public.username_available(p_username text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not exists (select 1 from public.profiles where username = lower(p_username));
$$;

grant execute on function public.username_available to anon, authenticated;

create function public.is_site_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select is_site_admin from public.profiles where id = auth.uid()), false);
$$;

-- If the username is missing, invalid or taken, this raises an error and the
-- whole sign-up is rolled back, so there is never an account without a profile.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, username)
  values (new.id, lower(new.raw_user_meta_data ->> 'username'));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
