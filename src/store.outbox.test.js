import { describe, it, expect, vi, beforeEach } from 'vitest';

const rpc = vi.fn();
vi.mock('./lib/supabase', () => ({ supabase: { rpc: (...a) => rpc(...a) }, isBackendConfigured: true }));
const {
  defaultState, queueEvent, pushOutbox, applyPush, loadState, saveState, linkChild, newConsent,
  OUTBOX_MAX_UNLINKED, STORAGE_KEY,
} = await import('./store');
const { makeEvent } = await import('./scoring');

const linked = (outbox) => ({ ...defaultState(), studentId: 's1', deviceToken: 'tok', outbox });
beforeEach(() => { rpc.mockReset(); localStorage.clear(); });

describe('an event the server can never accept', () => {
  it('is dropped alone, and the rest of its batch is delivered', async () => {
    const events = Array.from({ length: 9 }, () => makeEvent('word_completed'));
    const bad = events[4].id;
    const saved = [];
    rpc.mockImplementation(async (_fn, { p_events }) => {
      if (p_events.some((e) => e.id === bad)) return { error: { code: '23514', message: 'check' } };
      saved.push(...p_events.map((e) => e.id));
      return { error: null };
    });
    const state = linked(events);
    const next = applyPush(state, await pushOutbox(state));
    expect(next.outbox).toEqual([]);
    expect(saved.sort()).toEqual(events.map((e) => e.id).filter((id) => id !== bad).sort());
  });

  it('is not confused with a server that is down or busy: everything is kept', async () => {
    for (const code of ['PT429', '53300', undefined]) {
      rpc.mockResolvedValue({ error: { code, message: 'x' } });
      const state = linked([makeEvent('word_completed')]);
      const push = await pushOutbox(state);
      expect(push.status).toBe('failed');
      expect(applyPush(state, push)).toBe(state);
    }
  });
});

describe('a phone that never links an account', () => {
  it('does not fill its storage, and keeps every star', () => {
    let s = defaultState();
    for (let i = 0; i < OUTBOX_MAX_UNLINKED + 50; i += 1) s = queueEvent(s, 'word_completed');
    expect(s.outbox).toHaveLength(OUTBOX_MAX_UNLINKED);
    expect(s.progress.words).toBe(OUTBOX_MAX_UNLINKED + 50);
  });
  it('shrinks a queue that an older version let grow', () => {
    const e = makeEvent('word_completed');
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ outbox: Array(5000).fill(e) }));
    expect(loadState().outbox).toHaveLength(OUTBOX_MAX_UNLINKED);
  });
});

describe('creating the child', () => {
  const ready = () => ({ ...defaultState(), user: { name: 'Ada', avatar: 'lion' }, consent: newConsent('v', true) });

  it('sends the same request id again after a lost reply', async () => {
    rpc.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    const s = await linkChild(ready());
    saveState(s);
    rpc.mockResolvedValueOnce({ data: 's1' }).mockResolvedValueOnce({ data: 'tok' });
    const done = await linkChild(loadState());
    expect(done.studentId).toBe('s1');
    const ids = rpc.mock.calls.filter(([f]) => f === 'create_student').map(([, a]) => a.p_request_id);
    expect(ids[0]).toBeTruthy();
    expect(ids[1]).toBe(ids[0]);
  });

  it('still works on a database that has not had migration 0022', async () => {
    rpc.mockResolvedValueOnce({ error: { code: 'PGRST202' } })
      .mockResolvedValueOnce({ data: 's1' }).mockResolvedValueOnce({ data: 'tok' });
    expect((await linkChild(ready())).studentId).toBe('s1');
    expect(rpc.mock.calls[1][1]).not.toHaveProperty('p_request_id');
  });
});

describe('a damaged save', () => {
  it('keeps what is sound and replaces only what is not', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      user: { name: 'Ada', avatar: 'lion' }, settings: null, outbox: [null, { id: 'ok' }], today: null,
      progress: { words: 7, stars: 'many', streak: null, unlockedStickers: null, missedPhonemes: { TH: 2, A: 'x' } },
    }));
    const s = loadState();
    expect(s.user.name).toBe('Ada');
    expect(s.progress).toMatchObject({ words: 7, stars: 0, streak: 0, unlockedStickers: [], missedPhonemes: { TH: 2 } });
    expect(s.outbox).toEqual([{ id: 'ok' }]);
    expect(s.today.practised).toEqual({});
  });
});
