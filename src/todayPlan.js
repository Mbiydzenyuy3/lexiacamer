/**
 * Today's 5 minutes: which three sounds, and which letters to choose between.
 * Pure functions (the randomness is passed in), so they are testable.
 */
import { phonicsData } from './i18n';

export const SOUNDS_A_DAY = 3;
/** For a child with no history yet, or not enough: easy, useful sounds. */
const STARTERS = ['S', 'A', 'T'];
const TAUGHT = phonicsData.map((p) => p.letter);
/** Letters that sound the same to a child must never be offered together:
 *  either would be a right answer. TH and T match in the native voice. */
const SOUND_ALIKE = [['C', 'K'], ['F', 'PH'], ['T', 'TH'], ['N', 'ND', 'NG', 'NK'], ['M', 'MB']];

const clash = (a, b) => SOUND_ALIKE.some((g) => g.includes(a) && g.includes(b));

/**
 * The hardest sounds first. Missed sounds only ever count up, so what the
 * child has since got right here pulls a sound back down; otherwise the same
 * three would come back every day for ever.
 */
export function soundsForToday(missed = {}, practised = {}) {
  const score = {};
  for (const [key, n] of Object.entries(missed)) {
    // Sound It Out records "th", Word Forge records "T": count them together.
    const letter = key.toUpperCase();
    if (TAUGHT.includes(letter)) score[letter] = (score[letter] || 0) + n;
  }
  const hardest = Object.keys(score)
    .map((l) => [l, score[l] / (1 + (practised[l] || 0))])
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([l]) => l);
  return [...new Set([...hardest, ...STARTERS])].slice(0, SOUNDS_A_DAY);
}

/** Three letters in random order, the answer among them, none sounding alike. */
export function lettersFor(target, rng = Math.random) {
  const picked = [target];
  const pool = TAUGHT.filter((l) => l !== target);
  while (picked.length < 3) {
    const [l] = pool.splice(Math.floor(rng() * pool.length), 1);
    if (!picked.some((p) => clash(p, l))) picked.push(l);
  }
  const at = Math.floor(rng() * 3);
  [picked[0], picked[at]] = [picked[at], picked[0]];
  return picked;
}

/** The child's own calendar day, not UTC: it must not turn over at 1 a.m. */
export const dayKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const isDoneToday = (today, now) => today?.doneOn === dayKey(now);

/** After the last sound: today is done, and first-try sounds count as practised. */
export function finishToday(today, firstTry, now) {
  const practised = { ...today?.practised };
  for (const l of firstTry) practised[l] = (practised[l] || 0) + 1;
  return { doneOn: dayKey(now), practised };
}
