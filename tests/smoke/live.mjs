/**
 * Is the live site healthy? Read-only. Runs after every production release.
 *
 *   node tests/smoke/live.mjs https://lexiacamer.vercel.app
 *
 * Never prints a row of data: if a table that should be closed answers with
 * rows, it says which table and nothing else.
 */
const site = (process.argv[2] || 'https://lexiacamer.vercel.app').replace(/\/$/, '');
const problems = [];
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) problems.push(what); };
const get = (path) => fetch(`${site}${path}`, { redirect: 'follow' });

const home = await get('/');
const html = await home.text();
check(home.ok && html.includes('id="root"'), 'the home page loads');
const csp = home.headers.get('content-security-policy') || '';
check(csp.includes("script-src 'self'") && csp.includes("frame-ancestors 'none'"), 'security headers are on');
check((await get('/invite/smoke-test')).ok, 'an invite link opens the app');
check((await get('/audio/words/does-not-exist.mp3')).status === 404, 'a missing sound is a real 404');
check((await get('/audio/phonics/standard/a.mp3')).ok, 'letter sounds are there');
const sw = await get('/sw.js');
check(sw.ok && !/immutable/.test(sw.headers.get('cache-control') || ''), 'the offline worker can update');

const entry = html.match(/src="(\/assets\/[^"]+\.js)"/)?.[1];
const main = entry && await get(entry);
check(main?.ok && /immutable/.test(main.headers.get('cache-control') || ''), 'app files are cached for good');

// The database address is built into the app and also pinned in vercel.json.
// If only one of them changes, every sign-in and sync is silently blocked.
let code = main?.ok ? await main.text() : '';
for (const f of new Set(code.match(/assets\/AppRoot-[\w-]+\.js/g) || [])) code += await (await get(`/${f}`)).text();
const db = code.match(/https:\/\/[a-z0-9]+\.supabase\.co/)?.[0];
if (!db) console.log('--   no database in this build: skipping the database checks');
else {
  check(csp.includes(db), 'the page is allowed to reach its own database');
  const key = code.match(/sb_publishable_[\w-]+/)?.[0] || code.match(/eyJ[\w-]+\.eyJ[\w-]+\.[\w-]+/)?.[0];
  const role = key?.startsWith('eyJ') ? JSON.parse(Buffer.from(key.split('.')[1], 'base64url')).role : 'anon';
  check(key && role === 'anon', 'only the public key is in the app');
  // A free Supabase project is paused after a quiet week, and its address then
  // disappears. The games still work, so nobody notices but the parents.
  const up = await fetch(`${db}/auth/v1/health`, { headers: { apikey: key } }).then((r) => r.ok, () => false);
  check(up, 'the database is reachable (if not: is the Supabase project paused?)');
  const read = async (table) => {
    const r = await fetch(`${db}/rest/v1/${table}?select=*&limit=1`, { headers: { apikey: key } });
    return { status: r.status, rows: r.ok ? (await r.json()).length : 0 };
  };
  if (up && key && role === 'anon') {
    check((await read('stickers')).rows === 1, 'the database answers');
    for (const table of ['testers', 'feedback', 'students', 'profiles', 'progress', 'activity_events', 'consents', 'invites']) {
      check((await read(table)).rows === 0, `strangers cannot read ${table}`);
    }
  }
}
if (problems.length) { console.error(`\n${problems.length} problem(s)`); process.exit(1); }
