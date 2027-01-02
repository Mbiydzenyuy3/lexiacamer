import { test, expect } from '@playwright/test';
import pg from 'pg';
import { openAs, signInAsParent } from './helpers.js';

const db = new pg.Pool({ connectionString: process.env.LEXIA_TEST_DB });
test.afterAll(() => db.end());
const newEmail = () => `out-${Date.now()}-${Math.random().toString(16).slice(2)}@test.local`;
const button = (page, name) => page.getByRole('button', { name, exact: true });
const dialog = (page) => page.getByRole('alertdialog');
const sessionKeys = (page) => page.evaluate(() => Object.keys(localStorage).filter((k) => k.endsWith('-auth-token')));
const words = async (email) => (await db.query(
  `select p.words from guardianships g join profiles a on a.id = g.profile_id
     join progress p on p.student_id = g.student_id where a.email = $1`, [email])).rows.map((r) => r.words);
async function signOut(page) {
  await button(page, 'Sign out').click();
  await button(page, 'Yes, sign out').click();
  await expect(page.getByText('You are signed out.')).toBeInViewport();
}
async function playOneWord(page) {
  await page.locator('#nav-blend').click();
  for (const w of await page.locator('[data-word]').evaluateAll((b) => b.map((x) => x.dataset.word))) {
    if (await page.locator('.blend-next').isVisible()) break;
    await page.locator(`[data-word="${w}"]`).click();
  }
  await expect(page.locator('.blend-next')).toBeVisible();
}

test('Handing the phone back after checking', async ({ page }) => {
  await openAs(page, 'Amina', { progress: { missedPhonemes: { TH: 4 } } });
  await signInAsParent(page, newEmail());
  await signOut(page);
  await expect(page.locator('#nav-home')).toBeVisible();
  for (const again of [false, true]) {
    if (again) await page.reload();
    await page.locator('.top-bar-parents').click();
    await expect(page.locator('input[type=email]')).toBeVisible();
    await expect(page.locator('main')).not.toContainText(/Amina|TH|Reset progress/);
    await page.locator('[aria-label="Go back"]').first().click();
  }
  expect(await sessionKeys(page)).toEqual([]);
});

test('Signing out with no internet', async ({ page, context }) => {
  await openAs(page, 'Amina');
  await signInAsParent(page, newEmail());
  // The hard case: offline for so long that the session has expired as well.
  await page.evaluate(() => {
    const k = Object.keys(localStorage).find((x) => x.endsWith('-auth-token'));
    localStorage.setItem(k, JSON.stringify({ ...JSON.parse(localStorage.getItem(k)), expires_at: 1 }));
  });
  await context.setOffline(true);
  await button(page, 'Sign out').click();
  await expect(dialog(page)).toContainText('signing in again needs internet');
  await button(page, 'Yes, sign out').click();
  await expect(page.getByText('You are signed out.')).toBeVisible({ timeout: 2000 });
  // Really out, now, and not only once the internet is back.
  expect(await sessionKeys(page)).toEqual([]);
  await page.locator('.top-bar-parents').click();
  await expect(page.locator('input[type=email]')).toBeVisible();
  await page.locator('[aria-label="Go back"]').first().click();
  // Coming back online must not bring the session back.
  await context.setOffline(false);
  await page.waitForTimeout(4000);
  expect(await sessionKeys(page)).toEqual([]);
  await page.locator('.top-bar-parents').click();
  await expect(page.locator('input[type=email]')).toBeVisible();
});

test('Tapped by mistake', async ({ page }) => {
  await openAs(page, 'Amina');
  await signInAsParent(page, newEmail());
  await button(page, 'Sign out').click();
  await button(page, 'Cancel').click();
  await expect(dialog(page)).toHaveCount(0);
  await expect(button(page, 'Sign out')).toBeVisible();
  expect(await sessionKeys(page)).toHaveLength(1);
});

test('Play not yet sent', async ({ page, context }) => {
  test.setTimeout(90_000);
  const email = newEmail();
  await openAs(page, 'Amina');
  await signInAsParent(page, email);
  await context.setOffline(true);
  await playOneWord(page);
  await page.locator('.top-bar-parents').click();
  await signOut(page);
  expect(await words(email)).toEqual([0]);
  await context.setOffline(false);
  await expect.poll(() => words(email), { timeout: 15_000 }).toEqual([1]);
  // And play after signing out goes on counting for the same child.
  // (The app looks for new play to send about every 30 seconds.)
  await playOneWord(page);
  await expect.poll(() => words(email), { timeout: 45_000 }).toEqual([2]);
});

test('A new child', async ({ page }) => {
  await openAs(page, 'Junior');
  for (const go of ['#nav-home', '#nav-phonics', '#nav-blend', '#nav-forge', '.top-bar-settings', '.top-bar-parents']) {
    await page.locator(go).click();
    await expect(page.getByRole('button', { name: /sign out/i })).toHaveCount(0);
  }
});

test('the class list goes with a teacher who signs out', async ({ page }) => {
  await openAs(page, 'Amina');
  await signInAsParent(page, newEmail());
  await page.evaluate(() => localStorage.setItem('lexia_roster_cache', '{"c1":{"rows":[{"display_name":"Pupil"}]}}'));
  await signOut(page);
  expect(await page.evaluate(() => localStorage.getItem('lexia_roster_cache'))).toBeNull();
});
