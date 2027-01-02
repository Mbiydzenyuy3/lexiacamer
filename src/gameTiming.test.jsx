import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import i18n from './i18n';
import speechEngine from './speech';
import PhonicsLab from './PhonicsLab';
import WordForge from './WordForge';

/** What happens when a child taps faster than the game expects. */
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const t = i18n.en;
let host, root;
beforeEach(() => {
  vi.useFakeTimers(); localStorage.clear();
  for (const m of ['speakLetter', 'speakWord', 'speakCelebration', 'stop']) vi.spyOn(speechEngine, m).mockImplementation(() => {});
  host = document.createElement('div'); document.body.append(host); root = createRoot(host);
});
afterEach(() => { act(() => root.unmount()); host.remove(); vi.useRealTimers(); vi.restoreAllMocks(); });
const render = (el) => act(() => root.render(el));
const button = (text) => [...host.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith(text));
const click = (el) => act(() => el.click());
const wait = (ms) => act(() => vi.advanceTimersByTime(ms));

describe('Phonics Lab challenge', () => {
  const start = () => {
    const onAttempt = vi.fn();
    render(<PhonicsLab t={t} lang="en" onPhonemeAttempt={onAttempt} />);
    click(button(t.phonicsPlayChallenge));
    return { onAttempt, right: host.querySelector(`#tile-${speechEngine.speakLetter.mock.calls.at(-1)[0]}`) };
  };

  it('gives stars once for one sound, however often the right tile is tapped', () => {
    const { onAttempt, right } = start();
    for (let i = 0; i < 5; i += 1) click(right);
    expect(onAttempt).toHaveBeenCalledTimes(1);
  });

  it('still says letters after Quit, even straight after a right answer', () => {
    const { right } = start();
    click(right);
    click(button(t.phonicsQuit));
    speechEngine.speakLetter.mockClear();
    click(host.querySelector('#tile-A'));
    expect(speechEngine.speakLetter).toHaveBeenCalledWith('A', 'en');
  });

  it('is silent after Quit, and after leaving the screen', () => {
    const { right } = start();
    click(right);
    click(button(t.phonicsQuit));
    speechEngine.speakLetter.mockClear();
    wait(5000);
    expect(speechEngine.speakLetter).not.toHaveBeenCalled();
    expect(button(t.phonicsPlayChallenge)).toBeTruthy();
  });
});

describe('Word Forge', () => {
  it('does not mark the NEXT word as done when Skip follows the last letter', () => {
    const [right, missed] = [vi.fn(), vi.fn()];
    render(<WordForge t={t} lang="en" stats={{}} onWordCorrect={right} onWordMissed={missed} onRoundComplete={vi.fn()} />);
    click(button(t.forgeListen || 'Listen'));
    const word = speechEngine.speakWord.mock.calls.at(-1)[0].toUpperCase();
    for (const letter of word) {
      click([...host.querySelectorAll('button:not(:disabled)')].find((b) => b.textContent.trim() === letter));
    }
    click(button(t.forgeSkip || 'Skip'));
    wait(3000);
    // One word, one result: either it counted as right, or as skipped.
    expect(right.mock.calls.length + missed.mock.calls.length).toBe(1);
    expect(button(t.forgeNext || 'Next')).toBeFalsy();
  });
});
