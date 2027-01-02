# When something goes wrong

## The live site is broken after a release
1. Vercel -> Deployments -> the last good **Production** one -> **Promote** (or Instant Rollback). Phones pick it up on their next visit.
2. Fix it on a branch, through a pull request to `development`, then `main`.

Pushing to `main` publishes to everyone. "Live site check" runs after each release and emails the person who pushed if it fails.

## The database
- **Parents cannot sign in, and the live check says "not reachable":** the free Supabase project was probably paused for inactivity. Open the project in the Supabase dashboard and restore it. Do it soon: a project left paused too long can no longer be restored from there. A paid plan is not paused.
- **Slow:** Supabase -> Reports -> Query performance. Children are not affected: phones keep playing and send later.
- **A migration failed:** `./supabase/apply.sh "$DB_URL" --status`. A file that failed is not recorded. Fix it, run again.
- **Undo a migration:** write a new one that reverses it. Never edit one that has been applied.
- **Data lost:** see "Backups" below.
- **Nightly clean-up:** `select status, return_message, start_time from cron.job_run_details order by start_time desc limit 5;`

## Backups
The free Supabase plan keeps none, so we make our own.

**Every week:** `npm run backup`. It asks for the database password and the backup passphrase, and saves one encrypted file in `~/lexia-backups`. Copy it to a USB stick as well. Never email it or put it in this folder: it holds children's data. It keeps the newest five, because older ones still hold children whose parents have since deleted them.

**Data lost:**
1. Do not touch the damaged project. Make a new Supabase project, in the same region (Ireland).
2. `./supabase/apply.sh "<new database url>"` makes the tables.
3. `./scripts/restore.sh "<new database url>" ~/lexia-backups/<newest file>` fills them. It refuses a database with people in it, and undoes itself if anything is missing.
4. Children deleted since that backup are back. Delete again any you know of.
5. Follow `supabase/SETUP.md` for email sign-in, then change the project address and key in Vercel, and the address in `vercel.json` and `scripts/backup.sh`. Release.

Play since the last backup is lost online, but stars stay on each child's phone.

## A key or personal data may have leaked
Act the same day. Cameroon Law 2024/017 requires notice "without delay".
1. **Service-role key:** Supabase -> Settings -> API keys -> replace it, then update `.env.admin`. **Meta token:** remove the app's access on the Page and make a new one.
2. Write down when you noticed, what leaked, and whose data it was.
3. Look at Supabase -> Logs for reads that were not yours.
4. Tell the Data Protection Authority and the people affected. Get legal advice on the wording.
5. Add what happened and what changed to `.ai/DECISIONS.md`.

## Too much spam in feedback or signups
Limits are 100 an hour per caller and 5,000 an hour in total (`limit_mailbox` in migration 0022). Lower them in a new migration.
