-- ============================================================================
-- SCHOOL ADMINISTRATION
--
-- The school dashboard could read a roster but nothing could ever create one:
-- classes and class_teachers have no insert policy, and there was no RPC. A
-- director redeeming an invite landed on "you are not assigned to any class"
-- with no way out.
--
-- Every function here is DIRECTOR-ONLY and scoped to their own school. A
-- teacher must not be able to create classes or assign themselves: that would
-- let them widen their own access to pupils without the director knowing,
-- which is the same insider path the invite rules already close.
-- ============================================================================

create or replace function create_class(p_school_id     uuid,
                                        p_name          text,
                                        p_academic_year text default null)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := (select auth.uid());
  v_id  uuid;
begin
  if coalesce(trim(p_name), '') = '' then
    raise exception 'a class needs a name' using errcode = '22023';
  end if;

  if not exists (select 1 from school_members m
                   join schools s on s.id = m.school_id
                  where m.school_id  = p_school_id
                    and m.profile_id = v_uid
                    and m.role       = 'director'
                    and m.ended_on is null
                    and s.status     = 'active') then
    raise exception 'not a director of this school' using errcode = '42501';
  end if;

  insert into classes (school_id, name, academic_year)
       values (p_school_id, trim(p_name), nullif(trim(p_academic_year), ''))
    returning id into v_id;

  return v_id;
end;
$$;

-- Who is in this school, so a director has someone to assign. Director-only:
-- a teacher has no reason to enumerate their colleagues through the app.
create or replace function school_members_list(p_school_id uuid)
returns table (profile_id uuid, email text, full_name text,
               role text, classes_taught bigint)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select p.id, p.email, p.full_name, m.role,
         (select count(*) from class_teachers ct
           join classes c on c.id = ct.class_id
          where ct.profile_id = p.id
            and ct.ended_on is null
            and c.school_id = p_school_id)
    from school_members m
    join profiles p on p.id = m.profile_id
   where m.school_id = p_school_id
     and m.ended_on is null
     and exists (select 1 from school_members me
                  where me.school_id  = p_school_id
                    and me.profile_id = (select auth.uid())
                    and me.role       = 'director'
                    and me.ended_on is null)
   order by m.role, p.email;
$$;

create or replace function assign_teacher(p_class_id   uuid,
                                          p_profile_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid       uuid := (select auth.uid());
  v_school_id uuid;
begin
  select c.school_id into v_school_id from classes c where c.id = p_class_id;
  if v_school_id is null then
    raise exception 'no such class' using errcode = '42501';
  end if;

  if not exists (select 1 from school_members m
                  where m.school_id  = v_school_id
                    and m.profile_id = v_uid
                    and m.role       = 'director'
                    and m.ended_on is null) then
    raise exception 'not a director of this school' using errcode = '42501';
  end if;

  -- The teacher must already belong to THIS school. Otherwise a director
  -- could hand a stranger a window onto their pupils by id alone.
  if not exists (select 1 from school_members m
                  where m.school_id  = v_school_id
                    and m.profile_id = p_profile_id
                    and m.ended_on is null) then
    raise exception 'that person is not a member of this school'
      using errcode = '42501';
  end if;

  insert into class_teachers (class_id, profile_id)
       values (p_class_id, p_profile_id)
  on conflict (class_id, profile_id) do update set ended_on = null;
end;
$$;

create or replace function unassign_teacher(p_class_id   uuid,
                                            p_profile_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_school_id uuid;
begin
  select c.school_id into v_school_id from classes c where c.id = p_class_id;

  if not exists (select 1 from school_members m
                  where m.school_id  = v_school_id
                    and m.profile_id = (select auth.uid())
                    and m.role       = 'director'
                    and m.ended_on is null) then
    raise exception 'not a director of this school' using errcode = '42501';
  end if;

  -- Ends the assignment rather than deleting it, so the window closes from
  -- today and the period they did teach stays reconstructible.
  update class_teachers
     set ended_on = current_date
   where class_id = p_class_id
     and profile_id = p_profile_id
     and ended_on is null;
end;
$$;

-- Who teaches a class, for the director's own screen.
create or replace function class_teachers_list(p_class_id uuid)
returns table (profile_id uuid, email text, full_name text)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select p.id, p.email, p.full_name
    from class_teachers ct
    join profiles p on p.id = ct.profile_id
    join classes c  on c.id = ct.class_id
   where ct.class_id = p_class_id
     and ct.ended_on is null
     and exists (select 1 from school_members m
                  where m.school_id  = c.school_id
                    and m.profile_id = (select auth.uid())
                    and m.role       = 'director'
                    and m.ended_on is null)
   order by p.email;
$$;

revoke execute on function create_class(uuid, text, text)      from public;
revoke execute on function school_members_list(uuid)           from public;
revoke execute on function assign_teacher(uuid, uuid)          from public;
revoke execute on function unassign_teacher(uuid, uuid)        from public;
revoke execute on function class_teachers_list(uuid)           from public;
grant  execute on function create_class(uuid, text, text)      to authenticated;
grant  execute on function school_members_list(uuid)           to authenticated;
grant  execute on function assign_teacher(uuid, uuid)          to authenticated;
grant  execute on function unassign_teacher(uuid, uuid)        to authenticated;
grant  execute on function class_teachers_list(uuid)           to authenticated;

