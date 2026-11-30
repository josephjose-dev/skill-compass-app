-- HANDOFF-19 / #3: tracer tables only. Later tickets add the other pilot tables.
begin;

create table public.schools (
  code text primary key check (code ~ '^[A-Z0-9-]{3,16}$'),
  name text,
  board text,
  is_paying boolean default false,
  watermark_off boolean default false,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- WEB is a journey sentinel, not a real School; it satisfies the Response FK.
insert into public.schools (code, name) values ('WEB', 'Web journey');

create table public.submissions (
  report_id text primary key,
  source text not null check (source in ('real', 'synthetic', 'staff_test', 'dry_run')),
  school_code text references public.schools(code),
  grade smallint not null check (grade in (11,12)),
  stream_group text,
  quiz_version text,
  question_set_id text,
  catalog_version text,
  session_id uuid,
  answers jsonb,
  written jsonb,
  det_ranking jsonb,
  ai_questions jsonb,
  ai_answers jsonb,
  ai_status text,
  honesty jsonb,
  override jsonb,
  final_top3 jsonb,
  ai_note text,
  model text,
  tokens_in integer,
  tokens_out integer,
  cost_inr numeric(10,4),
  created_at timestamptz not null default now()
);

create index submissions_school_created on public.submissions(school_code, created_at);
create index submissions_source on public.submissions(source);

alter table public.schools enable row level security;
alter table public.submissions enable row level security;
revoke all on public.schools from anon, authenticated;
revoke all on public.submissions from anon, authenticated;
grant select, insert, update, delete on public.schools to service_role;
grant select, insert, update, delete on public.submissions to service_role;
-- No client policies: only the server service role can read/write.

commit;
