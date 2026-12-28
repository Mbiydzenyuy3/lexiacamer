-- ============================================================================
-- PENDING INVITATIONS
--
-- An invitation could only be accepted by opening its emailed link. A director
-- who signed in from the app instead landed in the parent experience with no
-- sign that anything was waiting for them, and no way to reach it.
--
-- This lets someone SEE an invitation addressed to them once they are signed
-- in as that address. It reveals nothing a stranger could use: the caller is
-- already authenticated as the invited email, so they are the person the
-- invitation was written to.
--
-- Redeeming still requires the token. This only says "something is waiting",
-- so the app can offer it rather than leaving them stuck.
-- ============================================================================

create or replace function my_pending_invites()
returns table (invite_id   uuid,
               school_id   uuid,
               school_name text,
               town        text,
               role        text,
               expires_at  timestamptz)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select i.id, s.id, s.name, s.town, i.role, i.expires_at
    from invites i
    join schools s  on s.id = i.school_id
    join profiles p on lower(trim(p.email)) = lower(trim(i.email))
   where p.id = (select auth.uid())
     and i.redeemed_at is null
     and i.expires_at > now()
     and s.status = 'active'
   order by i.created_at desc;
$$;

/**
 * Accept an invitation the caller can already see.
 *
 * Same membership effect as redeem_invite(), but keyed on the invite id rather
 * than the secret token, because my_pending_invites() has already proved the
 * caller owns the invited address. Re-checks that ownership here rather than
 * trusting the id, so passing someone else's invite id does nothing.
 */
create or replace function accept_pending_invite(p_invite_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := (select auth.uid());
  v_inv invites%rowtype;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;

  select i.* into v_inv
    from invites i
    join profiles p on lower(trim(p.email)) = lower(trim(i.email))
   where i.id = p_invite_id
     and p.id = v_uid
     and i.redeemed_at is null
     and i.expires_at > now();

  if not found then
    raise exception 'invalid or expired invite' using errcode = '42501';
  end if;

  if not exists (select 1 from schools s
                  where s.id = v_inv.school_id and s.status = 'active') then
    raise exception 'invalid or expired invite' using errcode = '42501';
  end if;

  insert into school_members (school_id, profile_id, role)
       values (v_inv.school_id, v_uid, v_inv.role)
  on conflict (school_id, profile_id)
    do update set role = excluded.role, ended_on = null;

  if v_inv.class_id is not null then
    insert into class_teachers (class_id, profile_id)
         values (v_inv.class_id, v_uid)
    on conflict (class_id, profile_id) do update set ended_on = null;
  end if;

  update invites set redeemed_at = now() where id = v_inv.id;

  return v_inv.school_id;
end;
$$;

revoke execute on function my_pending_invites()        from public;
revoke execute on function accept_pending_invite(uuid) from public;
grant  execute on function my_pending_invites()        to authenticated;
grant  execute on function accept_pending_invite(uuid) to authenticated;

