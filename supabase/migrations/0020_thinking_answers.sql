-- Ticket #54. Written only; the coordinator applies it to DEV after review, never PROD without sign-off.
-- 1. Stream thinking answers, "I'm not sure yet" skips and the four quiz-experience answers are saved on the Response.
-- 2. The results feedback card now asks "Did you discover a Course you hadn't thought about?"; learned_new becomes optional (old rows keep it).
-- save_school_response uses jsonb_populate_record and INSERT SELECT r.*, so the nullable submissions columns need no RPC change;
-- until this is applied, the extra keys are simply not stored.
begin;
alter table public.submissions add column thinking_answers jsonb
  check (thinking_answers is null or (jsonb_typeof(thinking_answers) = 'array' and jsonb_array_length(thinking_answers) <= 4));
alter table public.submissions add column skipped_boxes jsonb
  check (skipped_boxes is null or (jsonb_typeof(skipped_boxes) = 'array' and jsonb_array_length(skipped_boxes) <= 40));
alter table public.submissions add column quiz_feedback jsonb
  check (quiz_feedback is null or (jsonb_typeof(quiz_feedback) = 'object' and quiz_feedback - array['personal', 'easy_to_understand', 'say_what_you_think', 'length'] = '{}'::jsonb));
comment on column public.submissions.thinking_answers is
  'Anonymous answers to the four Stream thinking questions: question, chosen words, and redacted Other words (300 characters at most). Zero fixed points.';
comment on column public.submissions.skipped_boxes is
  'IDs of written boxes the student answered "I''m not sure yet". No text; the admin shows the count.';
comment on column public.submissions.quiz_feedback is
  'Four optional tick-only answers about the quiz itself (personal, easy to understand, could say what I think, how the length felt). Never sent to the AI.';

alter table public.feedback alter column learned_new drop not null;
alter table public.feedback add column discovered_course text check (discovered_course in ('yes', 'no', 'not_sure'));
-- Grants are unchanged: service role keeps select and insert only.
commit;
