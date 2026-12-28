-- LOAD-TEST DATA. Throwaway database only: never run this against a real project.
-- 5,000 families, 100 schools x 5 classes x 10 pupils, ~1M events, plus one
-- child with 20,000 events (years of daily use) to expose per-child costs.
\set ON_ERROR_STOP on
select setseed(0.42);
set session_replication_role = replica;   -- skip triggers: this is bulk history

insert into auth.users (id, email)
select ('a0000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid, 'p' || n || '@load.test'
  from generate_series(1, 5100) n;
insert into profiles (id, email) select id, email from auth.users where email like '%@load.test';

insert into students (id, display_name)
select ('b0000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid, 'Child ' || n
  from generate_series(1, 5000) n;
insert into guardianships (student_id, profile_id, started_at)
select ('b0000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid,
       ('a0000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid, now() - interval '200 days'
  from generate_series(1, 5000) n;
insert into progress (student_id)
select id from students where display_name like 'Child %';

-- The device token of child n is simply its number, zero-padded to 64.
insert into device_grants (token_hash, student_id, issued_by, issued_at, expires_at)
select encode(extensions.digest(lpad(n::text, 64, '0'), 'sha256'), 'hex'),
       ('b0000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid,
       ('a0000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid,
       now() - interval '100 days', now() + interval '80 days'
  from generate_series(1, 5000) n;

-- Directors are adults 5001..5100, one per school.
insert into schools (id, name, town)
select ('c0000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid, 'School ' || n, 'Town ' || n % 20
  from generate_series(1, 100) n;
insert into school_members (school_id, profile_id, role, started_on)
select ('c0000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid,
       ('a0000000-0000-0000-0000-' || lpad((5000 + n)::text, 12, '0'))::uuid, 'director', current_date - 200
  from generate_series(1, 100) n;
insert into classes (id, school_id, name)
select ('d0000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid,
       ('c0000000-0000-0000-0000-' || lpad(((n - 1) / 5 + 1)::text, 12, '0'))::uuid, 'Class ' || n
  from generate_series(1, 500) n;
insert into enrolments (student_id, class_id, school_id, started_on)
select ('b0000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid,
       ('d0000000-0000-0000-0000-' || lpad(((n - 1) / 10 + 1)::text, 12, '0'))::uuid,
       ('c0000000-0000-0000-0000-' || lpad(((n - 1) / 50 + 1)::text, 12, '0'))::uuid, current_date - 100
  from generate_series(1, 5000) n;

insert into school_directory (name, town, region, external_ref)
select (array['Government','Catholic','Bilingual','Presbyterian','Islamic'])[1 + n % 5]
       || ' School ' || md5(n::text), 'Town ' || n % 300, 'Region ' || n % 10, 'load/' || n
  from generate_series(1, 20000) n;

insert into activity_events (id, student_id, kind, payload, occurred_at)
select gen_random_uuid(),
       ('b0000000-0000-0000-0000-' || lpad((1 + n % 5000)::text, 12, '0'))::uuid,
       (array['word_completed','word_completed','phoneme_attempt','word_missed','round_completed'])[1 + (random() * 4)::int],
       '{"letters":["A","TH"],"letter":"A","correct":true}'::jsonb,
       now() - random() * interval '90 days'
  from generate_series(1, 1000000) n;
insert into activity_events (id, student_id, kind, payload, occurred_at)
select gen_random_uuid(), 'b0000000-0000-0000-0000-000000005000'::uuid, 'word_completed', '{}',
       now() - random() * interval '90 days'
  from generate_series(1, 20000) n;

set session_replication_role = origin;
vacuum analyze;   -- also merges the trigram index's pending entries
