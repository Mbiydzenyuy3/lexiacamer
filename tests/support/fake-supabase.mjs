/**
 * A stand-in for Supabase, for tests only: PostgREST's request handling and
 * the auth endpoints, over the REAL migrations in a REAL Postgres.
 *
 * It exists because the rules worth testing (RLS, consent, rate limits,
 * idempotency) live in SQL, and mocking them would test the mock. Tokens are
 * not signed and every sign-in code is accepted, so it must never be deployed.
 */
import http from 'node:http';
import { randomUUID } from 'node:crypto';
import pg from 'pg';

const LOCAL_DB = /^postgres(ql)?:\/\/([^@/]*@)?(localhost|127\.0\.0\.1)(:\d+)?\/lexia$/;
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const ident = (s) => `"${String(s).replace(/"/g, '""')}"`;

export async function startFakeSupabase({ db, port = 0, poolSize = 20 }) {
  if (!LOCAL_DB.test(db)) throw new Error('tests only run against a local database named lexia');
  const pool = new pg.Pool({ connectionString: db, max: poolSize });
  // Return dates as text, the way PostgREST's JSON does.
  const types = { getTypeParser: (oid, fmt) =>
    ([1082, 1114, 1184].includes(oid) ? (v) => v : pg.types.getTypeParser(oid, fmt)) };

  const session = (user) => {
    const exp = Math.floor(Date.now() / 1000) + 3600;
    return {
      access_token: `${b64({ alg: 'none' })}.${b64({ sub: user.id, email: user.email, role: 'authenticated', exp })}.x`,
      token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: user.id,
      user: { ...user, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {} },
    };
  };

  const asCaller = async (req, run) => {
    let claims = null;
    try {
      claims = JSON.parse(Buffer.from((req.headers.authorization || '').split('.')[1], 'base64url'));
    } catch { /* the anon key is not a JWT here */ }
    const client = await pool.connect();
    try {
      await client.query('begin');
      await client.query(
        "select set_config('request.jwt.claim.sub', $1, true), set_config('request.headers', $2, true)",
        [claims?.sub || '', JSON.stringify({ 'cf-connecting-ip': req.headers['x-test-ip'] || '127.0.0.1' })]);
      await client.query(`set local role ${claims?.sub ? 'authenticated' : 'anon'}`);
      const out = await run(client);
      await client.query('commit');
      return out;
    } catch (e) {
      await client.query('rollback').catch(() => {});
      throw e;
    } finally { client.release(); }
  };

  const rpc = (req, name, args) => asCaller(req, async (c) => {
    const keys = Object.keys(args);
    const { rows: [fn] } = await c.query(
      `select proretset, prorettype = 'void'::regtype as is_void from pg_proc
        where pronamespace = 'public'::regnamespace and proname = $1
          and proargnames @> $2::text[]`, [name, keys]);
    if (!fn) throw Object.assign(new Error('Could not find the function'), { code: 'PGRST202' });
    const { rows } = await c.query({ types,
      text: `select * from ${ident(name)}(${keys.map((k, i) => `${ident(k)} => $${i + 1}`).join(', ')})`,
      values: keys.map((k) => (args[k] && typeof args[k] === 'object' ? JSON.stringify(args[k]) : args[k])) });
    if (fn.is_void) return null;
    return fn.proretset ? rows : Object.values(rows[0])[0];
  });

  const table = (req, name, url, body) => asCaller(req, async (c) => {
    if (req.method === 'POST') {
      for (const row of [].concat(body)) {
        const k = Object.keys(row);
        await c.query(`insert into ${ident(name)} (${k.map(ident)}) values (${k.map((_, i) => `$${i + 1}`)})`, Object.values(row));
      }
      return null;
    }
    const where = []; const values = [];
    for (const [k, v] of url.searchParams) {
      if (['select', 'limit', 'order'].includes(k)) continue;
      if (v === 'is.null') where.push(`${ident(k)} is null`);
      else { values.push(v.replace(/^eq\./, '')); where.push(`${ident(k)} = $${values.length}`); }
    }
    const { rows } = await c.query({ types, values,
      text: `select * from ${ident(name)}${where.length ? ` where ${where.join(' and ')}` : ''}` });
    return rows;
  });

  const auth = async (path, body) => {
    if (path.startsWith('/otp') || path.startsWith('/logout')) return {};
    const { rows: [found] } = await pool.query(
      'select id, email from auth.users where email = $1 or id::text = $2',
      [body.email ?? null, body.refresh_token ?? null]);
    if (found) return session(found);
    const user = { id: randomUUID(), email: body.email };
    await pool.query('insert into auth.users (id, email) values ($1, $2)', [user.id, user.email]);
    return session(user);
  };

  const server = http.createServer(async (req, res) => {
    const send = (status, data) => {
      res.writeHead(status, {
        'content-type': 'application/json', 'access-control-allow-origin': '*',
        'access-control-allow-headers': '*, authorization, apikey, content-type, prefer, x-client-info, x-supabase-api-version, accept-profile, content-profile, x-retry-count',
        'access-control-allow-methods': '*',
      });
      res.end(status === 204 || req.method === 'OPTIONS' ? undefined : JSON.stringify(data));
    };
    if (req.method === 'OPTIONS') return send(200);
    try {
      let raw = '';
      for await (const chunk of req) raw += chunk;
      const body = raw ? JSON.parse(raw) : {};
      const url = new URL(req.url, 'http://localhost');
      if (url.pathname.startsWith('/auth/v1')) {
        return send(200, await auth(url.pathname.slice(8), body));
      }
      const [, , , a, b] = url.pathname.split('/');
      const data = a === 'rpc' ? await rpc(req, b, body) : await table(req, a, url, body);
      return send(data === null ? 204 : 200, data);
    } catch (e) {
      const status = /^PT\d{3}$/.test(e.code) ? Number(e.code.slice(2))
        : { 42501: 403, 23505: 409, PGRST202: 404 }[e.code] || 400;
      return send(status, { code: e.code, message: e.message, details: null, hint: null });
    }
  });
  await new Promise((ok) => { server.listen(port, '127.0.0.1', ok); });
  return {
    url: `http://127.0.0.1:${server.address().port}`,
    pool,
    close: async () => { server.closeAllConnections(); await new Promise((ok) => { server.close(ok); }); await pool.end(); },
  };
}

// node tests/support/fake-supabase.mjs <port>: used by the browser tests.
if (import.meta.url === `file://${process.argv[1]}`) {
  const s = await startFakeSupabase({ db: process.env.LEXIA_TEST_DB, port: Number(process.argv[2]) });
  console.log(`fake supabase on ${s.url}`);
}
