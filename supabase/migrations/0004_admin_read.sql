-- HANDOFF-22A / issue #7. Apply only to DEV with owner approval.
-- Independent of 0002/0003; feedback and spend belong to HANDOFF-19.
begin;

create table public.admins (
  email text primary key check (email = lower(email) and email = btrim(email))
);

-- First authorized use of a verified Supabase session, shared across Functions.
create table public.admin_sessions (
  session_id uuid primary key,
  first_seen timestamptz not null default now()
);

create function public.admin_session_first_seen(p_session_id uuid)
returns timestamptz language plpgsql security invoker set search_path = '' as $$
declare started_at timestamptz;
begin
  insert into public.admin_sessions (session_id) values (p_session_id)
    on conflict (session_id) do nothing;
  select first_seen into started_at from public.admin_sessions where session_id = p_session_id;
  return started_at;
end;
$$;
alter table public.admin_sessions enable row level security;
revoke all on public.admin_sessions from public, anon, authenticated, service_role;
grant select, insert on public.admin_sessions to service_role;
revoke all on function public.admin_session_first_seen(uuid) from public, anon, authenticated;
grant execute on function public.admin_session_first_seen(uuid) to service_role;

create table public.admin_audit (
  id bigserial primary key,
  -- Only authorized calls are audited; no unverified JWT identity is stored.
  email text,
  action text not null,
  detail jsonb not null,
  at timestamptz not null default now()
);

create table public.question_sets (
  id text primary key,
  version text,
  stream text,
  items jsonb,
  approved_by text,
  created_at timestamptz not null default now()
);

create table public.reviews (
  report_id text primary key references public.submissions(report_id),
  status text not null default 'new' check (status in ('new', 'reviewed', 'actioned')),
  tags text[] not null default '{}',
  note text,
  reviewer text,
  updated_at timestamptz not null default now()
);

alter table public.admins enable row level security;
alter table public.admin_audit enable row level security;
alter table public.question_sets enable row level security;
alter table public.reviews enable row level security;
revoke all on public.admins from public, anon, authenticated;
revoke all on public.admin_audit from public, anon, authenticated;
revoke all on public.admin_audit from service_role;
revoke update, delete, truncate on public.admin_audit from service_role, anon, authenticated;
revoke all on public.question_sets from public, anon, authenticated;
revoke all on public.question_sets from service_role;
revoke all on public.reviews from public, anon, authenticated;
revoke all on public.reviews from service_role;
revoke all on sequence public.admin_audit_id_seq from public, anon, authenticated;
grant select, insert, update, delete on public.admins to service_role;
grant select, insert on public.admin_audit to service_role;
grant usage, select on sequence public.admin_audit_id_seq to service_role;
grant select on public.question_sets to service_role;
grant select on public.reviews to service_role;
-- No client policies. Browsers authenticate with Auth, then read via the Function.

commit;
