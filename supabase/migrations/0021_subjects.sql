-- Ticket #67. Written only; NEVER applied by this build lane.
begin;
alter table public.submissions add column subjects jsonb
  check (subjects is null or (
    jsonb_typeof(subjects) = 'array'
    and jsonb_array_length(subjects) between 1 and 18
    and subjects <@ '["physics","chemistry","biology","maths","computer_science","accountancy","business_studies","economics","computer_applications","history","political_science","geography","sociology","psychology","geology","art","english","statistics"]'::jsonb
  ));
comment on column public.submissions.subjects is
  'Anonymous subject IDs actually selected; null means an older Response. Legacy stream_group remains for compatibility. Admission conditions still apply.';
-- save_school_response uses jsonb_populate_record and INSERT SELECT r.*.
commit;
