-- Issue #72 owner requirement (2026-10-31). FILE ONLY: never applied by this ticket.
-- A class of 40 on one school Wi-Fi shares one IP; the old fixed 30 requests per minute would give some
-- students "Too many requests" and silently take the AI away from them.
-- No inequality: every student gets the same AI treatment. The maximum is now a parameter, set per endpoint
-- in netlify/functions/lib/rateLimits.mjs (600 for AI, school save and submit; lower for feedback).
-- The AI spend cap (reserve_spend) remains the real cost bound.
-- The old consume_submit_limit(text) stays for compatibility with code deployed before this migration.
begin;

alter table public.submit_rate_limits drop constraint submit_rate_limits_requests_check;
alter table public.submit_rate_limits add constraint submit_rate_limits_requests_check
  check (requests between 1 and 10000);

create function public.consume_submit_limit_max(p_ip_hash text, p_max integer) returns boolean
language plpgsql security invoker set search_path = '' as $$
declare
  current_minute timestamptz := date_trunc('minute', statement_timestamp());
  accepted integer;
begin
  if p_max is null or p_max not between 1 and 10000 then
    raise exception 'p_max out of range' using errcode = '22023';
  end if;
  delete from public.submit_rate_limits where minute < current_minute - interval '1 minute';
  insert into public.submit_rate_limits as counter (ip_hash, minute, requests)
    values (p_ip_hash, current_minute, 1)
    on conflict (ip_hash, minute) do update set requests = counter.requests + 1
    where counter.requests < p_max
    returning requests into accepted;
  return accepted is not null;
end;
$$;
revoke all on function public.consume_submit_limit_max(text, integer) from public, anon, authenticated;
grant execute on function public.consume_submit_limit_max(text, integer) to service_role;

commit;
