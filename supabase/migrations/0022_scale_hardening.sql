-- ============================================================================
-- HOLDING UP UNDER LOAD
--
-- Each part below fixes something that was reproduced, not guessed at:
--
--   1. Two devices syncing one child at once left `progress` wrong.
--   2. A phone with a fast clock had its activity silently thrown away.
--   3. A lost reply to create_student created the same child twice on retry.
--   4. Deleting one child scanned the whole activity table.
--   5. Nothing limited how fast the public endpoints could be called.
--   6. Internal billing functions were callable with the public key.
--
-- Safe to apply before OR after the app that uses it: every signature the
-- current app calls still works.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- RATE LIMITS
--
-- In Postgres rather than Redis: there is no app server between the phone and
-- the database for a Redis to sit beside, so it would add a network hop and a
-- second thing to run. An UNLOGGED table skips the WAL; losing the counters in
-- a crash only resets the limits.
-- ----------------------------------------------------------------------------
create unlogged table rate_limits (
  bucket       text        not null,
  window_start timestamptz not null,
  hits         int         not null default 1,
  primary key (bucket, window_start)
);
create index rate_limits_window_idx on rate_limits (window_start);
alter table rate_limits enable row level security;      -- no policies: private

-- Callers without an account are told apart by a keyed hash of their address.
-- The raw address is never stored, and the hash is deleted within two days.
create table rate_limit_key (
  only_row boolean primary key default true check (only_row),
  key      text not null
);
alter table rate_limit_key enable row level security;   -- no policies: private
insert into rate_limit_key (key)
values (gen_random_uuid()::text || gen_random_uuid()::text);

create or replace function hit_rate_limit(p_bucket text, p_max int, p_window interval)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_hits int;
begin
  insert into rate_limits (bucket, window_start)
       values (p_bucket, date_bin(p_window, now(), 'epoch'::timestamptz))
  on conflict (bucket, window_start) do update set hits = rate_limits.hits + 1
    returning hits into v_hits;

  -- PostgREST turns a PTxyz code into HTTP status xyz.
  if v_hits > p_max then
    raise exception 'too many requests, try again later' using errcode = 'PT429';
  end if;
end;
$$;

create or replace function caller_bucket()
returns text
language plpgsql
stable
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_headers json;
  v_ip      text;
begin
  if (select auth.uid()) is not null then
    return 'u:' || (select auth.uid())::text;
  end if;
  v_headers := nullif(current_setting('request.headers', true), '')::json;
  -- cf-connecting-ip is set by the network edge; x-forwarded-for can be forged,
  -- which is why the mailboxes also have an overall ceiling.
  v_ip := coalesce(v_headers->>'cf-connecting-ip',
                   split_part(v_headers->>'x-forwarded-for', ',', 1), 'unknown');
  return 'ip:' || encode(hmac(v_ip, (select key from rate_limit_key), 'sha256'), 'hex');
end;
$$;

-- Generous per caller, because Cameroonian mobile networks put very many
-- phones behind one address.
create or replace function limit_mailbox()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if coalesce(current_setting('role', true), 'none') not in ('anon', 'authenticated') then
    return new;                                    -- maintainer scripts
  end if;
  perform hit_rate_limit(tg_table_name || ':' || caller_bucket(), 100, interval '1 hour');
  perform hit_rate_limit(tg_table_name || ':all', 5000, interval '1 hour');
  return new;
end;
$$;

create trigger feedback_rate_limit before insert on feedback
  for each row execute function limit_mailbox();
create trigger testers_rate_limit before insert on testers
  for each row execute function limit_mailbox();
create trigger school_requests_rate_limit before insert on school_access_requests
  for each row execute function limit_mailbox();

