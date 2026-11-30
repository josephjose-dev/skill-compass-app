-- HANDOFF-28 / #30. School 100 "Open demo": the plain demo link with no ?s= uses it.
-- Real data (not 900-999), so trip Responses show in the admin Overview by default.
-- Applied to DEV by the coordinator on 2026-10-12 with the owner's OK. Idempotent.
-- Rollback: update public.schools set active = false where code = '100';
insert into public.schools (code, name, active) values ('100', 'Open demo', true)
  on conflict (code) do update set name = excluded.name, active = true;
