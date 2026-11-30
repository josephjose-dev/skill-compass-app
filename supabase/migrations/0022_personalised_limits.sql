-- HANDOFF-35 / #72. File only: never applied by the build lane.
begin;
alter table public.submissions add column ai_questions_asked integer
  check (ai_questions_asked between 0 and 15);
alter table public.submissions add column elapsed_ms integer
  check (elapsed_ms between 0 and 1200000);
comment on column public.submissions.ai_questions_asked is
  'Number of AI questions shown, excluding the two server-authored closing questions. Anonymous quiz metric; same retention as the Response.';
comment on column public.submissions.elapsed_ms is
  'Milliseconds since quiz start, capped at the twenty-minute quiz limit. Anonymous quiz metric; same retention as the Response.';
commit;
