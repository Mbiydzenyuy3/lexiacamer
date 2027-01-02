# Architecture review, December 2026

What was checked, what was broken, what changed, and what is still open against
[the platform plan](superpowers/plans/2026-07-29-lexiacamer-standalone-platform.md).

## Shape of the system

```text
Phone (PWA)  ->  Vercel CDN: the app itself, static files
  plays from localStorage, works with no network
  queue of events  ->  Supabase: PostgREST -> pooler -> Postgres (rules live here)
```

There is no application server. That decides several questions below.

## Faults found and fixed

| Fault | Effect | Fix | Proof |
|---|---|---|---|
| A sync's answer replaced the whole app state | Stars earned while a request was in flight were erased | Apply only the outcome, to the current state | `src/App.sync.test.jsx` |
| Two devices syncing one child recomputed at once | Wrong total in 37 of 40 runs | One recompute per child at a time (0022) | `tests/integration` |
| A phone with a fast clock | Its activity was refused, then deleted from the phone as sent | Future events are dated now, in order (0022) | `19_scale_test.sql` |
| Lost reply when creating a child | The same child twice | Request id (0022) | `tests/integration` |
| Queue on a phone with no account never emptied | Storage fills, then nothing saves | Queue limits | `src/store.outbox.test.js` |
| One unacceptable event | Its whole batch failed forever | Isolate and drop only that event | `src/store.outbox.test.js` |
| App open in two tabs | One tab overwrote the other | Tabs follow each other | `src/App.sync.test.jsx` |
| Failed request read as "no school" | A director on a bad line saw the parent's consent screen | Wait, then use the last known answer | `src/school/useSchool.test.jsx` |
| Internal functions callable with the public key | Anyone could raise a school's billable count | Revoked (0022) | `19_scale_test.sql` |
| No index behind `activity_events.device_grant_id` | Deleting one child scanned every family's activity (123 ms -> 10 ms at 1M rows) | Indexes (0022) | - |
| Migrations 0012-0017 were live but in no pushed branch | The database could not be rebuilt from the repo | Recovered, with their tests | `run.sh` |
| A child seen two ways (came back to a class; director who is also the parent) | Class list showed 8 words instead of 2 | Count each event once (0024) | `20_roster_test.sql` |
| One bad value in the phone's saved state | The app crashed on every open, for good | Keep what is sound, replace the rest | `tests/e2e/edge-cases.spec.js` |
| Connection drops as Start is pressed | Error screen that never recovered | Keep trying; one fresh page if files are gone | `src/lib/loadApp.test.js` |
| Tapping a right answer again in Phonics Lab | Stars for every tap | One answer per sound | `src/gameTiming.test.jsx` |
| Skip just after the last letter in Word Forge | The word counted as right and missed | One result per attempt | `src/gameTiming.test.jsx` |

## Design questions

- **Caching.** Service worker on the phone, CDN for files (`vercel.json`), the
  last class list on a teacher's device, and `progress` as a precomputed row.
- **Redis: not added.** Nothing runs between the phone and the database for it
  to sit beside. Revisit if a server of our own appears.
- **Load balancer: not added.** Vercel and Supabase already balance their side.
- **Rate limits.** In Postgres (0022): 60 syncs a minute per device, 100
  feedback or signup messages an hour per caller, 20 children a day per account.
- **Background work.** On the phone, `src/syncLoop.js`: one request at a time,
  growing and randomised waits after a failure. On the server, a nightly
  clean-up through `pg_cron` (0023).
- **Idempotency.** Events, children, feedback and signups all carry an id made
  on the phone, so a retry never counts twice.

## Load test

`tests/load`, on a 2-core machine with 1 million events, through a stand-in for
Supabase's API. It shows the design holds; it is not a promise about any
Supabase plan.

| | Requests | p50 | p95 | Failed | Lost |
|---|---|---|---|---|---|
| 5,000 phones playing (one sync per 30 s) | 5,000 | 3 ms | 5 ms | 0 | 0 |
| 5,000 phones reconnecting in the same instant | 5,000 | 3.8 s | 6.4 s | 0 | 0 |

The slowest query is the class roster: about 10 ms alone, 230 ms with 40 at once
on this machine (0024 made it about 10% faster). If schools join in numbers, the next step is a per-class
summary row kept up to date as events arrive, like `progress`.

On a simulated cheap phone (400 kbit/s, 400 ms, a quarter of the processor):
readable in 4.5 s, playable in 8.2 s, and 0.4 s on every visit after.

## Still open from the plan

| Item | Plan | State |
|---|---|---|
| Error monitoring (Sentry) | 0.3, 7.1 | Not built. Needs an account, and the privacy wording must mention it |
| Several children on one phone | 1.6 | Not built. One child per phone |
| Guard on the parent area | 1.7 | Removed on purpose; sign-in guards it |
| Reset without deleting | 7.3 | Replaced by delete and export |
| `?ref=educlynk` attribution | 6.1 | Column exists; the app never records it |
| Own domain | 0.1 | Still `lexiacamer.vercel.app` |
| Full privacy policy page | 7.4 | Only a short section on the landing page |
| Colour contrast | - | The brand green on white is 3.7:1; 4.5:1 is the accessible minimum. A design decision: `#047857` would pass |
| Backups | 7.4 | Weekly, by hand, with `npm run backup`, until the project is on a paid plan |
| Own email sender for sign-in codes | SETUP 4 | Owner to check in Supabase |
| Mobile Money payments | 0006 | Tables only |
| School management screens | 0012-0016 | On the unpushed `feature/schools-onboarding` branch |
| Cross-border data authorisation | Law 2024/017 | Owner decision |
