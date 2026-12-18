-- Group codes become 4 characters (letters and numbers), easy to read out or
-- type. Letters and digits that look alike (0/O, 1/I/L) are left out.
-- The invite link uses the same code: /join/K7QM.
create function public.new_invite_code()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  code text;
begin
  loop
    code := '';
    for i in 1..4 loop
      code := code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from public.groups where invite_code = code);
  end loop;
  return code;
end;
$$;

alter table public.groups alter column invite_code set default public.new_invite_code();
update public.groups set invite_code = public.new_invite_code();

create or replace function public.reset_invite(p_group uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.groups set invite_code = public.new_invite_code()
  where id = p_group and owner_id = auth.uid();
  if not found then raise exception 'Only the group owner can reset the code'; end if;
end;
$$;

-- Codes are case-insensitive when typed.
create or replace function public.group_preview(p_code text)
returns table (id uuid, name text, member_count int)
language sql
stable
security definer
set search_path = ''
as $$
  select g.id, g.name, (select count(*)::int from public.group_members m where m.group_id = g.id)
  from public.groups g
  where g.invite_code = upper(btrim(p_code));
$$;

create or replace function public.join_group(p_code text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  gid uuid;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  select id into gid from public.groups where invite_code = upper(btrim(p_code));
  if gid is null then raise exception 'No group has that code'; end if;
  if (select count(*) from public.group_members where group_id = gid) >= 50 then
    raise exception 'This group is full';
  end if;
  insert into public.group_members (group_id, user_id) values (gid, auth.uid())
  on conflict do nothing;
  return gid;
end;
$$;

revoke execute on function public.new_invite_code from public, anon, authenticated;
