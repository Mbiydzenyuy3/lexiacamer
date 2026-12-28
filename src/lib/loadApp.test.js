import { describe, it, expect, vi, beforeEach } from 'vitest';
import { loadWithRetry } from './loadApp';

beforeEach(() => sessionStorage.clear());
const deps = (over) => ({ reachable: async () => false, wait: vi.fn(async () => {}), reload: vi.fn(), ...over });

describe('loadWithRetry', () => {
  it('keeps waiting through a long gap in the network, less and less often', async () => {
    let n = 0;
    const d = deps();
    const app = await loadWithRetry(async () => { n += 1; if (n < 12) throw new Error('offline'); return 'app'; }, d);
    expect(app).toBe('app');
    expect(d.reload).not.toHaveBeenCalled();
    expect(d.wait.mock.calls[0][0]).toBe(1000);
    expect(d.wait.mock.calls.at(-1)[0]).toBe(15_000);
  });
  it('gets a fresh page when the site is up but the file is gone', async () => {
    const d = deps({ reachable: async () => true });
    loadWithRetry(async () => { throw new Error('404'); }, d);
    await vi.waitFor(() => expect(d.reload).toHaveBeenCalledTimes(1));
  });
  it('does not reload for ever', async () => {
    sessionStorage.setItem('lexia_reloaded_for_app', '1');
    const d = deps({ reachable: async () => true });
    await expect(loadWithRetry(async () => { throw new Error('404'); }, d)).rejects.toThrow('404');
    expect(d.reload).not.toHaveBeenCalled();
  });
});
