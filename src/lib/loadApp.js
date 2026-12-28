/**
 * Download the app itself, patiently.
 *
 * On a first visit the app is still coming down when someone presses Start. If
 * the connection dropped at that moment, one failed request used to end on the
 * "Something went wrong" screen for good. Now the loading screen stays up and
 * this keeps trying.
 *
 * If the site answers but the file still will not load, the page is from
 * before a new release (its files are gone) or the browser remembered the
 * failure. A fresh page fixes both, once.
 */
const RELOADED = 'lexia_reloaded_for_app';
const MAX_WAIT_MS = 15_000;

const siteAnswers = async () => {
  try { return (await fetch('/index.html', { cache: 'no-store' })).ok; } catch { return false; }
};
const pause = (ms) => new Promise((done) => {
  const go = () => { clearTimeout(timer); window.removeEventListener('online', go); done(); };
  const timer = setTimeout(go, ms);
  window.addEventListener('online', go);
});

export async function loadWithRetry(load, {
  reachable = siteAnswers, wait = pause, reload = () => window.location.reload(),
} = {}) {
  let failedWhileOnline = 0;
  for (let i = 0; ; i += 1) {
    try {
      const app = await load();
      try { sessionStorage.removeItem(RELOADED); } catch { /* blocked */ }
      return app;
    } catch (error) {
      const online = await reachable();
      if (online) failedWhileOnline += 1;
      if (failedWhileOnline >= 2) {
        let already = true;            // no storage: never risk a reload loop
        try { already = Boolean(sessionStorage.getItem(RELOADED)); sessionStorage.setItem(RELOADED, '1'); } catch { /* blocked */ }
        if (already) throw error;
        reload();
        return new Promise(() => {});  // the page is going away
      }
      // Back online: find out quickly whether this page can still recover.
      await wait(online ? 1000 : Math.min(1000 * 2 ** i, MAX_WAIT_MS));
    }
  }
}
