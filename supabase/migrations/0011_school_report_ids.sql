-- HANDOFF-21 / #18. 0009 is reserved for #14; 0010 for #15. Written only; owner applies.
begin;

alter table public.submissions add column submission_key uuid;
-- Historic rows have no claim/hash. New writes require a hash in the RPC below.
alter table public.submissions add column payload_hash text check (payload_hash ~ '^[a-f0-9]{64}$');
create unique index submissions_submission_key_unique on public.submissions(submission_key)
  where submission_key is not null;
create unique index submissions_ai_session_unique on public.submissions(session_id)
  where session_id is not null;

create table public.school_student_numbers (
  school_code text primary key references public.schools(code) on delete cascade check (school_code ~ '^[1-9][0-9]{2}$'),
  last_number integer not null default 0 check (last_number between 0 and 9999)
);
alter table public.school_student_numbers enable row level security;
revoke all on public.school_student_numbers from public, anon, authenticated;
grant select, insert, update on public.school_student_numbers to service_role;

create function public.next_student_number(p_school_code text) returns integer
language plpgsql set search_path = public, pg_temp as $$
declare n integer;
begin
  insert into public.school_student_numbers(school_code) values (p_school_code)
    on conflict (school_code) do nothing;
  update public.school_student_numbers set last_number = last_number + 1
    where school_code = p_school_code and last_number < 9999 returning last_number into n;
  if n is null then raise exception 'Student number exhausted'; end if;
  return n;
end;
$$;

-- Key/session locks serialize retries before the counter advances. Every lock,
-- number and insert shares a transaction; insertion failure rolls it all back.
create function public.save_school_response(p_row jsonb) returns jsonb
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
  if r.school_code ~ '^9[0-9]{2}$' then r.source := 'staff_test'; end if;
  insert into public.submissions select r.*;
  return jsonb_build_object('report_id', r.report_id, 'created', true);
end;
$$;

revoke all on function public.next_student_number(text) from public, anon, authenticated;
revoke all on function public.save_school_response(jsonb) from public, anon, authenticated;
grant execute on function public.next_student_number(text) to service_role;
grant execute on function public.save_school_response(jsonb) to service_role;
commit;
