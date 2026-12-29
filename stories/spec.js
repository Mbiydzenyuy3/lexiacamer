/**
 * WHAT EVERY SCREEN DOES. This is agreed first, then built.
 *
 * Each screen lists every control on it: what it says, what it does, and where
 * it leads. stories/spec.test.jsx renders the real screens and fails if a
 * button exists that is not listed here, or is listed here and missing.
 *
 *   match  text or aria-label of the button (English), as a regular expression
 *   does   what happens
 *   to     the screen it leads to, if any
 *   story  the story that shows it, when it is not the first one
 *   many   true when several buttons share the rule (letters, pictures)
 */
const back = { match: /^Go back$/, does: 'Leaves this screen', to: 'Home' };

export const SPEC = {
  onboarding: {
    title: 'Child/1 First time', purpose: 'Learn the child\'s name and picture. Nothing leaves the phone.',
    controls: [{ match: /^Continue$/, does: 'Goes to choosing a picture. Greyed out until a name is typed.', to: 'Choose a picture, then Ready' }],
  },
  home: {
    title: 'Child/2 Home', purpose: 'One tap to any game. Shows words, streak and stars.',
    controls: [
      { match: /^Today's 5 minutes/, label: 'Today\'s 5 minutes', does: 'Opens today\'s practice. Shows a tick once it is done; it can still be played again.', to: 'Today\'s 5 minutes' },
      { match: /stars: open Sticker Book/, label: 'The star count', does: 'Opens the stickers', to: 'Sticker Book' },
      { match: /^Phonics Lab/, does: 'Opens letter sounds', to: 'Phonics Lab' },
      { match: /^Word Forge/, does: 'Opens spelling', to: 'Word Forge' },
      { match: /^Sticker Book/, does: 'Opens the stickers', to: 'Sticker Book' },
      { match: /^Sound It Out/, does: 'Opens blending', to: 'Sound It Out' },
    ],
  },
  phonics: {
    title: 'Child/3 Phonics Lab', purpose: 'Hear each letter sound, then play "find the sound".',
    controls: [
      { match: /^Play Challenge Mode$/, does: 'Plays a sound; the child taps the letter that makes it. Right: +2 stars, next sound. Wrong: the sound plays again.' },
      { match: /^(All|Vowels|Consonants|Blends)$/, does: 'Shows only those letters', many: true },
      { match: /^[A-Z]{1,2}, /, label: 'A letter', does: 'Plays that letter\'s recorded sound', many: true },
    ],
  },
  blend: {
    title: 'Child/4 Sound It Out', purpose: 'Join sounds into a word, then find its picture. Five words a round.',
    controls: [
      { match: /^[A-Z]{1,2}$/, label: 'A letter tile', does: 'Plays that sound and lights the tile', many: true },
      { match: /^Say it fast$/, does: 'Plays all the sounds in a row' },
      { match: /^Picture \d$/, label: 'A picture', does: 'Right: praise, +5 stars, Next appears. Wrong: the sounds play again. Two wrong: the right one glows.', many: true },
    ],
  },
  forge: {
    title: 'Child/5 Word Forge', purpose: 'Hear a Cameroonian word and build it letter by letter.',
    controls: [
      { match: /^(All Words|Food|Names|Cities|Nature)$/, does: 'Shows only those words', many: true },
      { match: /^Listen$/, does: 'Says the word again' },
      { match: /^[A-Z]$/, label: 'A letter', does: 'Puts it in the next empty box. Last box right: +5 stars. Wrong: shows which letters to fix.', many: true },
      { match: /^Hint$/, does: 'Shows a clue about the word' },
      { match: /^Skip$/, does: 'Goes to another word. Costs nothing.' },
    ],
  },
  stickers: {
    title: 'Child/6 Sticker Book', purpose: 'Spend stars on stickers.',
    controls: [back, { match: /^Unlock/, label: 'Unlock', does: 'Only shown with enough stars: spends them, unlocks the sticker, confetti', many: true }],
  },
  today: {
    title: 'Child/8 Today\'s 5 minutes', purpose: 'One big button on Home. It picks the sounds THIS child gets wrong, so nobody has to choose what to practise. Works offline: the app already counts missed sounds.',
    controls: [
      { match: /^Start$/, does: 'Begins with the child\'s hardest sounds' },
      { match: /^Hear it$/, does: 'Plays the sound to find', story: 'Question' },
      { match: /^[A-Z]{1,2}$/, story: 'Question', label: 'A letter', does: 'Right: next sound. Wrong: plays the sound again, and says nothing else.', many: true },
      { match: /^Done$/, does: 'Goes back. Today was already marked done at the last sound.', to: 'Home', story: 'Finished' },
    ],
  },
  settings: {
    title: 'Child/7 Settings', purpose: 'Easier-to-read letters, and which voice says the sounds.',
    controls: [back, 
      { match: /^Dyslexia-friendly mode$/, does: 'Rounder letters and wider spacing, everywhere, at once' },
      { match: /^(Standard English|Native pronunciation|Robot voice)$/, does: 'Letter sounds use that voice from now on. Native downloads once, then works offline.', many: true }],
  },
  signin: {
    title: 'Parent/1 Sign in', purpose: 'An email and a code. No password.',
    controls: [back, { match: /^Send my code$/, does: 'Emails a code and shows the boxes to type it in. The last digit signs in by itself.', to: 'Consent, or Dashboard' }],
  },
  consent: {
    title: 'Parent/2 Consent', purpose: 'The parent agrees, then the child is asked. Nothing is sent before both say yes.',
    controls: [
      back,
      { match: /^Not now$/, does: 'Nothing is saved online; the child keeps the whole app', to: 'Home' },
      { match: /^Agree and continue$/, does: 'Greyed out until the box is ticked. Then hands the phone to the child.', to: 'The child\'s question' },
    ],
  },
  details: {
    title: 'Parent/3 Details', purpose: 'Age, and the school only if the parent wants to share.',
    controls: [
      back,
      { match: /^(Girl|Boy|Other|Prefer not to say)$/, does: 'Picks one', many: true },
      { match: /^Continue$/, does: 'Saves the child\'s details', to: 'The parent\'s own name and phone' },
    ],
  },
  parent: {
    title: 'Parent/4 Dashboard', purpose: 'Progress, the sounds that are hard, and control over the child\'s data.',
    controls: [back, { match: /^Reset progress$/, does: 'Asks to confirm, then deletes the child\'s record here and online' }],
  },
  school: {
    title: 'School/1 Class list', purpose: 'A teacher sees their classes; a director sees every class.',
    controls: [back, { match: /^Refresh$/, does: 'Loads the newest numbers. Offline: keeps the last ones and says how old they are.' }],
  },
  feedback: {
    title: 'Everywhere/Feedback', purpose: 'Tell us something from any screen, even offline.',
    controls: [{ match: /^Give feedback$/, does: 'Opens the feedback sheet over the current screen' }],
  },
};

