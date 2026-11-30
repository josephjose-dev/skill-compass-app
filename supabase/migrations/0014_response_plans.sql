-- HANDOFF-21 / #21. Written only; the owner applies this after review.
-- 0012 was assigned to #24 and 0013 to #20 but neither was used; owner reserved 0014 for #21.
begin;
alter table public.submissions add column plans jsonb;
alter table public.submissions add constraint submissions_plans_shape check (
  plans is null or case when jsonb_typeof(plans) = 'object' then
    plans ?& array['years', 'where', 'district'] and
    plans - array['years', 'where', 'district'] = '{}'::jsonb
  else false end
);
comment on column public.submissions.plans is
  'Optional study years, location preference and district; never scoring input. Same retention as the Response.';
-- save_school_response uses jsonb_populate_record and INSERT SELECT r.*,
-- so the nullable column is carried without replacing the claim/counter RPC.
commit;
