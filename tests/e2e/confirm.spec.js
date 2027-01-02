import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import pg from 'pg';
import { openAs, saved, signInAsParent } from './helpers.js';

const db = new pg.Pool({ connectionString: process.env.LEXIA_TEST_DB });
test.afterAll(() => db.end());
const newEmail = () => `ask-${Date.now()}-${Math.random().toString(16).slice(2)}@test.local`;
const button = (page, name) => page.getByRole('button', typeof name === 'string' ? { name, exact: true } : { name });
const dialog = (page) => page.getByRole('alertdialog');
const DELETE = /^Delete Amina's data from/;
const childrenOf = async (email) => (await db.query(
  `select s.id from guardianships g join profiles a on a.id = g.profile_id
     join students s on s.id = g.student_id where a.email = $1`, [email])).rows.length;
const stars = (n) => ({ progress: { stars: n, _phonemes: n / 2 } });
async function shareWithSchool(page) {
  await db.query(`insert into consents (student_id, profile_id, purpose, wording_version)
    select student_id, profile_id, 'school_share', wording_version from consents where student_id = $1 and purpose = 'progress_sync'`,
  [(await saved(page)).studentId]);
  await page.reload();
  await page.locator('.top-bar-parents').click();
}

test('One wrong tap deletes nothing', async ({ page }) => {
  const email = newEmail();
  await openAs(page, 'Amina', stars(10));
  await signInAsParent(page, email);
  await shareWithSchool(page);
  const before = await saved(page);
  const calls = [];
  page.on('request', (r) => { if (/withdraw_consent|delete_/.test(r.url())) calls.push(r.url()); });
  for (const name of ['Reset progress', /^Stop sharing with/, DELETE]) {
    await button(page, name).click();
    await expect(dialog(page)).toBeVisible();
    await button(page, 'Cancel').click();
    await expect(dialog(page)).toHaveCount(0);
  }
  expect(calls).toEqual([]);
  expect((await saved(page)).progress).toEqual(before.progress);
  expect(await childrenOf(email)).toBe(1);

  // And yes does what it says.
  await button(page, /^Stop sharing with/).click();
  await button(page, 'Yes, stop').click();
  await expect(page.getByText('The school can no longer see this.')).toBeVisible();
  await button(page, 'Reset progress').click();
  await button(page, 'Yes, reset').click();
  await expect(page.locator('.lp-btn-primary, .onb-title, input').first()).toBeVisible();
  expect(await childrenOf(email)).toBe(0);
  expect((await saved(page)).user.name).toBe('');
});

test('Deleting with no internet', async ({ page, context }) => {
  const email = newEmail();
  await openAs(page, 'Amina', stars(10));
  await signInAsParent(page, email);
  await context.setOffline(true);
  for (const [name, yes] of [['Reset progress', 'Yes, reset'], [DELETE, 'Yes, delete']]) {
    await button(page, name).click();
    await button(page, yes).click();
    await expect(dialog(page).getByRole('alert')).toContainText(/internet/);
    await button(page, 'Cancel').click();
  }
  expect((await saved(page)).user.name).toBe('Amina');
  expect((await saved(page)).studentId).toBeTruthy();
  expect(await childrenOf(email)).toBe(1);
});

test('The connection drops while deleting', async ({ page }) => {
  const email = newEmail();
  await openAs(page, 'Amina', stars(10));
  await signInAsParent(page, email);
  await page.route('**/rpc/withdraw_consent', (r) => r.abort());
  await button(page, DELETE).click();
  await button(page, 'Yes, delete').click();
  await expect(dialog(page).getByRole('alert')).toContainText('That did not work');
  await expect(page.getByText(/^Deleted/)).toHaveCount(0);
  await page.unroute('**/rpc/withdraw_consent');
  await button(page, 'Yes, delete').click();
  await expect(page.getByText("Deleted. Amina's stars are still on this phone.")).toBeInViewport();
  expect(await childrenOf(email)).toBe(0);
  expect((await saved(page)).user.name).toBe('Amina');
});

