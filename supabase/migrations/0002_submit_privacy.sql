-- Issue #4: shared, atomic 30 requests/IP/minute counter; no raw IP stored.
begin;

create table public.submit_rate_limits (
  ip_hash text not null check (ip_hash ~ '^[a-f0-9]{64}$'),
  minute timestamptz not null,
  requests integer not null check (requests between 1 and 30),
  primary key (ip_hash, minute)
);
alter table public.submit_rate_limits enable row level security;
revoke all on public.submit_rate_limits from public, anon, authenticated;
grant select, insert, update, delete on public.submit_rate_limits to service_role;

create function public.consume_submit_limit(p_ip_hash text) returns boolean
language plpgsql security invoker set search_path = '' as $$
declare
  current_minute timestamptz := date_trunc('minute', statement_timestamp());
  accepted integer;
begin
  -- Opportunistic expiry, including rejected attempts; at most two minute buckets.
  delete from public.submit_rate_limits where minute < current_minute - interval '1 minute';
  insert into public.submit_rate_limits as counter (ip_hash, minute, requests)
    values (p_ip_hash, current_minute, 1)
    on conflict (ip_hash, minute) do update set requests = counter.requests + 1
    where counter.requests < 30
    returning requests into accepted;
  return accepted is not null;
end;
$$;
revoke all on function public.consume_submit_limit(text) from public, anon, authenticated;
grant execute on function public.consume_submit_limit(text) to service_role;

commit;
