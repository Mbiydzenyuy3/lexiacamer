-- ============================================================================
-- BACKGROUND JOBS
--
-- Housekeeping that no user should ever wait for. Runs nightly inside the
-- database through pg_cron, so there is no worker or queue to host.
--
-- refresh_insights() is deliberately NOT scheduled: it analyses children's
-- records, and automating that is the owner's decision to take, not a default.
-- ============================================================================

create or replace function purge_expired()
returns void
language plpgsql
set search_path = public, pg_temp
as $$
begin
  delete from rate_limits   where window_start < now() - interval '1 day';
  -- A month's grace, so a parent can still see a recently expired device.
  delete from device_grants where coalesce(revoked_at, expires_at) < now() - interval '30 days';
  delete from invites       where redeemed_at is null
                              and expires_at < now() - interval '30 days';
end;
$$;
revoke execute on function purge_expired() from public, anon, authenticated;

-- pg_cron is not installed in local or CI databases, and some projects do not
-- allow it. Neither should stop the migration: say so instead.
do $$
begin
  if not exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    raise notice 'pg_cron is not available: run select purge_expired() by hand now and then';
    return;
  end if;
  create extension if not exists pg_cron;
  perform cron.schedule('lexia-purge-expired', '17 2 * * *', 'select public.purge_expired()');
exception when others then
  raise notice 'could not schedule purge_expired (%): enable pg_cron in the dashboard, then run: select cron.schedule(''lexia-purge-expired'', ''17 2 * * *'', ''select public.purge_expired()'')', sqlerrm;
end;
$$;
