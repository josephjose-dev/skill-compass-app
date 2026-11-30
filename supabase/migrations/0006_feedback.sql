-- HANDOFF-19 / #5. New migration; 0001-0005 remain unchanged.
-- RLS/grants: https://supabase.com/docs/guides/database/postgres/row-level-security
begin;

create table public.feedback (
  id bigserial primary key,
  report_id text not null unique references public.submissions(report_id) on delete cascade,
  felt_right smallint not null check (felt_right between 1 and 5),
  learned_new boolean not null,
  recommend smallint not null check (recommend between 0 and 10),
  followup_interest text check (followup_interest in ('yes','maybe','no')),
  wanted_course_id text,
  wanted_other text not null default '' check (char_length(wanted_other) <= 300),
  why text not null default '' check (char_length(why) <= 300),
  created_at timestamptz not null default now()
);

create index feedback_felt_right on public.feedback(felt_right);
alter table public.feedback enable row level security;
revoke all on public.feedback from public, anon, authenticated;
revoke all on sequence public.feedback_id_seq from public, anon, authenticated;
revoke all on public.feedback from service_role;
revoke all on sequence public.feedback_id_seq from service_role;
grant select, insert on public.feedback to service_role;
grant usage, select on sequence public.feedback_id_seq to service_role;
-- No UPDATE grant or client policies; feedback cannot replace an existing row.

commit;
