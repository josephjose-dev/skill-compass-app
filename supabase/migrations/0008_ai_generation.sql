-- HANDOFF-20 / issue #13. Additive nullable audit fields only; existing RLS/grants apply.
begin;

alter table public.ai_sessions
  add column labels jsonb,
  add column extra_courses jsonb,
  add column reason_source text,
  add column reason_fallback_reason text;

commit;
