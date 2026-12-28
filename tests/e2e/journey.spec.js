import { test, expect } from '@playwright/test';
import pg from 'pg';

const db = new pg.Pool({ connectionString: process.env.LEXIA_TEST_DB });
test.afterAll(() => db.end());
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('lexia_state_v2')));

async function startAsChild(page, name) {
  await page.goto('/');
  await page.locator('.lp-btn-primary').first().click();
  await page.locator('input').first().fill(name);
  await page.locator('.btn-primary').click();
  await page.locator('main button[aria-label], main button').filter({ has: page.locator('svg') }).first().click();
  await page.locator('.btn-primary').click();
  await page.locator('.btn-primary').click();
  await expect(page.locator('#nav-home')).toBeVisible();
}

/** Play n words of Sound It Out, trying pictures until the right one. */
async function playWords(page, n) {
  await page.locator('#nav-blend').click();
  for (let i = 0; i < n; i += 1) {
    const words = await page.locator('[data-word]').evaluateAll((b) => b.map((x) => x.dataset.word));
    for (const w of words) {
      if (await page.locator('.blend-next').isVisible()) break;
      await page.locator(`[data-word="${w}"]`).click();
    }
    await page.locator('.blend-next').click();
  }
}

test('a child plays with no account, goes offline, reloads, and keeps every star', async ({ page, context }) => {
  await startAsChild(page, 'Offline Ada');
  await playWords(page, 1);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();                          // now controlled by the worker
  const before = await saved(page);

  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('#nav-home')).toBeVisible();
  await playWords(page, 2);
  await page.locator('#nav-phonics').click();
  await page.locator('#tile-A').click();
  const after = await saved(page);
  expect(after.progress.words).toBe(before.progress.words + 2);
});

test('parent signs in, both consent, and progress reaches the server', async ({ page, context }) => {
  const email = `e2e-${Date.now()}@test.local`;
  await startAsChild(page, 'Amina');
  await page.locator('.top-bar-parents').click();
  await page.locator('input[type=email]').fill(email);
  await page.locator('input[type=email]').press('Enter');
  const boxes = page.locator('input[inputmode=numeric]');
  await expect(boxes.first()).toBeVisible();
  for (let i = 0; i < await boxes.count(); i += 1) await boxes.nth(i).fill('1');

  // Nothing about the child may be on the server before both have agreed.
  await expect(page.locator('.consent-check input')).toBeVisible();
  const children = async () => (await db.query(
    `select g.student_id id, p.words from guardianships g join profiles a on a.id = g.profile_id
       join progress p on p.student_id = g.student_id where a.email = $1`, [email])).rows;
  expect(await children()).toHaveLength(0);
  await page.locator('.consent-check input').check();
  await page.locator('.consent-card .btn-primary').click();
  await page.locator('.consent-card .btn-primary').last().click();
  await expect.poll(async () => (await children()).length).toBe(1);
  await expect.poll(async () => (await saved(page)).deviceToken).toBeTruthy();

  // Play offline; it must arrive when the connection comes back.
  await page.locator('.focus-back button, [aria-label="Go back"]').first().click();
  await context.setOffline(true);
  await playWords(page, 3);
  expect((await children())[0].words).toBe(0);
  await context.setOffline(false);
  await expect.poll(async () => (await children())[0].words, { timeout: 15_000 }).toBe(3);
  await expect.poll(async () => (await saved(page)).outbox.length).toBe(0);
  expect((await saved(page)).progress.words).toBe(3);

  // A reload mid-everything does not make a second child.
  await page.reload();
  await expect(page.locator('#nav-home')).toBeVisible();
  expect(await children()).toHaveLength(1);
});

test('the first page is small enough for a weak connection', async ({ page }) => {
  await page.goto('/', { waitUntil: 'load' });
  const { kb, fcp } = await page.evaluate(() => ({
    kb: performance.getEntriesByType('resource')
      .filter((r) => /\.(js|css)$/.test(new URL(r.name).pathname) && !/registerSW|AppRoot/.test(r.name))
      .reduce((n, r) => n + r.encodedBodySize, 0) / 1024,
    fcp: performance.getEntriesByName('first-contentful-paint')[0]?.startTime,
  }));
  console.log(`first load: ${kb.toFixed(0)} KB of code, first paint ${Math.round(fcp)} ms`);
  expect(kb).toBeLessThan(200);
});
