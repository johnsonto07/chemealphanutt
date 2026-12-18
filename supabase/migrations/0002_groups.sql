create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 1 and 40),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  invite_code text not null unique default substr(replace(gen_random_uuid()::text, '-', ''), 1, 10),
  starts_on date not null,
  ends_on date not null check (ends_on >= starts_on),
  created_at timestamptz not null default now()
);

create table public.group_members (
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

create index group_members_user_idx on public.group_members (user_id);

alter table public.groups enable row level security;
alter table public.group_members enable row level security;

create function public.is_group_member(p_group uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.group_members where group_id = p_group and user_id = auth.uid()
  );
$$;

-- True for yourself, and for anyone who is in at least one group with you.
-- Decides who can see whose classes, lectures and check-ins.
create function public.shares_group(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_user = auth.uid() or exists (
    select 1
    from public.group_members a
    join public.group_members b on a.group_id = b.group_id
    where a.user_id = auth.uid() and b.user_id = p_user
  );
$$;

create policy "members read their groups" on public.groups
  for select to authenticated using (public.is_group_member(id));
create policy "members read group members" on public.group_members
  for select to authenticated using (public.is_group_member(group_id));

-- All writes go through these functions.

create function public.create_group(p_name text, p_starts_on date, p_ends_on date)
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

  insert into public.groups (name, owner_id, starts_on, ends_on)
  values (clean_name, auth.uid(), p_starts_on, p_ends_on)
  returning id into gid;
  insert into public.group_members (group_id, user_id) values (gid, auth.uid());
  return gid;
end;
$$;

-- Lets the join page show which group an invite is for before joining.
create function public.group_preview(p_code text)
returns table (id uuid, name text, member_count int)
language sql
stable
security definer
set search_path = ''
as $$
  select g.id, g.name, (select count(*)::int from public.group_members m where m.group_id = g.id)
  from public.groups g
  where g.invite_code = p_code;
$$;

create function public.join_group(p_code text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  gid uuid;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  select id into gid from public.groups where invite_code = btrim(p_code);
  if gid is null then raise exception 'That invite link is not valid'; end if;
  if (select count(*) from public.group_members where group_id = gid) >= 50 then
    raise exception 'This group is full';
  end if;
  insert into public.group_members (group_id, user_id) values (gid, auth.uid())
  on conflict do nothing;
  return gid;
end;
$$;

-- When the owner leaves, the longest-standing member becomes owner.
-- The last person to leave deletes the group.
create function public.leave_group(p_group uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  next_owner uuid;
begin
  delete from public.group_members where group_id = p_group and user_id = auth.uid();
  if not found then raise exception 'You are not in this group'; end if;

  if (select owner_id from public.groups where id = p_group) = auth.uid() then
    select user_id into next_owner from public.group_members
    where group_id = p_group order by joined_at limit 1;
    if next_owner is null then
      delete from public.groups where id = p_group;
    else
      update public.groups set owner_id = next_owner where id = p_group;
    end if;
  end if;
end;
$$;

create function public.remove_member(p_group uuid, p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select owner_id from public.groups where id = p_group) is distinct from auth.uid() then
    raise exception 'Only the group owner can remove people';
  end if;
  if p_user = auth.uid() then raise exception 'Use Leave group instead'; end if;
  delete from public.group_members where group_id = p_group and user_id = p_user;
end;
$$;

create function public.reset_invite(p_group uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.groups
  set invite_code = substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)
  where id = p_group and owner_id = auth.uid();
  if not found then raise exception 'Only the group owner can reset the invite link'; end if;
end;
$$;

revoke execute on function public.create_group, public.join_group, public.leave_group,
  public.remove_member, public.reset_invite, public.group_preview from public, anon;
grant execute on function public.create_group, public.join_group, public.leave_group,
  public.remove_member, public.reset_invite, public.group_preview to authenticated;