-- ----------------------------------------------------------------------------
-- 1. ONE RECOMPUTE PER CHILD AT A TIME
--
-- Two concurrent syncs each recomputed without seeing the other's uncommitted
-- events, and the last to finish wrote a total missing the other's work. The
-- lock makes the second wait; its recompute then sees everything. Taken in id
-- order so two multi-child batches cannot deadlock.
-- ----------------------------------------------------------------------------
create or replace function refresh_progress_for_batch()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  r record;
begin
  for r in select distinct student_id from new_rows order by student_id loop
    perform pg_advisory_xact_lock(hashtextextended('progress:' || r.student_id::text, 0));
    perform recompute_progress(r.student_id);
  end loop;
  return null;
end;
$$;

-- ----------------------------------------------------------------------------
-- 2. SYNC: a wrong clock no longer costs a child their work
--
-- Events dated in the future were dropped while the call still succeeded, so
-- the phone deleted its only copy. They are now moved back so the newest lands
-- on now(), keeping their order, and never earlier than the device grant: an
-- event still cannot be placed in a period before this device was linked.
-- ----------------------------------------------------------------------------
create or replace function sync_activity(p_token text, p_events jsonb)
returns int
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_grant device_grants%rowtype;
  v_ahead interval;
  v_count int := 0;
begin
  if p_token is null or length(p_token) < 32 then
    raise exception 'invalid device token' using errcode = '42501';
  end if;

  select * into v_grant
    from device_grants
   where token_hash = encode(digest(p_token, 'sha256'), 'hex')
     and revoked_at is null
     and (expires_at is null or expires_at > now());

  if not found then
    raise exception 'invalid device token' using errcode = '42501';
  end if;

  if jsonb_typeof(p_events) is distinct from 'array' then
    raise exception 'events must be an array' using errcode = '22023';
  end if;

  if jsonb_array_length(p_events) > 500 then
    raise exception 'too many events in one batch' using errcode = '22023';
  end if;

  perform hit_rate_limit('sync:' || v_grant.id::text, 60, interval '1 minute');

  select greatest(max((e->>'occurred_at')::timestamptz) - now(), interval '0')
    into v_ahead
    from jsonb_array_elements(p_events) e;

  insert into activity_events
      (id, student_id, kind, payload, occurred_at, device_grant_id)
  select x.id,
         -- NEVER from the client. A device token can only ever write for the
         -- one student it was minted for, whatever the payload claims.
         v_grant.student_id,
         x.kind,
         x.payload,
         case when x.at > now()
              then greatest(x.at - v_ahead, v_grant.issued_at)
              else x.at end,
         v_grant.id
    from (select (e->>'id')::uuid                        as id,
                 e->>'kind'                              as kind,
                 coalesce(e->'payload', '{}'::jsonb)     as payload,
                 (e->>'occurred_at')::timestamptz        as at
            from jsonb_array_elements(p_events) e) x
   -- An event cannot predate the grant, so a device cannot back-date activity
   -- into a period belonging to a school the child has already left.
   where x.at >= v_grant.issued_at - interval '5 minutes'
  on conflict (id) do nothing;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- The payload is written by anyone holding a device token, so it needs a size
-- limit. NOT VALID: applies to new rows without rescanning the table.
alter table activity_events
  add constraint activity_payload_small
  check (octet_length(payload::text) <= 2000) not valid;