test('a reset answered too late does not wipe the phone', async ({ page }) => {
  test.setTimeout(60_000);
  await openAs(page, 'Amina', { progress: { words: 2, stars: 10 } });
  await signInAsParent(page, newEmail());
  let release;
  const held = new Promise((ok) => { release = ok; });
  await page.route('**/rpc/withdraw_consent', async (r) => { await held; await r.continue(); });
  await button(page, 'Reset progress').click();
  await button(page, 'Yes, reset').click();
  await expect(dialog(page).getByRole('alert')).toContainText('That did not work', { timeout: 25_000 });
  await button(page, 'Cancel').click();
  release();
  await expect.poll(async () => (await saved(page)).studentId).toBeNull();
  expect((await saved(page)).user.name).toBe('Amina');
  expect((await saved(page)).progress.stars).toBe(10);
});

test('Tapping yes twice', async ({ page }) => {
  await openAs(page, 'Amina');
  await signInAsParent(page, newEmail());
  let calls = 0;
  await page.route('**/rpc/withdraw_consent', async (r) => {
    if (r.request().method() === 'POST') calls += 1;
    await new Promise((ok) => { setTimeout(ok, 800); });
    await r.continue();
  });
  await button(page, DELETE).click();
  await button(page, 'Yes, delete').evaluate((b) => { b.click(); b.click(); b.click(); });
  await expect(page.getByText(/^Deleted\./)).toBeVisible();
  expect(calls).toBe(1);
});

test('A sticker tapped by mistake', async ({ page }) => {
  await openAs(page, 'Amina', stars(30));
  await page.locator('#nav-home').click();
  await button(page, /^Sticker Book/).click();
  await button(page, /Unlock · 25/).click();
  await expect(dialog(page)).toContainText('You have 30 stars. You will have 5 left.');
  await button(page, 'Not now').click();
  const { progress } = await saved(page);
  expect(progress.stars).toBe(30);
  expect(progress.unlockedStickers).toEqual([]);
});

test('Unlocking with no internet', async ({ page, context }) => {
  await openAs(page, 'Amina', stars(30));
  await signInAsParent(page, newEmail());
  const { studentId } = await saved(page);
  await page.locator('#nav-home').click();
  await context.setOffline(true);
  await button(page, /^Sticker Book/).click();
  await button(page, /Unlock · 25/).click();
  await button(page, 'Yes, unlock').click();
  await expect(page.getByText('African Grey Parrot')).toBeVisible();
  const { progress } = await saved(page);
  expect(progress.unlockedStickers).toEqual(['grey_parrot']);
  expect(progress.stars).toBe(5);
  await context.setOffline(false);
  await expect.poll(async () => (await db.query(
    "select count(*)::int n from activity_events where student_id = $1 and kind = 'sticker_unlocked'", [studentId])).rows[0].n,
  { timeout: 15_000 }).toBe(1);
});

test('A new child', async ({ page }) => {
  await openAs(page, 'Junior');
  await button(page, /^Sticker Book/).click();
  await page.getByText('15 more to go').click();
  await expect(dialog(page)).toHaveCount(0);
  await expect(button(page, /^Unlock/)).toHaveCount(0);
});

test('the windows fit the smallest phone in French, and work with a screen reader', async ({ page }) => {
  await openAs(page, 'Marie-Antoinette Ngo Bassong Tchakounte');
  await signInAsParent(page, newEmail());
  await shareWithSchool(page);
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('lexia_state_v2'));
    localStorage.setItem('lexia_state_v2', JSON.stringify({ ...s, lang: 'fr' }));
  });
  await page.setViewportSize({ width: 320, height: 568 });
  await page.reload();
  await page.locator('.top-bar-parents').click();
  for (const name of [/^Réinitialiser/, /^Arrêter le partage/, /^Supprimer les données/, 'Se déconnecter']) {
    await button(page, name).click();
    await expect(dialog(page)).toBeVisible();
    await page.waitForTimeout(400);
    const cut = await page.evaluate(() => [document.documentElement, ...document.querySelectorAll('.confirm-window, .confirm-window .btn, .your-data-btn')]
      .filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.className || e.tagName));
    expect(cut, String(name)).toEqual([]);
    const { violations } = await new AxeBuilder({ page }).include('.confirm-window').analyze();
    expect(violations.filter((v) => ['serious', 'critical'].includes(v.impact)).map((v) => `${v.id} ${v.nodes[0].target}`), String(name)).toEqual([]);
    await page.keyboard.press('Escape');
    await expect(dialog(page)).toHaveCount(0);
  }
});
