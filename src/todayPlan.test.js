import { describe, it, expect } from 'vitest';
import { soundsForToday, lettersFor, finishToday, isDoneToday, dayKey } from './todayPlan';
import { phonicsData } from './i18n';

describe('soundsForToday', () => {
  it('picks the most missed, whichever game recorded them', () => {
    expect(soundsForToday({ B: 1, th: 3, TH: 3, A: 4, NG: 2 })).toEqual(['TH', 'A', 'NG']);
  });
  it('fills up with easy starters for a new child, without repeats', () => {
    expect(soundsForToday({})).toEqual(['S', 'A', 'T']);
    expect(soundsForToday({ A: 2 })).toEqual(['A', 'S', 'T']);
  });
  it('ignores anything the app has no tile for', () => {
    expect(soundsForToday({ 'É': 9, X: 5, __proto__: 1 })).toEqual(['S', 'A', 'T']);
  });
  it('moves on once a sound is learnt, instead of repeating it for ever', () => {
    const missed = { TH: 6, A: 5, NG: 4, B: 3 };
    let today = {};
    for (let i = 0; i < 3; i += 1) today = finishToday(today, ['TH']);
    expect(soundsForToday(missed, today.practised)).toEqual(['A', 'NG', 'B']);
  });
});

describe('lettersFor', () => {
  const alike = [['C', 'K'], ['F', 'PH'], ['T', 'TH'], ['N', 'NG'], ['ND', 'NK'], ['M', 'MB']];
  it('always has the answer, three different letters, and no two that sound the same', () => {
    for (const { letter } of phonicsData) {
      for (let i = 0; i < 60; i += 1) {
        const set = lettersFor(letter);
        expect(new Set(set).size).toBe(3);
        expect(set).toContain(letter);
        for (const [a, b] of alike) expect(set.includes(a) && set.includes(b), set.join()).toBe(false);
      }
    }
  });
  it('does not always put the answer in the same place', () => {
    expect(new Set(Array.from({ length: 200 }, () => lettersFor('B').indexOf('B'))).size).toBe(3);
  });
});

describe('done today', () => {
  it('lasts until the child\'s own midnight', () => {
    const late = new Date(2026, 11, 28, 23, 59);
    const today = finishToday({}, [], late);
    expect(isDoneToday(today, late)).toBe(true);
    expect(isDoneToday(today, new Date(2026, 11, 29, 0, 1))).toBe(false);
    expect(dayKey(new Date(2026, 0, 5))).toBe('2026-01-05');
  });
  it('is false for a phone that has never played it', () => {
    expect(isDoneToday(undefined)).toBe(false);
  });
});
