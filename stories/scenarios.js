/**
 * WHAT HAPPENS IN REAL LIFE, agreed before building. Shown under each screen
 * in the storybook. Every scenario is a browser test of the same name in
 * tests/e2e; stories/spec.test.jsx fails if one has no test.
 */
const s = (title, given, when, then) => ({ title, given, when, then });

export const SCENARIOS = {
  onboarding: [
    s('The connection drops as Start is pressed', 'a first visit on weak mobile data', 'the connection drops just as Start is pressed', 'the loading screen waits, and the app opens by itself when the connection returns'),
  ],
  home: [
    s('Tapping everything, very fast', 'a small child with the phone', 'they tap anything and everything, hundreds of times', 'nothing breaks, and stars are only given for real answers'),
  ],
  today: [
    s('Practising hard sounds', 'Amina often misses TH, A and NG', 'she taps Start', 'she practises those three sounds'),
    s('A wrong answer', 'the sound is TH', 'she taps another letter', 'the sound plays again, and nothing says "wrong"'),
    s('No internet', 'the phone is offline', 'she finishes all three sounds', 'today is marked done, and her progress is sent once she is back online'),
    s('A new child', 'Junior has never played, so no hard sounds are known', 'he opens Today\'s 5 minutes', 'he practises S, A and T'),
  ],
  blend: [
    s('Playing with no account and no internet', 'a child who never signed in, on a phone with no connection', 'they play, and the page is reloaded', 'every star is still there'),
  ],
  consent: [
    s('Nothing is sent before both say yes', 'a parent has just signed in', 'the parent agrees and the child says yes', 'only then is the child saved online, and their progress follows'),
  ],
};

/** For screens still in PROPOSED: they get a browser test when they are built. */
export const PROPOSED_SCENARIOS = {
  signout: [
    s('Handing the phone back after checking', 'a parent is signed in', 'they sign out and the child taps the parent area', 'it asks for an email and a code, and shows nothing about the child'),
    s('Signing out with no internet', 'the phone is offline', 'the parent signs out', 'they are signed out at once, and are told that signing in again needs internet'),
    s('Tapped by mistake', 'the parent meant to press something else', 'they tap Cancel', 'nothing changes and they are still signed in'),
    s('Play not yet sent', 'the child has played offline', 'the parent signs out before it has been sent', 'it is still sent to the same child when the internet returns'),
    s('A new child', 'nobody has ever signed in on this phone', 'the child opens any screen', 'there is no Sign out button anywhere'),
  ],
};
