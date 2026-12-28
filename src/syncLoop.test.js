import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { startSyncLoop, nextDelay, IDLE_MS, MAX_BACKOFF_MS } from './syncLoop';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());
const settle = () => vi.advanceTimersByTimeAsync(0);

describe('nextDelay', () => {
  it('waits longer after each failure, up to a limit', () => {
    const at = (failures) => nextDelay({ status: 'failed', failures }, () => 1);
    expect(at(1)).toBe(IDLE_MS);
    expect(at(3)).toBe(IDLE_MS * 4);
    expect(at(50)).toBe(MAX_BACKOFF_MS);
  });
  it('spreads phones out instead of retrying together', () => {
    const f = (r) => nextDelay({ status: 'failed', failures: 4 }, () => r);
    expect(f(0)).toBeLessThan(f(0.9));
  });
  it('keeps going quickly while a long offline spell is being sent', () => {
    expect(nextDelay({ status: 'ok', hasMore: true, failures: 0 })).toBeLessThan(5000);
  });
});

describe('startSyncLoop', () => {
  it('never has two requests in flight, however slow the network', async () => {
    let release;
    const push = vi.fn(() => new Promise((r) => { release = r; }));
    const stop = startSyncLoop({ getState: () => ({ outbox: [{ id: 'a' }] }), push, apply: vi.fn() });
    await vi.advanceTimersByTimeAsync(10 * IDLE_MS);
    expect(push).toHaveBeenCalledTimes(1);
    release({ status: 'ok', done: ['a'] });
    await vi.advanceTimersByTimeAsync(2 * IDLE_MS);
    expect(push).toHaveBeenCalledTimes(2);
    stop();
  });
  it('stops, but still records what the server already accepted', async () => {
    let release;
    const apply = vi.fn();
    const push = vi.fn(() => new Promise((r) => { release = r; }));
    startSyncLoop({ getState: () => ({ outbox: [] }), push, apply })();
    release({ status: 'ok', done: ['a'] });
    await settle();
    expect(apply).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(10 * IDLE_MS);
    expect(push).toHaveBeenCalledTimes(1);
  });
});
