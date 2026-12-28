-- ============================================================================
-- NO DUPLICATE CLASSES
--
-- create_class() would happily add "Class 1" to a school that already had one.
-- Two identical classes are worse than a cosmetic mess: a parent picking their
-- child's class sees the same name twice with no way to choose, and half the
-- pupils land in a class their teacher is not assigned to.
--
-- Uniqueness is on (school, name, academic year), not on (school, name). Two
-- classes called "Class 1" in different years are legitimate and common; two
-- in the SAME year are the mistake.
--
-- Enforced by an index rather than only in the function, so a future code path
-- that inserts directly cannot reintroduce it.
-- ============================================================================

-- Fold away any duplicates that already exist, keeping the oldest. Moves
-- enrolments and teacher assignments onto the survivor rather than orphaning
-- them.
do $$
declare
  r record;
begin
  for r in
    select school_id, lower(name) as lname,
           coalesce(academic_year, '') as yr,
           min(created_at) as first_created
      from classes
     group by school_id, lower(name), coalesce(academic_year, '')
    having count(*) > 1
  loop
    declare
      v_keep uuid;
      v_dupes uuid[];
    begin
      select id into v_keep from classes
       where school_id = r.school_id
         and lower(name) = r.lname
         and coalesce(academic_year, '') = r.yr
       order by created_at
       limit 1;

      select array_agg(id) into v_dupes from classes
       where school_id = r.school_id
         and lower(name) = r.lname
         and coalesce(academic_year, '') = r.yr
         and id <> v_keep;

      update enrolments set class_id = v_keep where class_id = any(v_dupes);
      update class_teachers set class_id = v_keep
       where class_id = any(v_dupes)
         and not exists (select 1 from class_teachers ct2
                          where ct2.class_id = v_keep
                            and ct2.profile_id = class_teachers.profile_id);
      delete from class_teachers where class_id = any(v_dupes);
      delete from classes where id = any(v_dupes);
    end;
  end loop;
end;
$$;

create unique index classes_unique_name_per_year
  on classes (school_id, lower(name), coalesce(academic_year, ''));

-- ----------------------------------------------------------------------------
-- Say so plainly rather than letting the constraint surface as a raw error.
-- ----------------------------------------------------------------------------
create or replace function create_class(p_school_id     uuid,
                                        p_name          text,
                                        p_academic_year text default null)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid  uuid := (select auth.uid());
  v_id   uuid;
  v_name text := trim(p_name);
  v_year text := nullif(trim(p_academic_year), '');
begin
  if coalesce(v_name, '') = '' then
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

  -- Checked here for a readable message, and by the index above so it holds
  -- even if something else inserts.
  if exists (select 1 from classes c
              where c.school_id = p_school_id
                and lower(c.name) = lower(v_name)
                and coalesce(c.academic_year, '') = coalesce(v_year, '')) then
    raise exception
      'This class already exists. "%"% is already on your list, so give the new class a different name.',
      v_name,
      case when v_year is null then '' else ' for ' || v_year end
      using errcode = 'P0001';
  end if;

  insert into classes (school_id, name, academic_year)
       values (p_school_id, v_name, v_year)
    returning id into v_id;

  return v_id;
end;
$$;

revoke execute on function create_class(uuid, text, text) from public;
grant  execute on function create_class(uuid, text, text) to authenticated;

