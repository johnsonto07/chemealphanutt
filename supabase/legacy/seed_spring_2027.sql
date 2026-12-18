-- Spring 2027 schedule. Run in the Supabase SQL Editor after migrations 0001-0005.
-- Safe to run more than once.
--
-- Only lectures count. Discussions are not loaded.
-- Dates: instruction Jan 19 - Apr 30, 2027 (RRR week May 3-7 has no lectures).
-- No-lecture days: Presidents' Day Feb 15, spring recess Mar 22-26.

-- Remove the fall 2026 lectures so they don't count toward the spring quota.
delete from public.sessions where starts_at < '2027-01-01';

insert into public.courses (code, name) values
  ('CBE 141', 'Chemical Engineering Thermodynamics'),
  ('CBE 150A', 'Transport Processes'),
  ('MATH 54', 'Linear Algebra and Differential Equations'),
  ('COMPSCI 61A', 'Structure and Interpretation of Computer Programs')
on conflict (code) do nothing;

-- Arguments: course, ISO weekdays (1 = Mon ... 7 = Sun), start, end (Berkeley time),
-- first day counted, last day of classes, no-lecture days.
select public.generate_sessions('CBE 141', array[2,4], '15:30', '17:00',
  '2027-01-19', '2027-04-30',
  array['2027-02-15', '2027-03-22', '2027-03-23', '2027-03-24', '2027-03-25', '2027-03-26']::date[]);

select public.generate_sessions('CBE 150A', array[1,3,5], '09:00', '10:00',
  '2027-01-19', '2027-04-30',
  array['2027-02-15', '2027-03-22', '2027-03-23', '2027-03-24', '2027-03-25', '2027-03-26']::date[]);

select public.generate_sessions('MATH 54', array[1,3,5], '11:00', '12:00',
  '2027-01-19', '2027-04-30',
  array['2027-02-15', '2027-03-22', '2027-03-23', '2027-03-24', '2027-03-25', '2027-03-26']::date[]);

select public.generate_sessions('COMPSCI 61A', array[1,3,5], '13:00', '14:00',
  '2027-01-19', '2027-04-30',
  array['2027-02-15', '2027-03-22', '2027-03-23', '2027-03-24', '2027-03-25', '2027-03-26']::date[]);

-- Who takes what.
insert into public.enrollments (email, course_id)
select 'johnson07@berkeley.edu', id from public.courses where code in ('CBE 141', 'CBE 150A', 'MATH 54', 'COMPSCI 61A')
on conflict do nothing;

-- To add Lana or Genevieve later: add any new courses to the courses insert,
-- add a generate_sessions call for each new course, then enroll them:
--
-- insert into public.enrollments (email, course_id)
-- select 'lanamoraleda@berkeley.edu', id from public.courses where code in ('CBE 141', '...')
-- on conflict do nothing;

-- Check: lectures per course and who is enrolled.
select c.code, count(s.id) as lectures,
       min(s.starts_at at time zone 'America/Los_Angeles') as first,
       max(s.starts_at at time zone 'America/Los_Angeles') as last,
       (select string_agg(e.email, ', ') from public.enrollments e where e.course_id = c.id) as enrolled
from public.courses c
left join public.sessions s on s.course_id = c.id
group by c.id, c.code
order by c.code;
