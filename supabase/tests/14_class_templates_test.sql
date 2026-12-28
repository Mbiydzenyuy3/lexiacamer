-- ============================================================================
-- CLASS TEMPLATE SUITE
--
-- A school should arrive usable. The point being tested is that a director
-- does nothing and parents can already register children.
-- ============================================================================

\set ON_ERROR_STOP on

reset role;

insert into schools (id, name, town, status)
values ('10000000-0000-0000-0000-0000000000cc', 'Fresh School', 'Douala', 'active');

-- Seeded by the onboarding script, which runs as the service role.
select expect_count('T01 a new school is seeded with anglophone classes',
       (select seed_classes('10000000-0000-0000-0000-0000000000cc', 'en')), 8);
select expect_count('T02 and the classes really exist',
       (select count(*) from classes
         where school_id = '10000000-0000-0000-0000-0000000000cc'), 8);

-- The whole point: a parent can now pick a class without the director acting.
select expect_count('T03 a parent can see classes to pick from',
       (select count(*) from list_classes('10000000-0000-0000-0000-0000000000cc')), 8);

-- --- running it again adds nothing -------------------------------------------
select expect_count('T04 re-seeding is idempotent',
       (select seed_classes('10000000-0000-0000-0000-0000000000cc', 'en')), 0);
select expect_count('T05 so no duplicates appear',
       (select count(*) from classes
         where school_id = '10000000-0000-0000-0000-0000000000cc'), 8);

-- --- a bilingual school gets both -------------------------------------------
insert into schools (id, name, status)
values ('10000000-0000-0000-0000-0000000000dd', 'Bilingual School', 'active');
select expect_count('T06 both systems seeds 17 classes',
       (select seed_classes('10000000-0000-0000-0000-0000000000dd', 'both')), 17);

-- --- an unknown system is refused --------------------------------------------
select expect_denied('T07 an unknown system is refused', $sql$
  select seed_classes('10000000-0000-0000-0000-0000000000dd', 'klingon') $sql$);

-- --- a teacher cannot seed, a director of another school cannot either -------
set role authenticated;
select test_as('00000000-0000-0000-0000-0000000000a1');
select expect_denied('T08 a teacher cannot seed classes', $sql$
  select seed_classes('10000000-0000-0000-0000-00000000000a', 'en') $sql$);
select test_as('00000000-0000-0000-0000-00000000000b');
select expect_denied('T09 a director cannot seed another school', $sql$
  select seed_classes('10000000-0000-0000-0000-00000000000a', 'en') $sql$);

-- --- but their own school, yes ------------------------------------------------
select expect_count('T10 a director can seed their own school',
       (select seed_classes('10000000-0000-0000-0000-00000000000b', 'fr')), 9);

reset role;

