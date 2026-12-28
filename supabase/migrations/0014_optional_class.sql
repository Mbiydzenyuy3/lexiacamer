-- ============================================================================
-- CLASS BECOMES OPTIONAL
--
-- Commission is counted per SCHOOL: how many children registered from there
-- and paid. The class has nothing to do with it. Yet claim_school_place
-- demanded one, which put two pieces of work in front of the only thing that
-- earns a school money:
--
--   * the parent had to know and pick the right class
--   * the director had to have created classes at all
--
-- Now a parent picks the school and is done. The school starts earning
-- immediately. A class can be added later, and only affects who on the school
-- side can see that child:
--
--   no class   counts for commission; the DIRECTOR sees the child
--   a class    the same, plus that class's TEACHERS see them
--
-- So the class is what turns a commission line into a teaching tool, which is
-- the right thing for it to be: useful, not required.
-- ============================================================================

alter table enrolments alter column class_id drop not null;

-- The composite FK to classes(id, school_id) uses MATCH SIMPLE, so a NULL
-- class_id disables it entirely and school_id would no longer be checked
-- against anything. This keeps school_id honest on its own.
alter table enrolments
  add constraint enrolments_school_fk
  foreign key (school_id) references schools(id) on delete cascade;

-- One active enrolment per student still holds, class or no class.
drop index if exists enrolments_one_active_per_student;
create unique index enrolments_one_active_per_student
  on enrolments (student_id) where status = 'active';

-- The old two-argument version has to go, or a two-argument call matches both
-- it and the new one with its defaults, and Postgres refuses as ambiguous.
drop function if exists claim_school_place(uuid, uuid);

/**
 * A parent registers their child at a school. The class is optional.
 *
 * Replaces the class-first flow: p_class_id may be null, and may be filled in
 * later without touching the enrolment's identity or its commission.
 */
create or replace function claim_school_place(p_student_id uuid,
                                              p_class_id   uuid default null,
                                              p_school_id  uuid default null)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid       uuid := (select auth.uid());
  v_school_id uuid;
  v_id        uuid;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;

  if not exists (select 1 from guardianships g
                  where g.student_id = p_student_id
                    and g.profile_id = v_uid
                    and g.ended_at is null) then
    raise exception 'not a guardian of this student' using errcode = '42501';
  end if;

  -- Either name a class (and the school comes from it) or name the school.
  if p_class_id is not null then
    select c.school_id into v_school_id
      from classes c join schools s on s.id = c.school_id
     where c.id = p_class_id and s.status = 'active';
  else
    select s.id into v_school_id
      from schools s where s.id = p_school_id and s.status = 'active';
  end if;

  if v_school_id is null then
    raise exception 'unknown or inactive school' using errcode = '42501';
  end if;

  if exists (select 1 from enrolments e
              where e.student_id = p_student_id and e.status = 'active') then
    raise exception 'student already has an active enrolment'
      using errcode = 'P0001';
  end if;

  insert into enrolments (student_id, class_id, school_id)
       values (p_student_id, p_class_id, v_school_id)
    returning id into v_id;

  return v_id;
end;
$$;

/**
 * Put an already-registered child into a class, or move them between classes.
 *
 * A parent can do it for their own child; a director can do it for a child
 * already registered at their school. Neither changes which school the child
 * is registered at, so commission is untouched.
 */
create or replace function set_student_class(p_student_id uuid,
                                             p_class_id   uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid       uuid := (select auth.uid());
  v_school_id uuid;
  v_enrolled  uuid;
begin
  select c.school_id into v_school_id from classes c where c.id = p_class_id;
  if v_school_id is null then
    raise exception 'no such class' using errcode = '42501';
  end if;

  select e.school_id into v_enrolled
    from enrolments e
   where e.student_id = p_student_id and e.status = 'active';

  -- The class must belong to the school the child is actually registered at.
  if v_enrolled is null or v_enrolled <> v_school_id then
    raise exception 'that child is not registered at this school'
      using errcode = '42501';
  end if;

  if not (exists (select 1 from guardianships g
                   where g.student_id = p_student_id
                     and g.profile_id = v_uid
                     and g.ended_at is null)
          or exists (select 1 from school_members m
                      where m.school_id  = v_school_id
                        and m.profile_id = v_uid
                        and m.role       = 'director'
                        and m.ended_on is null)) then
    raise exception 'not permitted to set this child''s class'
      using errcode = '42501';
  end if;

  update enrolments
     set class_id = p_class_id
   where student_id = p_student_id and status = 'active';
end;
$$;

/**
 * Every child registered at this school, class or not.
 *
 * The director's view, and the one that matches the commission line: children
 * arrive from many different classes, and some from none at all.
 */
create or replace function school_roster(p_school_id uuid)
returns table (student_id   uuid,
               display_name text,
               class_name   text,
               age_years    int,
               words        bigint,
               last_active  timestamptz)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  with allowed as (
    select 1 from school_members m
     where m.school_id  = p_school_id
       and m.profile_id = (select auth.uid())
       and m.role       = 'director'
       and m.ended_on is null
  ),
  visible as (
    select e.student_id, e.class_id, w.from_ts, w.to_ts
      from enrolments e
      join auth_student_windows() w on w.student_id = e.student_id
     where e.school_id = p_school_id
       and e.status in ('active', 'ended')
       and exists (select 1 from allowed)
  )
  select s.id, s.display_name, c.name,
         case when s.date_of_birth is null then null
              else extract(year from age(current_date, s.date_of_birth))::int end,
         count(*) filter (where a.kind = 'word_completed'),
         max(a.occurred_at)
    from visible v
    join students s on s.id = v.student_id
    left join classes c on c.id = v.class_id
    left join activity_events a on a.student_id = v.student_id
                               and a.occurred_at >= v.from_ts
                               and a.occurred_at <  v.to_ts
   group by s.id, s.display_name, c.name, s.date_of_birth
   order by c.name nulls last, s.display_name;
$$;

revoke execute on function set_student_class(uuid, uuid) from public;
revoke execute on function school_roster(uuid)           from public;
grant  execute on function set_student_class(uuid, uuid) to authenticated;
grant  execute on function school_roster(uuid)           to authenticated;

