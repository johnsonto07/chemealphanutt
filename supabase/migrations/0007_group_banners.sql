-- Group cover banners. Stores only an id from a fixed list; the images are
-- static files in the app. Existing groups get the default.

alter table public.groups
  add column banner text not null default 'campanile'
  check (banner in ('campanile', 'chemistry-plaza', 'memorial-glade', 'doe-library', 'sather-gate', 'berkeley-after-dark'));

-- create_group gains an optional banner. Old three-argument calls still work.
drop function public.create_group(text, date, date);
create function public.create_group(p_name text, p_starts_on date, p_ends_on date, p_banner text default 'campanile')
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
    insert into public.groups (name, owner_id, starts_on, ends_on, banner)
    values (clean_name, auth.uid(), p_starts_on, p_ends_on, coalesce(nullif(p_banner, ''), 'campanile'))
    returning id into gid;
  exception
    when unique_violation then
      raise exception 'You already have a group called %', clean_name;
    when check_violation then
      raise exception 'Pick one of the listed banners';
  end;
  insert into public.group_members (group_id, user_id) values (gid, auth.uid());
  return gid;
end;
$$;

-- Owner-only: rename a group and/or change its banner. Null leaves a value as is.
create function public.update_group(p_group uuid, p_name text default null, p_banner text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  clean_name text := nullif(btrim(coalesce(p_name, '')), '');
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  if not exists (select 1 from public.groups where id = p_group and owner_id = auth.uid()) then
    raise exception 'Only the group owner can edit the group';
  end if;
  if clean_name is not null and length(clean_name) > 40 then
    raise exception 'Group name must be 1–40 characters';
  end if;
  begin
    update public.groups
    set name = coalesce(clean_name, name),
        banner = coalesce(nullif(p_banner, ''), banner)
    where id = p_group;
  exception
    when unique_violation then
      raise exception 'You already have a group called %', clean_name;
    when check_violation then
      raise exception 'Pick one of the listed banners';
  end;
end;
$$;

revoke execute on function public.create_group(text, date, date, text), public.update_group(uuid, text, text) from public, anon;
grant execute on function public.create_group(text, date, date, text), public.update_group(uuid, text, text) to authenticated;

-- The invite page shows the group's banner before joining.
drop function public.group_preview(text);
create function public.group_preview(p_code text)
returns table (id uuid, name text, member_count int, banner text)
language sql
stable
security definer
set search_path = ''
as $$
  select g.id, g.name, (select count(*)::int from public.group_members m where m.group_id = g.id), g.banner
  from public.groups g
  where g.invite_code = p_code;
$$;
revoke execute on function public.group_preview(text) from public, anon;
grant execute on function public.group_preview(text) to authenticated;
