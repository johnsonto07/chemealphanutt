-- Score = accepted submissions for lectures that weren't cancelled.
-- Quota = lectures that have started and weren't cancelled. Same for everyone.
create view public.leaderboard with (security_invoker = true) as
with q as (
  select count(*)::int as quota
  from public.sessions
  where not cancelled and starts_at <= now()
)
select
  p.id,
  p.display_name,
  q.quota,
  (
    select count(*)::int
    from public.submissions sub
    join public.sessions s on s.id = sub.session_id
    where sub.user_id = p.id and sub.status = 'accepted' and not s.cancelled
  ) as score
from public.profiles p
cross join q;

-- Either of the other two members can reject a submission within 48 hours.
create function public.reject_submission(p_submission_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  sub public.submissions;
  reason text := btrim(coalesce(p_reason, ''));
begin
  if not public.is_member() then
    raise exception 'Not a member';
  end if;

  select * into sub from public.submissions where id = p_submission_id for update;
  if not found then
    raise exception 'Submission not found';
  end if;
  if sub.user_id = auth.uid() then
    raise exception 'You cannot reject your own submission';
  end if;
  if sub.status = 'rejected' then
    raise exception 'This submission is already rejected';
  end if;
  if now() > sub.created_at + interval '48 hours' then
    raise exception 'The 48-hour window to reject this has passed';
  end if;
  if reason = '' then
    raise exception 'Give a reason';
  end if;
  if length(reason) > 200 then
    raise exception 'Keep the reason under 200 characters';
  end if;

  update public.submissions
  set status = 'rejected', rejected_by = auth.uid(), reject_reason = reason, rejected_at = now()
  where id = p_submission_id;
end;
$$;

create function public.reverse_rejection(p_submission_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Admin only';
  end if;

  update public.submissions
  set status = 'accepted', rejected_by = null, reject_reason = null, rejected_at = null
  where id = p_submission_id and status = 'rejected';
  if not found then
    raise exception 'No rejected submission with that id';
  end if;
end;
$$;

-- Cancelling removes the lecture from everyone's quota. Passing false restores it.
create function public.set_session_cancelled(p_session_id int, p_cancelled boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Admin only';
  end if;

  update public.sessions set cancelled = p_cancelled where id = p_session_id;
  if not found then
    raise exception 'Lecture not found';
  end if;
end;
$$;

revoke execute on function public.reject_submission from public, anon;
revoke execute on function public.reverse_rejection from public, anon;
revoke execute on function public.set_session_cancelled from public, anon;
grant execute on function public.reject_submission to authenticated;
grant execute on function public.reverse_rejection to authenticated;
grant execute on function public.set_session_cancelled to authenticated;
