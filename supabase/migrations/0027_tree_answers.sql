-- Ticket #69. Written only; NEVER applied by this build lane.
begin;

create function public.valid_tree_answers(j jsonb) returns boolean
  language sql immutable as $$
  select j is null or (
    jsonb_typeof(j) = 'array'
    and jsonb_array_length(j) >= 5
    and jsonb_array_length(j) <= 8
    and not exists (
      select 1 from jsonb_array_elements(j) e
      where jsonb_typeof(e) <> 'object'
        or jsonb_typeof(e->'nodeId') is distinct from 'string'
        or (e->>'nodeId') !~ '^[a-z0-9_]{1,60}$'
        or (e ? 'written' and (jsonb_typeof(e->'written') is distinct from 'string' or char_length(e->>'written') > 300))
        or (not (e ? 'written') and (jsonb_typeof(e->'optionId') is distinct from 'string' or (e->>'optionId') !~ '^[a-z0-9_]{1,60}$'))
    )
  )
$$;

alter table public.submissions add column tree_answers jsonb
  check (public.valid_tree_answers(tree_answers));

comment on column public.submissions.tree_answers is
  'Anonymous Deep-dive tree question and option IDs or cleaned written answers; null for legacy or non-tree Response.';

commit;
