-- HANDOFF-20 / issue #14. New nullable evidence/usage fields; existing RLS and revokes apply.
begin;

alter table public.ai_sessions
  add column adjustments jsonb,
  add column pick jsonb,
  add column reason_tokens_in integer,
  add column reason_tokens_out integer,
  add column reason_cost_inr numeric,
  add column reason_model text;

commit;
