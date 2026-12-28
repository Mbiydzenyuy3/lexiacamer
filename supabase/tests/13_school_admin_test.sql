-- ============================================================================
-- SCHOOL ADMINISTRATION SUITE
--
-- A director can build their school; a teacher cannot widen their own access.
-- ============================================================================

\set ON_ERROR_STOP on

set role authenticated;

-- --- a director can create a class -------------------------------------------
select test_as('00000000-0000-0000-0000-00000000000a');
select create_class('10000000-0000-0000-0000-00000000000a',
                    'Class A3', '2026/27') as newclass \gset
select expect_count('A01 a director can create a class',
       (select count(*) from my_classes() where class_name = 'Class A3'), 1);

-- --- a teacher cannot ---------------------------------------------------------
select test_as('00000000-0000-0000-0000-0000000000a1');
select expect_denied('A02 a teacher cannot create a class', $sql$
  select create_class('10000000-0000-0000-0000-00000000000a', 'Sneaky') $sql$);
select expect_count('A03 and the class was not created',
       (select count(*) from classes where name = 'Sneaky'), 0);

-- --- nor can a director of a DIFFERENT school ---------------------------------
select test_as('00000000-0000-0000-0000-00000000000b');
select expect_denied('A04 a director cannot create a class elsewhere', $sql$
  select create_class('10000000-0000-0000-0000-00000000000a', 'Trespass') $sql$);

-- --- a teacher cannot assign themselves to the new class ----------------------
-- This is the insider path: widening your own view of pupils without the
-- director knowing.
select test_as('00000000-0000-0000-0000-0000000000a1');
select expect_denied('A05 a teacher cannot assign themselves', $sql$
  select assign_teacher('$sql$ || :'newclass' || $sql$',
                        '00000000-0000-0000-0000-0000000000a1') $sql$);
select expect_count('A06 so the new class is still not theirs',
       (select count(*) from my_classes() where class_name = 'Class A3'), 0);

-- --- the director assigns them, and now it is -------------------------------
select test_as('00000000-0000-0000-0000-00000000000a');
select assign_teacher(:'newclass', '00000000-0000-0000-0000-0000000000a1');
select test_as('00000000-0000-0000-0000-0000000000a1');
select expect_count('A07 an assigned teacher sees the class',
       (select count(*) from my_classes() where class_name = 'Class A3'), 1);

-- --- and unassigning closes it again -----------------------------------------
select test_as('00000000-0000-0000-0000-00000000000a');
select unassign_teacher(:'newclass', '00000000-0000-0000-0000-0000000000a1');
select test_as('00000000-0000-0000-0000-0000000000a1');
select expect_count('A08 an unassigned teacher loses the class',
       (select count(*) from my_classes() where class_name = 'Class A3'), 0);
select expect_count('A09 and its roster',
       (select count(*) from class_roster(:'newclass')), 0);

-- --- a director cannot assign someone from another school ---------------------
select test_as('00000000-0000-0000-0000-00000000000a');
select expect_denied('A10 cannot assign a non-member', $sql$
  select assign_teacher('$sql$ || :'newclass' || $sql$',
                        '00000000-0000-0000-0000-00000000000b') $sql$);
select expect_denied('A11 cannot assign a stranger', $sql$
  select assign_teacher('$sql$ || :'newclass' || $sql$',
                        '00000000-0000-0000-0000-0000000000ff') $sql$);

-- --- the member list is director-only ----------------------------------------
select expect_count('A12 a director sees their school members',
       (select count(*) from school_members_list(
          '10000000-0000-0000-0000-00000000000a')), 3);
select test_as('00000000-0000-0000-0000-0000000000a1');
select expect_count('A13 a teacher cannot enumerate colleagues',
       (select count(*) from school_members_list(
          '10000000-0000-0000-0000-00000000000a')), 0);
select test_as('00000000-0000-0000-0000-0000000000ff');
select expect_count('A14 a stranger sees no members',
       (select count(*) from school_members_list(
          '10000000-0000-0000-0000-00000000000a')), 0);

-- --- an empty class name is refused -------------------------------------------
select test_as('00000000-0000-0000-0000-00000000000a');
select expect_denied('A15 a class needs a name', $sql$
  select create_class('10000000-0000-0000-0000-00000000000a', '   ') $sql$);

reset role;

