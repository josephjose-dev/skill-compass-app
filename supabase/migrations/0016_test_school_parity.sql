-- HANDOFF-28 / issue #29. Local migration only; owner applies separately.
-- Align the test-School predicate with the shared JS rule, including legacy TEST-.
-- Numeric-only new writes, locking, replay claims and permissions stay as in 0011.
-- Rollback: restore save_school_response from 0011 (no data is deleted).
begin;

create or replace function public.save_school_response(p_row jsonb) returns jsonb
language plpgsql set search_path = public, pg_temp as $$
declare r public.submissions; existing public.submissions; n integer;
begin
  r := jsonb_populate_record(null::public.submissions, p_row);
  if r.submission_key is null or r.school_code is null or r.school_code !~ '^[1-9][0-9]{2}$'
      or r.payload_hash is null or r.payload_hash !~ '^[a-f0-9]{64}$' then
    raise exception 'Invalid submission claim';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('submission:' || r.submission_key::text, 0));
  if r.session_id is not null then
    perform pg_advisory_xact_lock(hashtextextended('session:' || r.session_id::text, 0));
  end if;
  select * into existing from public.submissions
    where submission_key = r.submission_key or (r.session_id is not null and session_id = r.session_id)
    order by created_at limit 1;
  if found then
    if existing.school_code <> r.school_code or existing.payload_hash is distinct from r.payload_hash then
      raise exception using errcode = '23505', message = 'Claim conflict';
    end if;
    return jsonb_build_object('report_id', existing.report_id, 'created', false);
  end if;
  -- Prevent an inactive School from gaining a new Response during a concurrent toggle.
  perform 1 from public.schools where code = r.school_code and active for share;
  if not found then raise exception using errcode = '22023', message = 'Unknown or inactive School'; end if;
  n := public.next_student_number(r.school_code);
  r.report_id := lpad(n::text, 4, '0') || '-' || r.school_code;
  r.created_at := now();
  if r.school_code ~ '(^9[0-9]{2}$|^TEST-)' then r.source := 'staff_test'; end if;
  insert into public.submissions select r.*;
  return jsonb_build_object('report_id', r.report_id, 'created', true);
end;
$$;

commit;
