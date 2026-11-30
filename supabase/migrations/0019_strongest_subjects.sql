-- Ticket #41. Written only; coordinator applies to DEV after review.
begin;
alter table public.submissions add column strongest_subjects jsonb
  check (strongest_subjects is null or (jsonb_typeof(strongest_subjects) = 'array'
    and jsonb_array_length(strongest_subjects) <= 2));
alter table public.submissions add column enjoyed_subject text
  check (enjoyed_subject is null or char_length(enjoyed_subject) <= 40);
comment on column public.submissions.strongest_subjects is
  'Anonymous Strongest subjects (up to two subject IDs); null means not recorded in older Responses.';
comment on column public.submissions.enjoyed_subject is
  'Anonymous subject ID the student would enjoy studying more; null means not recorded.';
-- Any "Other" subject text is a Written answer in submissions.written, redacted and capped at 300 characters.
-- save_school_response uses jsonb_populate_record and INSERT SELECT r.*, so no RPC change is needed.
commit;
