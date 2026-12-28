/**
 * Thousands of phones, against a LOCAL database seeded with seed.sql.
 *
 *   npm run test:load                 5,000 phones over 30 s, then all at once
 *   PHONES=2000 npm run test:load
 *
 * Phones sync every 30 s, so N phones playing means N/30 requests a second.
 * The second phase is the worst case: a network comes back and every phone
 * sends at the same moment. Fails if any request fails or any child's total
 * is wrong afterwards.
 */
import http from 'node:http';
import { randomUUID } from 'node:crypto';
import { startFakeSupabase } from '../support/fake-supabase.mjs';

const PHONES = Math.min(Number(process.env.PHONES) || 5000, 5000);
const EVENTS = 10;
const server = await startFakeSupabase({ db: process.env.LEXIA_TEST_DB, poolSize: 20 });
const { rows: [seeded] } = await server.pool.query("select count(*)::int n from students where display_name like 'Child %'");
if (seeded.n < PHONES) throw new Error('load tests/load/seed.sql first');

const agent = new http.Agent({ keepAlive: true, maxSockets: 1000 });
const sync = (n) => new Promise((resolve) => {
  const t0 = performance.now();
  const body = JSON.stringify({ p_token: String(n).padStart(64, '0'),
    p_events: Array.from({ length: EVENTS }, () => ({ id: randomUUID(), kind: 'word_completed', payload: {}, occurred_at: new Date().toISOString() })) });
  const done = (ok) => resolve({ ok, ms: performance.now() - t0 });
  const req = http.request(`${server.url}/rest/v1/rpc/sync_activity`, { method: 'POST', agent, headers: { 'content-type': 'application/json' } },
    (res) => { res.resume(); res.on('end', () => done(res.statusCode === 200)); });
  req.on('error', () => done(false));
  req.end(body);
});

const totals = async () => new Map((await server.pool.query(
  `select student_id, count(*)::int n from activity_events where kind = 'word_completed' group by 1`)).rows.map((r) => [r.student_id, r.n]));

async function phase(name, spreadMs) {
  const t0 = performance.now();
  const r = await Promise.all(Array.from({ length: PHONES }, async (_, i) => {
    await new Promise((ok) => { setTimeout(ok, (i / PHONES) * spreadMs); });
    return sync(i + 1);
  }));
  const ms = r.map((x) => x.ms).sort((a, b) => a - b);
  const at = (p) => `${Math.round(ms[Math.floor(ms.length * p)])} ms`;
  const failed = r.filter((x) => !x.ok).length;
  console.log(`${name}: ${PHONES} phones, ${PHONES * EVENTS} events in ${((performance.now() - t0) / 1000).toFixed(1)} s | p50 ${at(0.5)}, p95 ${at(0.95)}, p99 ${at(0.99)} | failed ${failed}`);
  return failed;
}

const before = await totals();
const failed = await phase('normal play   ', 30_000) + await phase('all reconnect ', 0);
const after = await totals();
let lost = 0;
for (let n = 1; n <= PHONES; n += 1) {
  const id = `b0000000-0000-0000-0000-${String(n).padStart(12, '0')}`;
  if ((after.get(id) || 0) - (before.get(id) || 0) !== 2 * EVENTS) lost += 1;
}
const { rows: [wrong] } = await server.pool.query(
  `select count(*)::int n from progress p join (select student_id, count(*) n from activity_events
     where kind = 'word_completed' and device_grant_id is not null group by 1) e using (student_id)
    where p.words <> (select count(*) from activity_events a where a.student_id = p.student_id and a.kind = 'word_completed')`);
console.log(`children with lost or repeated events: ${lost} | children with a wrong total: ${wrong.n}`);
await server.close(); agent.destroy();
process.exit(failed || lost || wrong.n ? 1 : 0);
