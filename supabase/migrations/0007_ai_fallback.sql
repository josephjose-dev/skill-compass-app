-- HANDOFF-20 / issue #12. Additive nullable fields only; existing RLS/grants apply.
begin;

alter table public.ai_sessions
  add column source text,
  add column fallback_reason text,
  add column fixed_context jsonb,
  add column written jsonb,
  add column section_answers jsonb,
  add column ranking jsonb,
  add column note text,
  add column links jsonb,
  add column generate_latency_ms integer,
  add column reason_latency_ms integer,
  add column prompt_version text;

commit;
