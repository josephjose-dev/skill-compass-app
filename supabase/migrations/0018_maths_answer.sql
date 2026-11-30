-- Ticket #40. Written only; coordinator applies to DEV after review.
begin;
alter table public.submissions add column maths_answer text
  check (maths_answer in ('yes', 'no'));
comment on column public.submissions.maths_answer is
  'Anonymous Maths answer; null means not recorded in older Responses.';
-- save_school_response uses jsonb_populate_record and INSERT SELECT r.*.
commit;
