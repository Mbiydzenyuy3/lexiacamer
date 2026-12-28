-- ============================================================================
-- ROSTER COUNTS (0024): an event is counted once, however many ways the
-- caller is allowed to see it.
-- ============================================================================
\set ON_ERROR_STOP on
reset role;
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000020d1', 'twice@test');
insert into school_members (school_id, profile_id, role, started_on)
values ('10000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000020d1', 'director', '2026-01-01');
insert into students (id, display_name) values ('30000000-0000-0000-0000-0000000020d1', 'Twice');
-- Left the class and came back, and the director is also the child's parent.
insert into guardianships (student_id, profile_id) values
  ('30000000-0000-0000-0000-0000000020d1', '00000000-0000-0000-0000-0000000020d1');
insert into enrolments (student_id, class_id, school_id, status, started_on, ended_on) values
  ('30000000-0000-0000-0000-0000000020d1', '20000000-0000-0000-0000-0000000000a1', '10000000-0000-0000-0000-00000000000a', 'ended', current_date - 60, current_date - 30),
  ('30000000-0000-0000-0000-0000000020d1', '20000000-0000-0000-0000-0000000000a1', '10000000-0000-0000-0000-00000000000a', 'active', current_date - 20, null);
insert into activity_events (id, student_id, kind, payload, occurred_at) values
  (gen_random_uuid(), '30000000-0000-0000-0000-0000000020d1', 'word_completed', '{}', now() - interval '40 days'),
  (gen_random_uuid(), '30000000-0000-0000-0000-0000000020d1', 'word_completed', '{}', now() - interval '5 days'),
  (gen_random_uuid(), '30000000-0000-0000-0000-0000000020d1', 'word_missed', '{"letters":["B","TH"]}', now() - interval '4 days'),
  (gen_random_uuid(), '30000000-0000-0000-0000-0000000020d1', 'word_missed', '{"letters":["TH"]}', now() - interval '3 days');

set role authenticated;
select test_as('00000000-0000-0000-0000-0000000020d1');
select expect_count('Q01 class roster counts each word once',
  (select words from class_roster('20000000-0000-0000-0000-0000000000a1') where display_name = 'Twice'), 2);
select expect_count('Q02 and each miss once',
  (select misses from class_roster('20000000-0000-0000-0000-0000000000a1') where display_name = 'Twice'), 2);
select expect_count('Q03 the most missed sound is right',
  (select (top_missed = 'TH')::int from class_roster('20000000-0000-0000-0000-0000000000a1') where display_name = 'Twice'), 1);
select expect_count('Q04 school roster counts each word once',
  (select words from school_roster('10000000-0000-0000-0000-00000000000a') where display_name = 'Twice'), 2);
