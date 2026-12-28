-- ============================================================================
-- PENDING INVITATION SUITE
--
-- Someone can see and accept an invitation addressed to them without the
-- emailed link. Nobody can see or accept one addressed to anybody else.
-- ============================================================================

\set ON_ERROR_STOP on

reset role;

-- An invitation to School A for a teacher who has not accepted anything yet.
insert into auth.users (id, email)
values ('00000000-0000-0000-0000-0000000000d8', 'pending.teacher@test');

insert into invites (id, token_hash, email, school_id, role, expires_at)
values ('90000000-0000-0000-0000-000000000001', 'hash-pending-1',
        'pending.teacher@test', '10000000-0000-0000-0000-00000000000a',
        'teacher', now() + interval '14 days');

-- One that has expired, and one already used.
insert into invites (id, token_hash, email, school_id, role, expires_at)
values ('90000000-0000-0000-0000-000000000002', 'hash-pending-2',
        'pending.teacher@test', '10000000-0000-0000-0000-00000000000a',
        'teacher', now() - interval '1 day');
insert into invites (id, token_hash, email, school_id, role, expires_at, redeemed_at)
values ('90000000-0000-0000-0000-000000000003', 'hash-pending-3',
        'pending.teacher@test', '10000000-0000-0000-0000-00000000000a',
        'teacher', now() + interval '14 days', now());

set role authenticated;

-- --- the invited person can see theirs, and only the live one ----------------
select test_as('00000000-0000-0000-0000-0000000000d8');
select expect_count('P20 the invited person sees their invitation',
       (select count(*) from my_pending_invites()), 1);
select expect_count('P21 and it names the school',
       (select count(*) from my_pending_invites()
         where school_name = 'School A'), 1);
select expect_count('P22 an expired one is not offered',
       (select count(*) from my_pending_invites()
         where invite_id = '90000000-0000-0000-0000-000000000002'), 0);
select expect_count('P23 an already-used one is not offered',
       (select count(*) from my_pending_invites()
         where invite_id = '90000000-0000-0000-0000-000000000003'), 0);

-- --- nobody else can see it ---------------------------------------------------
select test_as('00000000-0000-0000-0000-0000000000ff');
select expect_count('P24 a stranger sees no pending invitations',
       (select count(*) from my_pending_invites()), 0);
select test_as('00000000-0000-0000-0000-000000000001');
select expect_count('P25 a parent sees none either',
       (select count(*) from my_pending_invites()), 0);

-- --- and cannot accept it even knowing the id ---------------------------------
select expect_denied('P26 a stranger cannot accept somebody else''s invitation', $sql$
  select accept_pending_invite('90000000-0000-0000-0000-000000000001') $sql$);
reset role;
select expect_count('P27 so no membership was created',
       (select count(*) from school_members
         where profile_id = '00000000-0000-0000-0000-000000000001'), 0);

-- --- the right person accepts, and becomes a member ---------------------------
set role authenticated;
select test_as('00000000-0000-0000-0000-0000000000d8');
select expect_count('P28 before accepting they belong to no school',
       (select count(*) from my_schools()), 0);

select accept_pending_invite('90000000-0000-0000-0000-000000000001');

select expect_count('P29 accepting makes them a member',
       (select count(*) from my_schools() where name = 'School A'), 1);
select expect_count('P30 and the invitation is no longer pending',
       (select count(*) from my_pending_invites()), 0);

-- --- accepting twice does nothing further -------------------------------------
select expect_denied('P31 an accepted invitation cannot be reused', $sql$
  select accept_pending_invite('90000000-0000-0000-0000-000000000001') $sql$);
reset role;
select expect_count('P32 and they are a member exactly once',
       (select count(*) from school_members
         where profile_id = '00000000-0000-0000-0000-0000000000d8'), 1);

-- --- a teacher invitation grants a teacher's view, not a director's -----------
set role authenticated;
select test_as('00000000-0000-0000-0000-0000000000d8');
select expect_count('P33 a teacher invitation does not confer a directorship',
       (select count(*) from my_schools() where role = 'director'), 0);
select expect_count('P34 and with no class assigned they see no classes',
       (select count(*) from my_classes()), 0);

reset role;

