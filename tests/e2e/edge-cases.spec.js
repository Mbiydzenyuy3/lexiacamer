import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { openAs, saved, progressMissing } from './helpers.js';

/** Collects anything the app throws, so "it did not crash" is checked. */
function watch(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}
const crashed = (page) => page.getByText("Oops! Let's try that again");

test.describe('weak connection on the first visit', () => {
  test.use({ serviceWorkers: 'block' });
  test('The connection drops as Start is pressed', async ({ page }) => {
    let down = true;
    await page.route(/AppRoot|index\.html/, (r) => (down ? r.abort() : r.continue()));
    await page.goto('/');
    await page.locator('.lp-btn-primary').first().click();
    await page.waitForTimeout(3000);
    await expect(crashed(page)).toHaveCount(0);
    down = false;
    await expect(page.getByText('What is your name?')).toBeVisible({ timeout: 20_000 });
  });
});

test.describe('storage', () => {
  test('a browser that blocks storage can still play', async ({ page }) => {
    const errors = watch(page);
    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('denied', 'SecurityError'); } });
    });
    await page.goto('/');
    await page.locator('.lp-btn-primary').first().click();
    await page.locator('input').first().fill('Ada');
    for (let i = 0; i < 3; i += 1) await page.locator('.btn-primary').click();
    await page.locator('#nav-phonics').click();
    await page.locator('#tile-A').click();
    expect(errors).toEqual([]);
  });

  for (const [what, value] of [['not JSON', '{oops'], ['the wrong shape', '{"progress":5,"outbox":"x","user":null,"settings":[],"today":null}'], ['null', 'null']]) {
    test(`a saved state that is ${what} does not lock the child out`, async ({ page }) => {
      const errors = watch(page);
      await page.addInitScript((v) => {
        localStorage.setItem('lexia_tester', '{}'); localStorage.setItem('lexia_state_v2', v);
        localStorage.setItem('lexia_forge_state', v); localStorage.setItem('lexia_blend_state', v);
      }, value);
      await page.goto('/');
      await expect(page.getByText('What is your name?')).toBeVisible();
      await page.locator('input').first().fill('Ada');
      for (let i = 0; i < 3; i += 1) await page.locator('.btn-primary').click();
      for (const id of ['forge', 'blend', 'phonics', 'home']) await page.locator(`#nav-${id}`).click();
      await page.getByRole('button', { name: /^Today's 5 minutes/ }).click();
      await expect(crashed(page)).toHaveCount(0);
      expect(errors).toEqual([]);
    });
  }
});

test('Tapping everything, very fast', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = watch(page);
  await openAs(page, 'Junior', progressMissing({ TH: 3 }));
  await page.evaluate(() => {
    // A fixed seed: a failure here can be replayed.
    let seed = 7;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    window.alert = () => {};
    window.monkey = new Promise((done) => {
      let n = 0;
      const go = () => {
        for (let k = 0; k < 4; k += 1) {
          const all = [...document.querySelectorAll('button:not(:disabled)')].filter((b) => b.offsetParent);
          all[Math.floor(rnd() * all.length)]?.click();
        }
        n += 1;
        if (n < 700) setTimeout(go, 15); else done();
      };
      go();
    });
  });
  await page.evaluate(() => window.monkey);
  await expect(crashed(page)).toHaveCount(0);
  expect(errors).toEqual([]);
  const { progress } = await saved(page);
  expect(progress.stars).toBeGreaterThanOrEqual(0);
  expect(Number.isFinite(progress.words)).toBe(true);
});

test('nothing on screen is cut off on the smallest phones, sideways, or in French', async ({ page }) => {
  await openAs(page, 'Marie-Antoinette Ngo Bassong Tchakounte', { lang: 'fr' });
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Salut');
  for (const size of [{ width: 320, height: 568 }, { width: 640, height: 360 }]) {
    await page.setViewportSize(size);
    for (const id of ['home', 'phonics', 'blend', 'forge']) {
      await page.locator(`#nav-${id}`).click();
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(wide, `${id} at ${size.width}`).toBeLessThanOrEqual(0);
    }
  }
});

test('screen readers and keyboards: no serious problem on any child screen', async ({ page }) => {
  await openAs(page, 'Amina', progressMissing({ TH: 3 }));
  const found = [];
  for (const go of [() => {}, ...['phonics', 'blend', 'forge'].map((id) => () => page.locator(`#nav-${id}`).click()),
    () => page.locator('.top-bar-settings').click()]) {
    await go();
    await page.waitForTimeout(600);
    // Two rules are left out on purpose, both known and written down in
    // docs/ARCHITECTURE_REVIEW.md: colour contrast (needs a design decision)
    // and names that differ from the text (the logo draws the L as a picture).
    const { violations } = await new AxeBuilder({ page }).disableRules(['color-contrast', 'label-content-name-mismatch']).analyze();
    const where = await page.locator('main h1, main h2').first().innerText();
    for (const v of violations) if (['serious', 'critical'].includes(v.impact)) found.push(`${where}: ${v.id} (${v.nodes.length}) ${v.nodes[0].target} ${v.nodes[0].any[0]?.message || ''}`);
  }
  expect(found).toEqual([]);
});
