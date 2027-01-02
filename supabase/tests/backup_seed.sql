-- On top of what the other suites leave behind: names and notes written to
-- break a careless export, and one child whose phone must still work after.
\set ON_ERROR_STOP on
drop table if exists test_results cascade;   -- the suites' own scoreboard, not ours
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000b1', 'backup@test');
set role authenticated;
select test_as('00000000-0000-0000-0000-0000000000b1');
select create_student('Éyenga Ngwa', 'lion', 'test', true) as kid \gset
reset role;
insert into device_grants (token_hash, student_id, issued_by, expires_at)
values (encode(extensions.digest(repeat('b', 64), 'sha256'), 'hex'), :'kid', '00000000-0000-0000-0000-0000000000b1', now() + interval '90 days');
insert into feedback (message) values
  (E'tab\there, new\nline, back\\slash, \\. alone'), (E'\\.'), (E'\\N'), ('quote '' and "double"; drop table students;'), ('☺ ŋ ɓ');
insert into feedback (rating, message) values ('great', null), ('great', '');
