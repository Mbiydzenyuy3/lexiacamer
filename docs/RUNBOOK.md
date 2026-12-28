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
- **Data lost:** Supabase -> Database -> Backups. Check today that backups are on for your plan.
- **Nightly clean-up:** `select status, return_message, start_time from cron.job_run_details order by start_time desc limit 5;`

## A key or personal data may have leaked
Act the same day. Cameroon Law 2024/017 requires notice "without delay".
1. **Service-role key:** Supabase -> Settings -> API keys -> replace it, then update `.env.admin`. **Meta token:** remove the app's access on the Page and make a new one.
2. Write down when you noticed, what leaked, and whose data it was.
3. Look at Supabase -> Logs for reads that were not yours.
4. Tell the Data Protection Authority and the people affected. Get legal advice on the wording.
5. Add what happened and what changed to `.ai/DECISIONS.md`.

## Too much spam in feedback or signups
Limits are 100 an hour per caller and 5,000 an hour in total (`limit_mailbox` in migration 0022). Lower them in a new migration.
