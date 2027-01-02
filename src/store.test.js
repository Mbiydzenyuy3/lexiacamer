import { describe, it, expect } from 'vitest';
import {
  defaultState, migrateLegacy, queueEvent, pruneOutbox, reconcile,
  linkChild, forgetServerLink, eraseChild, loadState, STORAGE_KEY,
} from './store';

describe('queueEvent', () => {
  it('updates the local view immediately: a child sees stars with no network', () => {
    const s = queueEvent(defaultState(), 'word_completed');
    expect(s.progress.stars).toBe(5);
    expect(s.progress.words).toBe(1);
  });

  it('queues the event for the server', () => {
    const s = queueEvent(defaultState(), 'word_completed');
    expect(s.outbox).toHaveLength(1);
    expect(s.outbox[0].kind).toBe('word_completed');
  });

  it('does not mutate the state it was given', () => {
    const before = defaultState();
    queueEvent(before, 'word_completed');
    expect(before.outbox).toHaveLength(0);
    expect(before.progress.stars).toBe(0);
  });

  it('accumulates across a session', () => {
    let s = defaultState();
    s = queueEvent(s, 'word_completed');
    s = queueEvent(s, 'word_completed');
    s = queueEvent(s, 'word_missed', { letters: ['A'] });
    s = queueEvent(s, 'round_completed');
    expect(s.progress.words).toBe(2);
    expect(s.progress.streak).toBe(0);
    expect(s.progress.stars).toBe(30);
    expect(s.outbox).toHaveLength(4);
  });
});

describe('pruneOutbox', () => {
  it('keeps recent events', () => {
    const outbox = [{ id: '1', occurred_at: new Date().toISOString() }];
    expect(pruneOutbox(outbox)).toHaveLength(1);
  });

  it('drops events the server would refuse anyway', () => {
    const old = new Date(Date.now() - 200 * 86_400_000).toISOString();
    const outbox = [
      { id: '1', occurred_at: old },
      { id: '2', occurred_at: new Date().toISOString() },
    ];
    const kept = pruneOutbox(outbox);
    expect(kept).toHaveLength(1);
    expect(kept[0].id).toBe('2');
  });
});

describe('migrateLegacy', () => {
  it('carries an existing child\'s stars and stickers forward', () => {
    const s = migrateLegacy({
      lang: 'fr',
      stats: { words: 12, streak: 3, stars: 40 },
      user: { name: 'Ada', avatar: 'parrot' },
      unlockedStickers: ['lion_cub'],
      missedPhonemes: { A: 2 },
      settings: { dyslexiaMode: true },
    });
    expect(s.progress.stars).toBe(40);
    expect(s.progress.words).toBe(12);
    expect(s.progress.unlockedStickers).toEqual(['lion_cub']);
    expect(s.progress.missedPhonemes).toEqual({ A: 2 });
    expect(s.user.name).toBe('Ada');
    expect(s.settings.dyslexiaMode).toBe(true);
    expect(s.lang).toBe('fr');
  });

  it('survives junk without throwing', () => {
    expect(migrateLegacy(null).progress.stars).toBe(0);
    expect(migrateLegacy('nonsense').progress.stars).toBe(0);
    expect(migrateLegacy({}).progress.stars).toBe(0);
  });
});

describe('reconcile', () => {
  it('adopts the server as authoritative', () => {
    const s = { ...defaultState(), progress: { ...defaultState().progress, stars: 5 } };
    const next = reconcile(s, {
      words: 20, streak: 4, stars: 100,
      unlocked_stickers: ['dog'], missed_phonemes: { B: 1 },
    });
    expect(next.progress.stars).toBe(100);
    expect(next.progress.unlockedStickers).toEqual(['dog']);
  });

  it('re-applies still-queued events so recent stars do not vanish', () => {
    let s = defaultState();
    s = queueEvent(s, 'word_completed');   // +5, still unsynced
    const next = reconcile(s, { words: 10, streak: 0, stars: 50 });
    // 50 from the server, plus the queued word the server has not seen yet.
    expect(next.progress.stars).toBe(55);
    expect(next.progress.words).toBe(11);
  });

  it('leaves state alone when the server says nothing', () => {
    const s = queueEvent(defaultState(), 'word_completed');
    expect(reconcile(s, null)).toEqual(s);
  });
});

describe('pruneOutbox reference stability', () => {
  it('returns the SAME array when nothing is dropped', () => {
    // The sync effect re-runs on state change, so a fresh object here when
    // nothing actually changed would spin the app in a tight retry loop.
    const outbox = [{ id: '1', occurred_at: new Date().toISOString() }];
    expect(pruneOutbox(outbox)).toBe(outbox);
  });

  it('returns a new array only when something is actually dropped', () => {
    const old = new Date(Date.now() - 200 * 86_400_000).toISOString();
    const outbox = [{ id: '1', occurred_at: old }];
    expect(pruneOutbox(outbox)).not.toBe(outbox);
  });
});

describe('consent gate', () => {
  it('a fresh state has no consent', () => {
    expect(defaultState().consent).toBeNull();
  });

  it('linkChild does nothing without the child\'s OK', async () => {
    const s = { ...defaultState(), user: { name: 'Amina', avatar: 'lion' },
                consent: { version: '2026-09-29', childAssent: false } };
    expect(await linkChild(s)).toBe(s);
  });

  it('forgetting the server link keeps the stars', () => {
    const s = { ...defaultState(), studentId: 's1', deviceToken: 't',
                outbox: [{ id: 'e' }], consent: { version: 'v', childAssent: true },
                onboardedAt: 'x',
                progress: { ...defaultState().progress, stars: 12 } };
    const f = forgetServerLink(s);
    expect(f.studentId).toBeNull();
    expect(f.deviceToken).toBeNull();
    expect(f.outbox).toEqual([]);
    expect(f.consent).toBeNull();
    expect(f.onboardedAt).toBeNull();
    expect(f.progress.stars).toBe(12);
  });
});

