-- HANDOFF-22A / issue #8. Local only; owner applies to DEV after review.
begin;

-- 0004 already grants SELECT. Upsert needs these two privileges, never DELETE.
grant insert, update on public.reviews to service_role;
-- admin_audit retains 0004's SELECT/INSERT only; no grants added here.

-- One transaction: if the audit insert fails, the review rolls back too.
create function public.admin_write_review(
  p_report_id text, p_status text, p_tags text[], p_note text, p_reviewer text
) returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  saved public.reviews%rowtype;
  response_source text;
  response_school text;
begin
  if p_report_id is null or p_report_id !~ '^[A-Za-z0-9._-]{1,80}$'
    or p_status is null or p_status not in ('new', 'reviewed', 'actioned')
    or p_tags is null or cardinality(p_tags) > 20
    or exists (select 1 from unnest(p_tags) as t(tag)
      where tag is null or length(btrim(tag)) = 0 or length(tag) > 50)
    or length(p_note) > 2000 then
    raise exception 'Invalid review' using errcode = '22023';
  end if;
  if not exists (select 1 from public.admins where email = p_reviewer) then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;
  select source, school_code into response_source, response_school
    from public.submissions where report_id = p_report_id;
  if not found then return null; end if;

  insert into public.reviews (report_id, status, tags, note, reviewer, updated_at)
    values (p_report_id, p_status, p_tags, p_note, p_reviewer, clock_timestamp())
    on conflict (report_id) do update set
      status = excluded.status, tags = excluded.tags, note = excluded.note,
      reviewer = excluded.reviewer, updated_at = excluded.updated_at
    returning * into saved;
  insert into public.admin_audit (email, action, detail)
    values (p_reviewer, 'review', jsonb_build_object(
      'report_id', p_report_id, 'status', 200, 'review_status', p_status));
  return jsonb_build_object('review', to_jsonb(saved),
    'source', response_source, 'school_code', response_school);
end;
$$;
revoke all on function public.admin_write_review(text, text, text[], text, text) from public, anon, authenticated;
grant execute on function public.admin_write_review(text, text, text[], text, text) to service_role;

commit;
