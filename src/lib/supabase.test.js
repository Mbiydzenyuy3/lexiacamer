import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const insert = vi.fn();
vi.mock('@supabase/supabase-js', () => ({ createClient: () => ({ from: () => ({ insert }) }) }));
vi.stubEnv('VITE_SUPABASE_URL', 'https://x.supabase.co');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'anon');
const { retryPendingTester, retryPendingFeedback, queueFeedback } = await import('./supabase.js');

// What supabase-js resolves with in each case. It does not throw when offline.
const saved = { error: null, status: 201 };
const duplicate = { error: { code: '23505', message: 'duplicate key' }, status: 409 };
const rejected = { error: { code: '23514', message: 'check violation' }, status: 400 };
const offline = { error: { code: '', message: 'TypeError: Failed to fetch' }, status: 0 };
const busy = { error: { code: 'PT429', message: 'slow down' }, status: 429 };
const down = { error: { code: '', message: 'unavailable' }, status: 503 };

const TESTER = 'lexia_tester_pending';
const FEEDBACK = 'lexia_feedback_pending';
const DAY = 24 * 60 * 60 * 1000;
const signup = (extra) => localStorage.setItem(TESTER, JSON.stringify({ id: 't1', name: 'Ada', savedAt: Date.now(), ...extra }));
const queued = () => JSON.parse(localStorage.getItem(FEEDBACK) || '[]').map((r) => r.id);

beforeEach(() => { localStorage.clear(); insert.mockReset(); });
afterEach(() => vi.useRealTimers());

describe('a signup waiting to be sent', () => {
  it.each([['saved', saved], ['already there', duplicate]])('is cleared once %s', async (_, reply) => {
    signup(); insert.mockResolvedValue(reply);
    await retryPendingTester();
    expect(localStorage.getItem(TESTER)).toBeNull();
    expect(insert.mock.calls[0][0]).toEqual({ id: 't1', name: 'Ada' });
  });

  it.each([['with no internet', offline], ['when told to slow down', busy], ['while the database is down', down]])(
    'is kept, however often the app is opened %s', async (_, reply) => {
      signup(); insert.mockResolvedValue(reply);
      for (let i = 0; i < 8; i += 1) await retryPendingTester();
      expect(localStorage.getItem(TESTER)).not.toBeNull();
    });

  it('is dropped after five refusals', async () => {
    signup(); insert.mockResolvedValue(rejected);
    for (let i = 0; i < 5; i += 1) await retryPendingTester();
    expect(localStorage.getItem(TESTER)).toBeNull();
  });

  it('is dropped unsent after a week', async () => {
    signup({ savedAt: Date.now() - 8 * DAY });
    await retryPendingTester();
    expect(localStorage.getItem(TESTER)).toBeNull();
    expect(insert).not.toHaveBeenCalled();
  });
});

describe('feedback waiting to be sent', () => {
  it('keeps only what did not get through', async () => {
    queueFeedback({ id: 'a' }); queueFeedback({ id: 'b' });
    insert.mockResolvedValueOnce(saved).mockResolvedValueOnce(offline);
    await retryPendingFeedback();
    expect(queued()).toEqual(['b']);
  });

  it('keeps a note written while earlier ones are being sent', async () => {
    queueFeedback({ id: 'a' });
    insert.mockImplementation(async () => { queueFeedback({ id: 'new' }); return saved; });
    await retryPendingFeedback();
    expect(queued()).toEqual(['new']);
  });

  it('forgets notes older than two weeks and holds twenty at most', async () => {
    localStorage.setItem(FEEDBACK, JSON.stringify([{ id: 'old', savedAt: Date.now() - 15 * DAY }]));
    await retryPendingFeedback();
    expect(queued()).toEqual([]);
    for (let i = 0; i < 25; i += 1) queueFeedback({ id: i });
    expect(queued()).toHaveLength(20);
  });
});