describe('erasing a linked child', () => {
  it('deletes the server copy before resetting the phone', async () => {
    const calls = [];
    const s = { ...defaultState(), studentId: 's1', consent: { version: 'v', childAssent: true } };
    const next = await eraseChild(s, { online: true, deleteServer: async (id) => calls.push(id) });
    expect(calls).toEqual(['s1']);
    expect(next.studentId).toBeNull();
  });

  it('refuses offline rather than stranding the server copy', async () => {
    const s = { ...defaultState(), studentId: 's1' };
    await expect(eraseChild(s, { online: false, deleteServer: async () => {} }))
      .rejects.toThrow('offline');
  });

  it('an unlinked phone erases without the network', async () => {
    const s = { ...defaultState(), user: { name: 'Amina', avatar: 'lion' } };
    const next = await eraseChild(s, { online: false, deleteServer: async () => { throw new Error('no'); } });
    expect(next.user.name).toBe('');
  });
});

describe('reconcile never takes stars off the phone', () => {
  it('keeps the phone\'s totals when they are higher than the server\'s', () => {
    // The server never sees events from before consent, so after linking or
    // re-consenting it knows LESS than the phone. The phone must not shrink.
    const s = { ...defaultState(), progress: { ...defaultState().progress,
      words: 8, stars: 40, streak: 3, unlockedStickers: ['cat'], missedPhonemes: { A: 2 } } };
    const next = reconcile(s, { words: 2, streak: 1, stars: 10,
      unlocked_stickers: ['dog'], missed_phonemes: { A: 1, B: 1 } });
    expect(next.progress.words).toBe(8);
    expect(next.progress.stars).toBe(40);
    expect(next.progress.streak).toBe(3);
    expect(next.progress.unlockedStickers.sort()).toEqual(['cat', 'dog']);
    expect(next.progress.missedPhonemes).toEqual({ A: 2, B: 1 });
  });
});

describe('a server copy that is already gone', () => {
  it('erasing still resets the phone when the server says the child is not theirs any more', async () => {
    const s = { ...defaultState(), studentId: 's1' };
    const gone = Object.assign(new Error('not a guardian of this student'), { code: '42501' });
    const next = await eraseChild(s, { online: true, deleteServer: async () => { throw gone; } });
    expect(next.studentId).toBeNull();
  });

  it('erasing still fails loudly on any other server error', async () => {
    const s = { ...defaultState(), studentId: 's1' };
    await expect(eraseChild(s, { online: true, deleteServer: async () => { throw new Error('boom'); } }))
      .rejects.toThrow('boom');
  });
});

describe('letter voice setting', () => {
  it('starts on the standard recordings', () => {
    expect(defaultState().settings.letterVoice).toBe('standard');
  });

  it('gives an older save the default voice without losing its other settings', () => {
    localStorage.setItem('lexia_state_v2', JSON.stringify({ settings: { dyslexiaMode: true } }));
    const s = loadState();
    expect(s.settings).toEqual({ dyslexiaMode: true, letterVoice: 'standard' });
    localStorage.clear();
  });
});

describe('first run language', () => {
  it('opens in the language picked on the landing page', () => {
    localStorage.clear();
    localStorage.setItem('lexia_first_lang', 'fr');
    expect(loadState().lang).toBe('fr');
    localStorage.clear();
  });

  it('never overrides a saved language', () => {
    localStorage.setItem('lexia_state_v2', JSON.stringify({ lang: 'en' }));
    localStorage.setItem('lexia_first_lang', 'fr');
    expect(loadState().lang).toBe('en');
    localStorage.clear();
  });
});

describe('stars survive the next thing the child does', () => {
  // 5 words, 1 round, 20 sounds = 85 stars.
  const played = () => {
    let s = defaultState();
    for (let i = 0; i < 5; i += 1) s = queueEvent(s, 'word_completed');
    s = queueEvent(s, 'round_completed');
    for (let i = 0; i < 20; i += 1) s = queueEvent(s, 'phoneme_attempt', { correct: true });
    return s;
  };
  const row = { words: 5, streak: 25, stars: 85, unlocked_stickers: [], missed_phonemes: {} };

  it('after merging with the server', () => {
    const merged = reconcile({ ...played(), outbox: [] }, row);
    expect(merged.progress.stars).toBe(85);
    expect(queueEvent(merged, 'word_completed').progress.stars).toBe(90);
    expect(queueEvent(merged, 'sticker_unlocked', { sticker_id: 'lion_cub' }).progress.stars).toBe(70);
  });

  it('after merging many times, with stickers bought and play still waiting to be sent', () => {
    let s = queueEvent({ ...played(), outbox: [] }, 'sticker_unlocked', { sticker_id: 'lion_cub' });
    for (let i = 0; i < 5; i += 1) s = reconcile(s, row);
    expect(s.progress.stars).toBe(70);
    expect(queueEvent(s, 'word_completed').progress.stars).toBe(75);
  });

  it('on a phone that saved them without their sources', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 2, progress: { words: 5, stars: 85, _rounds: 0 } }));
    expect(queueEvent(loadState(), 'word_completed').progress.stars).toBe(90);
    localStorage.clear();
  });
});
