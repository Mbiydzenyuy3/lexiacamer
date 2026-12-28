-- ============================================================================
-- MAKING THE QUERIES CHEAP
--
-- Caching decides how OFTEN the database is asked. This decides what each ask
-- costs, which matters just as much on a small instance shared by every school
-- on the platform.
--
-- The school picker runs `name ilike '%term%'`. A btree index cannot serve a
-- leading wildcard, so every keystroke that misses the cache scans the whole
-- directory. pg_trgm indexes substrings, which is what that query actually
-- needs.
-- ============================================================================

create extension if not exists pg_trgm;

-- The picker: ~3,500 directory rows today, and it grows with every import.
create index if not exists school_directory_name_trgm
  on school_directory using gin (name gin_trgm_ops);

create index if not exists schools_name_trgm
  on schools using gin (name gin_trgm_ops);

-- ----------------------------------------------------------------------------
-- The roster is the hottest authenticated query: every class view recomputes
-- from activity_events inside the caller's window, and that cost is per pupil
-- rather than a single cached row. These are the lookups it repeats.
-- ----------------------------------------------------------------------------

-- class_roster joins enrolments by class, filtering on status.
create index if not exists enrolments_class_status_idx
  on enrolments (class_id, status);

-- auth_student_windows resolves a caller's students through these three.
create index if not exists guardianships_profile_live_idx
  on guardianships (profile_id) where ended_at is null;

create index if not exists class_teachers_profile_live_idx
  on class_teachers (profile_id) where ended_on is null;

create index if not exists school_members_school_role_idx
  on school_members (school_id, role) where ended_on is null;

-- Events are read by (student, time window) everywhere: the roster, the
-- insights aggregation, and a parent's own dashboard.
create index if not exists activity_events_student_kind_time_idx
  on activity_events (student_id, kind, occurred_at);

-- The outbox upsert path: sync_activity looks a device token up by hash on
-- every flush from every device.
create index if not exists device_grants_live_idx
  on device_grants (token_hash) where revoked_at is null;

-- Billing reads whole periods at a time.
create index if not exists payments_succeeded_period_idx
  on payments (subscription_id, period_start, period_end)
  where status = 'succeeded';

analyze school_directory;
analyze activity_events;
analyze enrolments;

