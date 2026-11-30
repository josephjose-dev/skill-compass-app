-- Ticket #71. Written only; NEVER applied by this build lane.
begin;
alter table public.submissions add column dream text
  check (dream is null or char_length(dream) <= 300);

alter table public.submissions add column matters_most jsonb
  check (matters_most is null or (
    jsonb_typeof(matters_most) = 'array'
    and jsonb_array_length(matters_most) <= 2
    -- no duplicate IDs (a repeated ID, or two written items, is rejected)
    and (jsonb_array_length(matters_most) < 2 or matters_most->0 is distinct from matters_most->1)
    -- at most one written item
    and (jsonb_array_length(matters_most) < 2
         or not (jsonb_typeof(matters_most->0) = 'object' and jsonb_typeof(matters_most->1) = 'object'))
    and (
      matters_most->0 is null or (
        (jsonb_typeof(matters_most->0) = 'string' and matters_most->>0 in ('work_i_enjoy', 'good_pay', 'steady_job', 'helping_people', 'close_to_home', 'working_abroad', 'being_creative', 'respect_from_others'))
        or (jsonb_typeof(matters_most->0) = 'object' and (matters_most->0) ? 'other' and (matters_most->0) - 'other' = '{}'::jsonb
            and jsonb_typeof(matters_most->0->'other') = 'string' and char_length(matters_most->0->>'other') <= 300)
      )
    )
    and (
      matters_most->1 is null or (
        (jsonb_typeof(matters_most->1) = 'string' and matters_most->>1 in ('work_i_enjoy', 'good_pay', 'steady_job', 'helping_people', 'close_to_home', 'working_abroad', 'being_creative', 'respect_from_others'))
        or (jsonb_typeof(matters_most->1) = 'object' and (matters_most->1) ? 'other' and (matters_most->1) - 'other' = '{}'::jsonb
            and jsonb_typeof(matters_most->1->'other') = 'string' and char_length(matters_most->1->>'other') <= 300)
      )
    )
  ));

comment on column public.submissions.dream is
  'Optional student dream job or life in mind; nullable and capped at 300 characters. Never exported.';

comment on column public.submissions.matters_most is
  'Optional array of up to 2 items in order of preference (known option IDs or a written item). Written item never exported.';
-- save_school_response uses jsonb_populate_record and INSERT SELECT r.*.
commit;
