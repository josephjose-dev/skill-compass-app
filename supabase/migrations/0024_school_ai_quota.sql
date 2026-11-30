-- Issue #72 fix round 3, owner decision 2026-10-31: one school per day, and the first visit is 30 students in one lab.
-- FILE ONLY: never applied by this ticket. Apply 0022, 0023 and 0024 before deploying the code.
-- A daily quota of NEW AI sessions per School code, counted atomically in Postgres. Later batches, the reason call
-- and the save do not count. Null ai_daily_quota means the default in netlify/functions/lib/schoolQuota.mjs
-- (60 a day; the open demo code 100 gets 30; WEB gets 0). The counter lives on the schools row: no new table.
begin;

alter table public.schools add column ai_daily_quota integer
  check (ai_daily_quota between 0 and 1000);
alter table public.schools add column ai_quota_day date;
alter table public.schools add column ai_quota_used integer not null default 0
  check (ai_quota_used between 0 and 1000);

-- True when this new session fits the day's quota. One UPDATE takes the row lock, so the check and the
-- increment are one atomic step. The day is the India calendar day; a new day starts again from 1.
create function public.consume_school_ai_quota(p_school_code text, p_max integer) returns boolean
language plpgsql security invoker set search_path = '' as $$
declare
  today date := (statement_timestamp() at time zone 'Asia/Kolkata')::date;
  accepted boolean;
begin
  if p_max is null or p_max not between 0 and 1000 then
    raise exception 'p_max out of range' using errcode = '22023';
  end if;
  if p_max = 0 then return false; end if;
  update public.schools as school
    set ai_quota_used = case when school.ai_quota_day = today then school.ai_quota_used + 1 else 1 end,
        ai_quota_day = today
    where school.code = p_school_code
      and (case when school.ai_quota_day = today then school.ai_quota_used else 0 end) < p_max
    returning true into accepted;
  return coalesce(accepted, false);
end;
$$;
revoke all on function public.consume_school_ai_quota(text, integer) from public, anon, authenticated;
grant execute on function public.consume_school_ai_quota(text, integer) to service_role;

commit;
