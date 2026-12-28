-- ============================================================================
-- EARLY TESTER SUITE
--
-- Both tables are write-only mailboxes: anyone may post into them, nobody may
-- read them back through the app.
-- ============================================================================

\set ON_ERROR_STOP on

set role anon;
select test_as(null);

-- --- anyone may volunteer, including with no account -------------------------
do $$
begin
  insert into testers (role, name, whatsapp, testing_for, wants_help_with)
       values ('parent', 'Ngozi', '+237600000000', 'My child', 'Spelling');
  insert into test_results values ('T01 anyone may volunteer as a tester', true, 'accepted');
exception when others then
  insert into test_results values ('T01 anyone may volunteer as a tester', false,
    'BLOCKED (' || sqlstate || ')');
end;
$$;

-- --- but a contact is required, or you cannot reach them ---------------------
select expect_denied('T02 a volunteer with no way to contact them is refused', $sql$
  insert into testers (role, name) values ('parent', 'No Contact') $sql$);

-- --- anyone may report a problem from inside the app -------------------------
do $$
begin
  insert into feedback (screen, category, rating, message, user_agent)
       values ('phonics', 'audio', 'confusing', 'No sound on my phone',
               'Android 9; SM-N950U1');
  insert into test_results values ('T03 anyone may send feedback', true, 'accepted');
exception when others then
  insert into test_results values ('T03 anyone may send feedback', false,
    'BLOCKED (' || sqlstate || ')');
end;
$$;

-- --- empty feedback is not stored --------------------------------------------
select expect_denied('T04 feedback with neither message nor rating is refused', $sql$
  insert into feedback (screen, category) values ('home', 'other') $sql$);

-- --- neither list is readable from the app -----------------------------------
select expect_count('T05 anon cannot read the tester list',
       (select count(*) from testers), 0);
select expect_count('T06 anon cannot read feedback',
       (select count(*) from feedback), 0);

reset role;
set role authenticated;
select test_as('00000000-0000-0000-0000-000000000001');
select expect_count('T07 a signed-in parent cannot read the tester list',
       (select count(*) from testers), 0);
select expect_count('T08 nor other people''s feedback',
       (select count(*) from feedback), 0);

select test_as('00000000-0000-0000-0000-00000000000a');
select expect_count('T09 a school cannot read the tester list either',
       (select count(*) from testers), 0);

-- --- a volunteer cannot be edited or deleted from the app --------------------
select expect_no_write('T10 nobody can alter a volunteer record', $sql$
  update testers set name = 'Hijacked' $sql$);
select expect_no_write('T11 nor delete feedback', $sql$
  delete from feedback $sql$);

reset role;
select expect_count('T12 the service role still sees what was submitted',
       (select count(*) from testers where name = 'Ngozi'), 1);

reset role;

