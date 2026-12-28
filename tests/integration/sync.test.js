// @vitest-environment node
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createClient } from '@supabase/supabase-js';
import { startFakeSupabase } from '../support/fake-supabase.mjs';
import { makeEvent, deriveProgress } from '../../src/scoring.js';

/** The app's own client, against the real schema. Needs LEXIA_TEST_DB. */
let server;
const client = () => createClient(server.url, 'anon', { auth: { persistSession: false } });

async function family(name) {
  const sb = client();
  const { error } = await sb.auth.verifyOtp({ email: `${name}@int.test`, token: '00000000', type: 'email' });
  if (error) throw error;
  const requestId = crypto.randomUUID();
  const create = () => sb.rpc('create_student', {
    p_name: name, p_avatar: 'lion', p_consent_version: 'test', p_child_assent: true, p_request_id: requestId,
  });
  const { data: studentId, error: e2 } = await create();
  if (e2) throw e2;
  const { data: token } = await sb.rpc('issue_device_grant', { p_student_id: studentId });
  return { sb, studentId, token, create };
}
const progressOf = async (f) =>
  (await f.sb.from('progress').select('*').eq('student_id', f.studentId).maybeSingle()).data;
const sync = (token, events) => client().rpc('sync_activity', { p_token: token, p_events: events });

beforeAll(async () => { server = await startFakeSupabase({ db: process.env.LEXIA_TEST_DB }); });
afterAll(() => server?.close());

describe('sync against the real schema', () => {
  it('scores a session exactly as the phone does', async () => {
    const f = await family('same-score');
    const events = [
      makeEvent('word_completed'), makeEvent('word_missed', { letters: ['TH', 'A'] }),
      makeEvent('phoneme_attempt', { letter: 'A', correct: true }),
      makeEvent('round_completed'), makeEvent('sticker_unlocked', { sticker_id: 'lion_cub' }),
    ];
    // Distinct times: the streak is decided by order.
    events.forEach((e, i) => { e.occurred_at = new Date(Date.now() - 1000 + i * 10).toISOString(); });
    expect((await sync(f.token, events)).error).toBeNull();
    const phone = deriveProgress(events);
    const server_ = await progressOf(f);
    expect([server_.words, server_.stars, server_.streak]).toEqual([phone.words, phone.stars, phone.streak]);
    expect(server_.missed_phonemes).toEqual(phone.missedPhonemes);
  });

  it('counts a batch once however many times it is sent, even at the same moment', async () => {
    const f = await family('idempotent');
    const batch = Array.from({ length: 20 }, () => makeEvent('word_completed'));
    await Promise.all(Array.from({ length: 8 }, () => sync(f.token, batch)));
    expect((await progressOf(f)).words).toBe(20);
  });

  it('adds up every device when many sync one child at once', async () => {
    const f = await family('race');
    for (let round = 1; round <= 5; round += 1) {
      await Promise.all(Array.from({ length: 8 }, () => sync(f.token, [makeEvent('word_completed')])));
      expect((await progressOf(f)).words).toBe(round * 8);
    }
  });

  it('creates one child when the request is repeated in parallel', async () => {
    const f = await family('one-child');
    const again = await Promise.all([f.create(), f.create(), f.create()]);
    expect(again.map((r) => r.data)).toEqual([f.studentId, f.studentId, f.studentId]);
    expect((await f.sb.from('students').select('id')).data).toHaveLength(1);
  });

  it('answers 429 when a device calls far too often, and stores nothing from it', async () => {
    const f = await family('too-fast');
    const all = await Promise.all(Array.from({ length: 90 }, () => sync(f.token, [makeEvent('word_completed')])));
    const refused = all.filter((r) => r.error?.code === 'PT429');
    expect(refused.length).toBeGreaterThan(0);
    expect(refused[0].status).toBe(429);
    expect((await progressOf(f)).words).toBe(90 - refused.length);
  });

  it('keeps one family out of another, and removes everything on request', async () => {
    const [a, b] = [await family('fam-a'), await family('fam-b')];
    await sync(a.token, [makeEvent('word_completed')]);
    expect((await b.sb.from('progress').select('*').eq('student_id', a.studentId)).data).toEqual([]);
    expect((await b.sb.rpc('withdraw_consent', { p_student_id: a.studentId, p_purpose: 'progress_sync' })).error.code).toBe('42501');
    expect((await a.sb.rpc('withdraw_consent', { p_student_id: a.studentId, p_purpose: 'progress_sync' })).error).toBeNull();
    const { rows } = await server.pool.query('select count(*)::int n from activity_events where student_id = $1', [a.studentId]);
    expect(rows[0].n).toBe(0);
    expect((await sync(a.token, [makeEvent('word_completed')])).error.code).toBe('42501');
  });
});
