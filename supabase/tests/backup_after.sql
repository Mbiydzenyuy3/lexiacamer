-- After a restore: triggers, permissions and phone links must all still work.
\set ON_ERROR_STOP on
select id as kid from students where display_name = 'Éyenga Ngwa' \gset
set role anon;
select sync_activity(repeat('b', 64), jsonb_build_array(jsonb_build_object(
  'id', gen_random_uuid(), 'kind', 'word_completed', 'occurred_at', now()))) as saved \gset
reset role;
select 1 / (:saved = 1)::int as play_from_the_phone_is_saved;
select 1 / (words = 1)::int as and_counted from progress where student_id = :'kid';
set role authenticated;
select test_as('00000000-0000-0000-0000-0000000000b1');
select 1 / (count(*) = 1)::int as the_parent_sees_only_their_child from students;
select test_as(gen_random_uuid());
select 1 / (count(*) = 0)::int as a_stranger_sees_none from students;
