import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';

const rpc = vi.fn();
vi.mock('./lib/supabase', () => ({
  supabase: { rpc: (...a) => rpc(...a) }, isBackendConfigured: true,
  getSupabase: async () => null, warmSupabase() {}, queueFeedback() {}, unqueueFeedback() {},
}));
const { default: App } = await import('./App');
const { defaultState, queueEvent, saveState, loadState, STORAGE_KEY } = await import('./store');

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let host, root;
const mount = (state) => {
  saveState(state);
  host = document.createElement('div'); document.body.append(host); root = createRoot(host);
  return act(async () => { root.render(<App />); });
};
const linked = () => queueEvent({
  ...defaultState(), user: { name: 'Ada', avatar: 'lion' }, studentId: 's1', deviceToken: 't'.repeat(64),
}, 'word_completed');

// jsdom has no audio: play() returns undefined there, a promise in a browser.
beforeEach(() => {
  localStorage.clear(); rpc.mockReset();
  vi.spyOn(window.HTMLMediaElement.prototype, 'play').mockResolvedValue();
});
afterEach(() => { act(() => root.unmount()); host.remove(); });

describe('playing while a sync is on the way', () => {
  it('keeps the stars earned before the answer arrives', async () => {
    let answer;
    rpc.mockImplementation(() => new Promise((r) => { answer = r; }));
    await mount(linked());
    expect(loadState().progress.stars).toBe(5);

    // Answer every picture until one is right: one more word, five more stars.
    await act(async () => { host.querySelector('#nav-blend').click(); });
    for (const w of [...host.querySelectorAll('[data-word]')].map((b) => b.dataset.word)) {
      await act(async () => { host.querySelector(`[data-word="${w}"]`).click(); });
    }
    const before = loadState();
    expect(before.progress.words).toBe(2);

    await act(async () => { answer({ data: 1, error: null }); });
    const after = loadState();
    expect(after.progress).toEqual(before.progress);
    expect(after.outbox).toHaveLength(before.outbox.length - 1);   // only what was sent
  });
});

describe('the app open in two tabs', () => {
  it('takes the other tab\'s progress instead of overwriting it', async () => {
    rpc.mockReturnValue(new Promise(() => {}));
    await mount(linked());
    const other = queueEvent(queueEvent(loadState(), 'word_completed'), 'word_completed');
    await act(async () => {
      saveState(other);
      window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY, newValue: 'x' }));
    });
    await act(async () => { host.querySelector('#nav-phonics').click(); });
    expect(loadState().progress.words).toBe(3);
  });
});
