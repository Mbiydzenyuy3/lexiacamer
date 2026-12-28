import { test, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { openAs, saved, progressMissing } from './helpers.js';

const db = new pg.Pool({ connectionString: process.env.LEXIA_TEST_DB });
test.afterAll(() => db.end());

/** Which sound clip plays is the only way to know what the child is hearing. */
async function listen(page) {
  await page.addInitScript(() => {
    window.heard = [];
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function record() {
      window.heard.push(this.src.split('/').pop().replace('.mp3', '').toUpperCase());
      return play.call(this);
    };
  });
}
const heard = (page) => page.evaluate(() => window.heard);
const open = (page) => page.getByRole('button', { name: /^Today's 5 minutes/ }).click();
const tile = (page, letter) => page.locator('.today .blend-tile', { hasText: new RegExp(`^${letter}$`) });

async function practise(page, sounds) {
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  for (const [i, sound] of sounds.entries()) {
    await expect(page.getByText(`Sound ${i + 1} of 3`)).toBeVisible();
    await tile(page, sound).click();
  }
  await expect(page.getByText("That's today done!")).toBeVisible();
}

test('Practising hard sounds', async ({ page }) => {
  await listen(page);
  await openAs(page, 'Amina', progressMissing({ TH: 6, A: 3, NG: 2, B: 1 }));
  await open(page);
  await expect(page.getByText('picked for Amina')).toBeVisible();
  await practise(page, ['TH', 'A', 'NG']);
  expect(await heard(page)).toEqual(['TH', 'A', 'NG']);
  await page.getByRole('button', { name: 'Done', exact: true }).click();
  await expect(page.getByText('Done for today')).toBeVisible();
});

test('A wrong answer', async ({ page }) => {
  await listen(page);
  await openAs(page, 'Amina', progressMissing({ TH: 6 }));
  await open(page);
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await expect.poll(() => heard(page)).toEqual(['TH']);
  const before = await page.locator('main').innerText();
  await page.locator('.today .blend-tile').filter({ hasNotText: /^TH$/ }).first().click();
  await expect.poll(() => heard(page)).toEqual(['TH', 'TH']);
  expect(await page.locator('main').innerText()).toBe(before);
});

test('No internet', async ({ page, context }) => {
  // A phone already linked to a parent's account.
  const [parent, child, token] = [randomUUID(), randomUUID(), randomUUID() + randomUUID()];
  await db.query('insert into auth.users (id, email) values ($1, $2)', [parent, `${parent}@test.local`]);
  await db.query("insert into students (id, display_name) values ($1, 'Amina')", [child]);
  await db.query('insert into guardianships (student_id, profile_id) values ($1, $2)', [child, parent]);
  await db.query("insert into device_grants (token_hash, student_id, issued_by) values (encode(extensions.digest($1, 'sha256'), 'hex'), $2, $3)", [token, child, parent]);
  const arrived = async () => (await db.query(
    "select payload->>'letter' l from activity_events where student_id = $1 order by occurred_at", [child])).rows.map((r) => r.l);

  await openAs(page, 'Amina', { ...progressMissing({ TH: 6, A: 3, NG: 2 }), studentId: child, deviceToken: token });
  await context.setOffline(true);
  await open(page);
  await practise(page, ['TH', 'A', 'NG']);
  await page.getByRole('button', { name: 'Done', exact: true }).click();
  await expect(page.getByText('Done for today')).toBeVisible();
  expect(await arrived()).toEqual([]);

  await context.setOffline(false);
  await expect.poll(arrived, { timeout: 15_000 }).toEqual(['TH', 'A', 'NG']);
  await page.reload();
  await expect(page.getByText('Done for today')).toBeVisible();
  expect((await saved(page)).progress.stars).toBe(6);
});

test('A new child', async ({ page }) => {
  await openAs(page, 'Junior');
  await open(page);
  await practise(page, ['S', 'A', 'T']);
});
