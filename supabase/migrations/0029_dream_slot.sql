-- Ticket #73. Written only; NEVER applied by this build lane.
begin;

alter table public.submissions add column if not exists dream_course_id text
  check (dream_course_id is null or dream_course_id ~ '^[a-z0-9_]{2,32}$');

alter table public.submissions add column if not exists dream_slot_applied boolean not null default false;

alter table public.submissions add column if not exists clash_answers jsonb
  check (clash_answers is null or (
    jsonb_typeof(clash_answers) in ('object', 'array')
  ));

comment on column public.submissions.dream_course_id is
  'Validated Course ID mapped from the student dream; null when AI did not map, or on fallback.';

comment on column public.submissions.dream_slot_applied is
  'True if an allowed dream course outside top 3 was placed at slot #3; false otherwise.';

comment on column public.submissions.clash_answers is
  'Clash question answers (choice option IDs and cleaned text capped at 300 chars); null when no clash talk occurred.';

alter table public.ai_sessions add column if not exists dream_course_id text
  check (dream_course_id is null or dream_course_id ~ '^[a-z0-9_]{2,32}$');

alter table public.ai_sessions add column if not exists dream_mapping jsonb
  check (dream_mapping is null or (
    jsonb_typeof(dream_mapping) = 'array' and jsonb_array_length(dream_mapping) <= 2
  ));

alter table public.ai_sessions add column if not exists dream_clash boolean;

alter table public.ai_sessions add column if not exists dream_slot_applied boolean not null default false;

alter table public.ai_sessions add column if not exists clash_answers jsonb
  check (clash_answers is null or (
    jsonb_typeof(clash_answers) in ('object', 'array')
  ));

comment on column public.ai_sessions.dream_course_id is
  'Validated Course ID mapped from student dream; null when AI did not map, or on fallback.';

comment on column public.ai_sessions.dream_mapping is
  'AI dream mapping array with up to 2 items (course_id, quote); null when not mapped.';

comment on column public.ai_sessions.dream_clash is
  'True if dream mapped only to ineligible or stream-mismatched courses; null/false otherwise.';

comment on column public.ai_sessions.dream_slot_applied is
  'True if allowed dream course outside top 3 was placed at slot #3; false otherwise.';

comment on column public.ai_sessions.clash_answers is
  'Clash question answers captured in reason handler; null when no clash talk occurred.';

commit;
