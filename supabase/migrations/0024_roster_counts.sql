-- ============================================================================
-- ROSTERS: count each event once
--
-- A child can be visible to an adult in more than one way: two enrolments
-- (left and came back), or a director who is also the parent. Joining events
-- to every one of those counted the same word several times over. An event is
-- now counted once if ANY window covers it.
--
-- The most-missed sound was also worked out by re-reading the whole class's
-- events for each pupil. It is now one pass. JIT is off for both: compiling
-- costs more than it saves on a query that runs for milliseconds. Together
-- about 10% faster; the point of this change is the right numbers.
--
-- What anybody may see is unchanged: the same windows, the same checks.
-- ============================================================================
create or replace function class_roster(p_class_id uuid)
returns table (student_id     uuid,
               display_name   text,
               age_years      int,
               words          bigint,
               misses         bigint,
               top_missed     text,
               last_active    timestamptz)
language sql
stable
security definer
set search_path = public, pg_temp
set jit = off
as $$
  with allowed as (
    -- The caller must have a relationship to THIS CLASS, not merely to some
    -- child who happens to be in it (see 0009).
    select 1 from my_classes() mc where mc.class_id = p_class_id
  ),
  windows as materialized (
    select w.student_id, w.from_ts, w.to_ts
      from auth_student_windows() w
     where exists (select 1 from allowed)
       and w.student_id in (select e.student_id from enrolments e
                             where e.class_id = p_class_id
                               and e.status in ('active', 'ended'))
  ),
  pupils as (select distinct w.student_id from windows w),
  events as materialized (
    select a.student_id, a.kind, a.payload, a.occurred_at
      from pupils p
      join activity_events a on a.student_id = p.student_id
     where exists (select 1 from windows w
                    where w.student_id = a.student_id
                      and a.occurred_at >= w.from_ts
                      and a.occurred_at <  w.to_ts)
  ),
  totals as (
    select ev.student_id,
           count(*) filter (where ev.kind = 'word_completed') as words,
           count(*) filter (where ev.kind = 'word_missed')    as misses,
           max(ev.occurred_at)                                as last_active
      from events ev group by ev.student_id
  ),
  hardest as (
    select distinct on (x.student_id) x.student_id, x.letter
      from (select ev.student_id, l.value as letter, count(*) as n
              from events ev
              cross join lateral jsonb_array_elements_text(ev.payload->'letters') l
             where jsonb_typeof(ev.payload->'letters') = 'array'
             group by ev.student_id, l.value) x
     order by x.student_id, x.n desc, x.letter
  )
  select s.id, s.display_name,
         case when s.date_of_birth is null then null
              else extract(year from age(current_date, s.date_of_birth))::int end,
         coalesce(t.words, 0), coalesce(t.misses, 0), h.letter, t.last_active
    from pupils p
    join students s on s.id = p.student_id
    left join totals  t on t.student_id = p.student_id
    left join hardest h on h.student_id = p.student_id
   order by s.display_name;
$$;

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
set jit = off
as $$
  with allowed as (
    select 1 from school_members m
     where m.school_id  = p_school_id
       and m.profile_id = (select auth.uid())
       and m.role       = 'director'
       and m.ended_on is null
  ),
  places as materialized (
    select distinct e.student_id, e.class_id
      from enrolments e
     where e.school_id = p_school_id
       and e.status in ('active', 'ended')
       and exists (select 1 from allowed)
  ),
  windows as materialized (
    select w.student_id, w.from_ts, w.to_ts
      from auth_student_windows() w
     where w.student_id in (select p.student_id from places p)
  ),
  totals as (
    select a.student_id,
           count(*) filter (where a.kind = 'word_completed') as words,
           max(a.occurred_at)                                as last_active
      from (select distinct w.student_id from windows w) v
      join activity_events a on a.student_id = v.student_id
     where exists (select 1 from windows w
                    where w.student_id = a.student_id
                      and a.occurred_at >= w.from_ts
                      and a.occurred_at <  w.to_ts)
     group by a.student_id
  )
  select s.id, s.display_name, c.name,
         case when s.date_of_birth is null then null
              else extract(year from age(current_date, s.date_of_birth))::int end,
         coalesce(t.words, 0), t.last_active
    from places p
    join students s on s.id = p.student_id
    left join classes c on c.id = p.class_id
    left join totals  t on t.student_id = p.student_id
   where exists (select 1 from windows w where w.student_id = p.student_id)
   order by c.name nulls last, s.display_name;
$$;
