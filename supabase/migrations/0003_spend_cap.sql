-- HANDOFF-19 / #6. New tables only; 0001 remains unchanged.
begin;

create table public.spend (
  id integer primary key check (id = 1),
  total_inr numeric(10,4) not null default 0 check (total_inr >= 0),
  cap_inr numeric(10,2) not null default 3000 check (cap_inr >= 0)
);
insert into public.spend (id) values (1);

create table public.ai_sessions (
  session_id uuid primary key,
  school_code text references public.schools(code),
  grade smallint check (grade in (11,12)),
  stream_group text,
  candidates jsonb,
  questions jsonb,
  status text,
  model text,
  tokens_in integer,
  tokens_out integer,
  cost_inr numeric(10,4),
  created_at timestamptz not null default now()
);

alter table public.spend enable row level security;
alter table public.ai_sessions enable row level security;
revoke all on public.spend from public, anon, authenticated;
revoke all on public.ai_sessions from public, anon, authenticated;
grant select, insert, update, delete on public.spend to service_role;
grant select, insert, update, delete on public.ai_sessions to service_role;

-- SECURITY INVOKER keeps the caller's table privileges and RLS checks.
-- UPDATE acquires the Postgres row lock; there is no application lock/read-modify-write.
create function public.reserve_spend(estimate_inr numeric)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare reserved_total numeric;
begin
  if estimate_inr is null or estimate_inr < 0 or estimate_inr >= 1000000
     or estimate_inr <> round(estimate_inr, 4) then
    raise exception 'Invalid INR amount' using errcode = '22023';
  end if;
  update public.spend set total_inr = total_inr + estimate_inr
    where id = 1 and total_inr + estimate_inr <= cap_inr
    returning total_inr into reserved_total;
  return found;
end;
$$;

create function public.reconcile_spend(estimate_inr numeric, actual_inr numeric)
returns numeric language plpgsql security invoker set search_path = '' as $$
declare reconciled_total numeric;
begin
  if estimate_inr is null or actual_inr is null
     or estimate_inr < 0 or actual_inr < 0
     or estimate_inr >= 1000000 or actual_inr >= 1000000
     or estimate_inr <> round(estimate_inr, 4) or actual_inr <> round(actual_inr, 4) then
    raise exception 'Invalid INR amount' using errcode = '22023';
  end if;
  update public.spend set total_inr = total_inr + (actual_inr - estimate_inr)
    where id = 1 returning total_inr into reconciled_total;
  if not found then
    raise exception 'Spend counter missing' using errcode = 'P0002';
  end if;
  return reconciled_total;
end;
$$;

revoke all on function public.reserve_spend(numeric) from public, anon, authenticated;
revoke all on function public.reconcile_spend(numeric, numeric) from public, anon, authenticated;
grant execute on function public.reserve_spend(numeric) to service_role;
grant execute on function public.reconcile_spend(numeric, numeric) to service_role;

commit;
