-- Ticket #68. Written only; NEVER applied by this build lane.
begin;
alter table public.submissions add column stream_fit text
  check (stream_fit is null or stream_fit in ('yes', 'partly', 'no'));
comment on column public.submissions.stream_fit is
  'Anonymous Stream fit answer (yes/partly/no); null means an older Response; unmatched subjects store ''no''.';
-- A CHECK cannot hold a subquery, so each entry is validated in an immutable function.
create function public.valid_filled_places(j jsonb) returns boolean
  language sql immutable as $$
  select j is null or (
    jsonb_typeof(j) = 'array'
    and jsonb_array_length(j) <= 3
    and not exists (
      select 1 from jsonb_array_elements(j) e
      where jsonb_typeof(e) <> 'object'
        or jsonb_typeof(e->'id') is distinct from 'string'
        or (e->>'id') !~ '^[a-z0-9_]{1,40}$'
        or (e->>'filled_from') is distinct from 'partly' and (e->>'filled_from') is distinct from 'eligible'
    )
  )
$$;
alter table public.submissions add column filled_places jsonb
  check (public.valid_filled_places(filled_places));
comment on column public.submissions.filled_places is
  'Anonymous array of top-3 courses that filled an empty place under Stream fit; null when no places were filled or older Response.';
-- save_school_response uses jsonb_populate_record and INSERT SELECT r.*.
commit;
