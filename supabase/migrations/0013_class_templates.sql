-- ============================================================================
-- CLASS TEMPLATES
--
-- A new school had no classes, so list_classes() returned nothing and no
-- parent could register a child there at all. The school was unusable until
-- the director sat down and typed out their class structure.
--
-- That is backwards. Cameroonian schools use a small number of standard
-- structures, so a school can arrive with its classes already in place and the
-- director can do nothing at all. The less a school has to do before it sees
-- value, the easier it is to say yes.
--
-- These are a starting point, not a constraint: a director can add their own,
-- and a school with an unusual structure just gets classes it ignores.
-- ============================================================================

create or replace function standard_classes(p_system text)
returns table (name text, sort_key int)
language sql
immutable
as $$
  select t.name, t.sort_key from (values
    -- Anglophone: nursery through primary.
    ('en', 'Nursery 1', 1), ('en', 'Nursery 2', 2),
    ('en', 'Class 1', 3), ('en', 'Class 2', 4), ('en', 'Class 3', 5),
    ('en', 'Class 4', 6), ('en', 'Class 5', 7), ('en', 'Class 6', 8),
    -- Francophone: maternelle through primaire.
    ('fr', 'Petite Section', 1), ('fr', 'Moyenne Section', 2),
    ('fr', 'Grande Section', 3),
    ('fr', 'SIL', 4), ('fr', 'CP', 5), ('fr', 'CE1', 6),
    ('fr', 'CE2', 7), ('fr', 'CM1', 8), ('fr', 'CM2', 9)
  ) as t(system, name, sort_key)
  where t.system = p_system
     or (p_system = 'both' and t.system in ('en', 'fr'));
$$;

/**
 * Give a school its standard classes.
 *
 * Callable by a director of that school, and by the service role during
 * onboarding. Skips any class whose name already exists, so it is safe to run
 * again and cannot produce duplicates.
 */
create or replace function seed_classes(p_school_id     uuid,
                                        p_system        text,
                                        p_academic_year text default null)
returns int
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid   uuid := (select auth.uid());
  v_added int  := 0;
  r       record;
begin
  if p_system not in ('en', 'fr', 'both') then
    raise exception 'system must be en, fr or both' using errcode = '22023';
  end if;

  -- A signed-in caller must be a director here. The service role has no
  -- auth.uid() and is trusted, since it is the onboarding script.
  if v_uid is not null
     and not exists (select 1 from school_members m
                      where m.school_id  = p_school_id
                        and m.profile_id = v_uid
                        and m.role       = 'director'
                        and m.ended_on is null) then
    raise exception 'not a director of this school' using errcode = '42501';
  end if;

  for r in select * from standard_classes(p_system) order by sort_key loop
    if not exists (select 1 from classes c
                    where c.school_id = p_school_id
                      and lower(c.name) = lower(r.name)) then
      insert into classes (school_id, name, academic_year)
           values (p_school_id, r.name, nullif(trim(p_academic_year), ''));
      v_added := v_added + 1;
    end if;
  end loop;

  return v_added;
end;
$$;

revoke execute on function seed_classes(uuid, text, text) from public;
grant  execute on function seed_classes(uuid, text, text) to authenticated;

