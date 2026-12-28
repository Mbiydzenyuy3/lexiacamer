-- ============================================================================
-- OPTIONAL CLASS SUITE
--
-- Commission is per school, so registering must not require a class. Adding
-- one later must change who can SEE the child, and nothing about the money.
-- ============================================================================

\set ON_ERROR_STOP on

reset role;
insert into auth.users (id, email)
values ('00000000-0000-0000-0000-0000000000e5', 'noclass@test');
insert into students (id, display_name)
values ('30000000-0000-0000-0000-00000000005c', 'No Class Child');
insert into guardianships (student_id, profile_id)
values ('30000000-0000-0000-0000-00000000005c',
        '00000000-0000-0000-0000-0000000000e5');

set role authenticated;
select test_as('00000000-0000-0000-0000-0000000000e5');
select give_consent('30000000-0000-0000-0000-00000000005c', 'school_share', 'test');

-- --- registering with no class at all ----------------------------------------
select claim_school_place('30000000-0000-0000-0000-00000000005c', null,
                          '10000000-0000-0000-0000-00000000000a') as e \gset
reset role;
select expect_count('C01 a child can register with no class',
       (select count(*) from enrolments
         where student_id = '30000000-0000-0000-0000-00000000005c'
           and status = 'active' and class_id is null), 1);
select expect_count('C02 and it is attached to the right school',
       (select count(*) from enrolments
         where student_id = '30000000-0000-0000-0000-00000000005c'
           and school_id = '10000000-0000-0000-0000-00000000000a'), 1);

-- --- the director sees them even without a class -----------------------------
set role authenticated;
select test_as('00000000-0000-0000-0000-00000000000a');
select expect_count('C03 the director sees a class-less child',
       (select count(*) from school_roster('10000000-0000-0000-0000-00000000000a')
         where display_name = 'No Class Child'), 1);

-- --- but no teacher does, because no class means no class teachers ------------
select test_as('00000000-0000-0000-0000-0000000000a1');
select expect_count('C04 a teacher does not see a class-less child',
       (select count(*) from class_roster('20000000-0000-0000-0000-0000000000a1')
         where display_name = 'No Class Child'), 0);

-- --- setting the class makes them visible to that class's teacher ------------
select test_as('00000000-0000-0000-0000-00000000000a');
select set_student_class('30000000-0000-0000-0000-00000000005c',
                         '20000000-0000-0000-0000-0000000000a1');
select test_as('00000000-0000-0000-0000-0000000000a1');
select expect_count('C05 once given a class, the teacher sees them',
       (select count(*) from class_roster('20000000-0000-0000-0000-0000000000a1')
         where display_name = 'No Class Child'), 1);

-- --- and the school registration is unchanged, so commission is unaffected ----
reset role;
select expect_count('C06 the school registration did not move',
       (select count(*) from enrolments
         where student_id = '30000000-0000-0000-0000-00000000005c'
           and school_id = '10000000-0000-0000-0000-00000000000a'
           and status = 'active'), 1);

-- --- a class from another school is refused ----------------------------------
set role authenticated;
select test_as('00000000-0000-0000-0000-0000000000e5');
select expect_denied('C07 cannot be put in another school''s class', $sql$
  select set_student_class('30000000-0000-0000-0000-00000000005c',
                           '20000000-0000-0000-0000-0000000000b1') $sql$);

-- --- a stranger cannot move a child ------------------------------------------
select test_as('00000000-0000-0000-0000-0000000000ff');
select expect_denied('C08 a stranger cannot set a child''s class', $sql$
  select set_student_class('30000000-0000-0000-0000-00000000005c',
                           '20000000-0000-0000-0000-0000000000a2') $sql$);

-- --- the school roster is director-only --------------------------------------
select test_as('00000000-0000-0000-0000-0000000000a1');
select expect_count('C09 a teacher cannot pull the whole-school roster',
       (select count(*) from school_roster('10000000-0000-0000-0000-00000000000a')), 0);
select test_as('00000000-0000-0000-0000-00000000000b');
select expect_count('C10 nor a director of another school',
       (select count(*) from school_roster('10000000-0000-0000-0000-00000000000a')), 0);

reset role;

