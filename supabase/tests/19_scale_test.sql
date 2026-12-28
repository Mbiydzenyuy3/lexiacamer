-- ============================================================================
-- SCALE HARDENING SUITE (0022, 0023)
-- The two-device race needs two connections: see tests/integration.
-- ============================================================================
\set ON_ERROR_STOP on
reset role;
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000f1', 'scale1@test'),
  ('00000000-0000-0000-0000-0000000000f2', 'scale2@test');

-- --- one request id is one child --------------------------------------------
set role authenticated;
select test_as('00000000-0000-0000-0000-0000000000f1');
select create_student('Retry', 'lion', 'test', true, '99999999-0000-0000-0000-000000000001') as a \gset
select create_student('Retry', 'lion', 'test', true, '99999999-0000-0000-0000-000000000001') as b \gset
select expect_count('H01 a retried create returns the same child', (:'a' = :'b')::int, 1);
select expect_count('H02 and only one child exists',
       (select count(*) from students where display_name = 'Retry'), 1);
select expect_denied('H03 a request id does not get round consent', $sql$
  select create_student('X', 'lion', null, false, '99999999-0000-0000-0000-000000000001') $sql$);
select expect_count('H04 the four-argument call still works',
       (select count(create_student('Old App', 'lion', 'test', true))), 1);
select issue_device_grant(:'a') as tok \gset

select test_as('00000000-0000-0000-0000-0000000000f2');
select create_student('Other', 'lion', 'test', true, '99999999-0000-0000-0000-000000000001') as c \gset
select expect_count('H05 another parent''s request id never reaches this child', (:'a' = :'c')::int, 0);

-- --- a fast clock -----------------------------------------------------------
reset role; set role anon; select test_as(null);
select expect_count('H06 events from a fast clock are kept', (select sync_activity(:'tok', jsonb_build_array(
  jsonb_build_object('id', '99999999-0000-0000-0000-0000000000a1', 'kind', 'word_missed',
                     'payload', '{"letters":["A"]}'::jsonb, 'occurred_at', now() + interval '1 day'),
  jsonb_build_object('id', '99999999-0000-0000-0000-0000000000a2', 'kind', 'word_completed',
                     'occurred_at', now() + interval '1 day 1 millisecond')))), 2);
reset role;
select expect_count('H07 none is stored in the future',
       (select count(*) from activity_events where student_id = :'a' and occurred_at > now()), 0);
select expect_count('H08 none is placed before the device was linked',
       (select count(*) from activity_events e join device_grants g on g.id = e.device_grant_id
         where e.student_id = :'a' and e.occurred_at < g.issued_at), 0);
select expect_count('H09 the totals include them',
       (select words from progress where student_id = :'a'), 1);
set role anon;
select expect_count('H10 activity from before the link is still refused',
  (select sync_activity(:'tok', jsonb_build_array(jsonb_build_object(
     'id', gen_random_uuid(), 'kind', 'word_completed', 'occurred_at', now() - interval '2 days')))), 0);
select set_config('lexia.tok', :'tok', false);
select expect_denied('H11 an oversized payload is refused', $sql$
  select sync_activity(current_setting('lexia.tok'), jsonb_build_array(jsonb_build_object(
     'id', gen_random_uuid(), 'kind', 'word_completed', 'occurred_at', now(),
     'payload', jsonb_build_object('x', repeat('a', 3000))))) $sql$);

-- --- rate limits ------------------------------------------------------------
select set_config('request.headers', '{"cf-connecting-ip":"10.0.0.1"}', false);
insert into feedback (message) select 'hi' from generate_series(1, 100);
select expect_denied('H12 the 101st feedback in an hour is refused', $sql$
  insert into feedback (message) values ('one more') $sql$);
select set_config('request.headers', '{"cf-connecting-ip":"10.0.0.2"}', false);
insert into feedback (message) values ('from someone else');
reset role;
select expect_count('H13 another caller is not affected',
       (select count(*) from feedback where message = 'from someone else'), 1);
select expect_count('H14 no address is stored in readable form',
       (select count(*) from rate_limits where bucket like '%10.0.0.%'), 0);

-- --- internal functions stay internal ---------------------------------------
select expect_count('H15 app users cannot call internal function ' || f,
       (has_function_privilege('authenticated', f, 'execute')
        or has_function_privilege('anon', f, 'execute'))::int, 0)
  from unnest(array[
    'hit_rate_limit(text, integer, interval)', 'caller_bucket()',
    'recompute_progress(uuid)', 'record_billing_for_student(uuid)',
    'school_student_months(uuid, date, date)', 'has_live_consent(uuid, text)',
    'purge_expired()']) f;

-- --- nightly purge ----------------------------------------------------------
update rate_limits set window_start = now() - interval '3 days';
select purge_expired();
select expect_count('H16 old counters are purged', (select count(*) from rate_limits), 0);
select expect_count('H17 live device tokens are not',
       (select count(*) from device_grants where student_id = :'a'), 1);
