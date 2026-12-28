-- ============================================================================
-- DUPLICATE CLASS SUITE
--
-- A school cannot end up with two classes of the same name in the same year,
-- which would leave a parent picking between identical options and half the
-- pupils in a class their teacher does not have.
-- ============================================================================

\set ON_ERROR_STOP on

set role authenticated;
select test_as('00000000-0000-0000-0000-00000000000a');   -- director of School A

select create_class('10000000-0000-0000-0000-00000000000a',
                    'Reception', '2026/27') as c1 \gset

-- --- the same name again is refused -------------------------------------------
select expect_denied('U01 the same class name is refused', $sql$
  select create_class('10000000-0000-0000-0000-00000000000a',
                      'Reception', '2026/27') $sql$);

-- --- and casing does not sneak one past ---------------------------------------
select expect_denied('U02 different casing is still the same class', $sql$
  select create_class('10000000-0000-0000-0000-00000000000a',
                      'reception', '2026/27') $sql$);

-- --- nor does surrounding whitespace ------------------------------------------
select expect_denied('U03 padded whitespace is still the same class', $sql$
  select create_class('10000000-0000-0000-0000-00000000000a',
                      '  Reception  ', '2026/27') $sql$);

reset role;
select expect_count('U04 exactly one Reception exists',
       (select count(*) from classes
         where school_id = '10000000-0000-0000-0000-00000000000a'
           and lower(name) = 'reception'), 1);
set role authenticated;
select test_as('00000000-0000-0000-0000-00000000000a');

-- --- a different YEAR is a different class, and allowed -----------------------
select create_class('10000000-0000-0000-0000-00000000000a',
                    'Reception', '2027/28');
reset role;
select expect_count('U05 the same name in another year is allowed',
       (select count(*) from classes
         where school_id = '10000000-0000-0000-0000-00000000000a'
           and lower(name) = 'reception'), 2);

-- --- another school may use the same name -------------------------------------
set role authenticated;
select test_as('00000000-0000-0000-0000-00000000000b');   -- director of School B
select create_class('10000000-0000-0000-0000-00000000000b',
                    'Reception', '2026/27');
reset role;
select expect_count('U06 another school may have its own Reception',
       (select count(*) from classes
         where school_id = '10000000-0000-0000-0000-00000000000b'
           and lower(name) = 'reception'), 1);

-- --- the index holds even when something inserts directly ---------------------
select expect_denied('U07 a direct insert cannot duplicate either', $sql$
  insert into classes (school_id, name, academic_year)
  values ('10000000-0000-0000-0000-00000000000a', 'RECEPTION', '2026/27') $sql$);

-- --- seeding stays idempotent --------------------------------------------------
set role authenticated;
select test_as('00000000-0000-0000-0000-00000000000a');
select seed_classes('10000000-0000-0000-0000-00000000000a', 'en') as first \gset
select expect_count('U08 seeding again adds nothing',
       (select seed_classes('10000000-0000-0000-0000-00000000000a', 'en')), 0);

reset role;
select expect_count('U09 and creates no duplicate Class 1',
       (select count(*) from classes
         where school_id = '10000000-0000-0000-0000-00000000000a'
           and lower(name) = 'class 1'), 1);

reset role;