/** Not built. These wait for a yes before anyone writes app code. */
export const PROPOSED = {
  confirmParent: {
    title: 'Proposed/4 Confirm, parent', purpose: 'Anything that deletes, removes or gives something up opens a window first. It says exactly what will happen. Cancel, a tap outside, or Escape changes nothing.',
    controls: [
      { match: /^Reset progress$/, does: 'Opens the window. "Yes, reset" clears this phone, and the server copy if there is one.', to: 'After yes: First time' },
      { match: /^Stop sharing with /, label: 'Stop sharing with the school', does: 'Opens the window. "Yes, stop" removes the child from the school\'s lists, past classes too.' },
      { match: /^Delete .* data from LexiaCamer$/, label: 'Delete the child\'s data', does: 'Opens the window, with a box to delete the account too. "Yes, delete" removes the server copy; the stars stay on the phone.' },
    ],
  },
  confirmSticker: {
    title: 'Proposed/5 Confirm, stickers', purpose: 'Stars cannot be won back after a wrong tap, so the child is asked first, in few words.',
    controls: [
      { match: /^Unlock/, label: 'Unlock', does: 'Opens the window: the price, and how many stars will be left. "Yes, unlock" spends them. "Not now" keeps them.' },
    ],
  },
  signout: {
    title: 'Proposed/3 Sign out', purpose: 'A parent can close the parent area, so a child or a visitor holding the phone cannot open it. Games and stars stay. Also on the consent screen and the class list, for someone who signed in with the wrong email.',
    controls: [
      { match: /^Go back$/, does: 'Leaves the parent area. The parent stays signed in.', to: 'Home' },
      { match: /^Reset progress$/, does: 'Unchanged' },
      { match: /^Sign out$/, does: 'Shown only when an adult is signed in. Opens a confirmation window first.', to: 'The confirmation window' },
      { match: /^Cancel$/, does: 'Closes the window, as does tapping outside it. Still signed in.' },
      { match: /^Yes, sign out$/, does: 'Signs out on this phone only, with or without internet. Play keeps saving to the same child.', to: 'Home' },
    ],
  },
  flip: {
    title: 'Proposed/1 Word Flip', purpose: 'Change one letter, read a new word: cat, bat, hat. It breaks the habit of guessing.',
    controls: [
      { match: /^Change to /, label: 'Another first letter', does: 'Swaps the first letter and lights it', many: true },
      { match: /^Say it fast$/, does: 'Plays the sounds in a row, after the child has tried' },
    ],
  },
  check: {
    title: 'Proposed/2 Where to start', purpose: 'Six quick taps on first use, so a 12-year-old does not start with baby steps. No score, no "wrong", and it can be skipped.',
    controls: [
      { match: /^Hear it$/, does: 'Plays the sound or word' },
      { match: /^[a-z]{1,5}$/, label: 'An answer', does: 'Moves on, right or wrong, without saying which', many: true },
      { match: /^Skip$/, does: 'Starts at the beginning', to: 'Home' },
    ],
  },
};