-- ----------------------------------------------------------------------------
-- 3. IDEMPOTENT CHILD CREATION
--
-- The phone makes one request id when the parent consents and sends it on
-- every attempt. If the reply to the first attempt was lost, the retry gets
-- the SAME child back. The key is scoped to the caller, so it can never reach
-- another family's child, and it does not take a student id from the client.
-- ----------------------------------------------------------------------------
create table student_requests (
  profile_id uuid not null references profiles(id) on delete cascade,
  request_id uuid not null,
  student_id uuid references students(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (profile_id, request_id)
);
create index student_requests_student_idx on student_requests (student_id);
alter table student_requests enable row level security; -- no policies: RPC only

-- Dropped, not overloaded: with two versions a four-argument call from the
-- current app would match both. It resolves to this one with a null id.
drop function if exists create_student(text, text, text, boolean);

create or replace function create_student(p_name            text,
                                          p_avatar          text    default 'lion',
                                          p_consent_version text    default null,
                                          p_child_assent    boolean default false,
                                          p_request_id      uuid    default null)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := (select auth.uid());
  v_id  uuid;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;

  if coalesce(trim(p_consent_version), '') = ''
     or not coalesce(p_child_assent, false) then
    raise exception 'consent required' using errcode = '42501';
  end if;

  if p_request_id is not null then
    -- A concurrent duplicate waits here for the first to commit.
    insert into student_requests (profile_id, request_id)
         values (v_uid, p_request_id) on conflict do nothing;
    if not found then
      select student_id into v_id from student_requests
       where profile_id = v_uid and request_id = p_request_id;
      return v_id;
    end if;
  end if;

  perform hit_rate_limit('student:' || v_uid::text, 20, interval '1 day');

  insert into students (display_name, avatar)
       values (p_name, coalesce(p_avatar, 'lion'))
    returning id into v_id;

  insert into guardianships (student_id, profile_id, relationship)
       values (v_id, v_uid, 'parent');

  insert into progress (student_id) values (v_id);

  insert into consents (profile_id, student_id, purpose,
                        wording_version, child_assent_at)
       values (v_uid, v_id, 'progress_sync', trim(p_consent_version), now());

  update student_requests set student_id = v_id
   where profile_id = v_uid and request_id = p_request_id;

  return v_id;
end;
$$;

revoke execute on function create_student(text, text, text, boolean, uuid) from public;
grant  execute on function create_student(text, text, text, boolean, uuid) to authenticated;

-- ----------------------------------------------------------------------------
-- 4. INDEXES FOR THE FOREIGN KEYS THAT DELETES FOLLOW
--
-- Postgres does not index the referencing side of a foreign key. Deleting a
-- child deletes its device grants, and each one searched every activity row on
-- the platform for references. "Delete my child" must not get slower with
-- every other family that joins.
-- ----------------------------------------------------------------------------
create index if not exists activity_events_device_grant_idx on activity_events (device_grant_id);
create index if not exists consents_student_idx             on consents (student_id);
create index if not exists device_grants_issued_by_idx      on device_grants (issued_by);
create index if not exists directory_interest_student_idx   on directory_interest (student_id);
create index if not exists directory_interest_profile_idx   on directory_interest (profile_id);
create index if not exists enrolments_cancelled_by_idx      on enrolments (cancelled_by);
create index if not exists feedback_profile_idx             on feedback (profile_id);
create index if not exists testers_profile_idx              on testers (profile_id);
create index if not exists invites_school_idx               on invites (school_id);
create index if not exists invites_class_idx                on invites (class_id);
create index if not exists invites_created_by_idx           on invites (created_by);
create index if not exists subscriptions_student_idx        on subscriptions (student_id);
create index if not exists school_directory_verified_idx    on school_directory (verified_school_id);

-- ----------------------------------------------------------------------------
-- 6. INTERNAL FUNCTIONS ARE INTERNAL
--
-- Supabase grants EXECUTE on new functions to anon and authenticated by name.
-- Earlier migrations revoked from PUBLIC only, which leaves those grants in
-- place, so anyone holding the public anon key could call these directly:
-- record_billing_for_student raises a school's billable count, and
-- school_student_months reads any school's figures. Nothing in the app calls
-- them; the functions and triggers that do run as the owner.
-- ----------------------------------------------------------------------------
revoke execute on function hit_rate_limit(text, int, interval)       from public, anon, authenticated;
revoke execute on function caller_bucket()                           from public, anon, authenticated;
revoke execute on function limit_mailbox()                           from public, anon, authenticated;
revoke execute on function recompute_progress(uuid)                  from public, anon, authenticated;
revoke execute on function record_billing_for_student(uuid)          from public, anon, authenticated;
revoke execute on function school_student_months(uuid, date, date)   from public, anon, authenticated;
revoke execute on function student_paid_months(uuid)                 from public, anon, authenticated;
revoke execute on function has_live_consent(uuid, text)              from public, anon, authenticated;
