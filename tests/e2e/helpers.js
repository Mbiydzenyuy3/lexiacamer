import { expect } from '@playwright/test';

export const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('lexia_state_v2')));

/** Open the app as a child who already has a name, with this saved state. */
export async function openAs(page, name, state = {}) {
  await page.addInitScript(([n, s]) => {
    if (localStorage.getItem('lexia_state_v2')) return;      // keep it on reload
    localStorage.setItem('lexia_tester', '{}');
    localStorage.setItem('lexia_state_v2', JSON.stringify({ user: { name: n, avatar: 'lion' }, ...s }));
  }, [name, state]);
  await page.goto('/');
  await expect(page.locator('#nav-home')).toBeVisible();
}

export const progressMissing = (missedPhonemes) => ({ progress: { missedPhonemes } });

/** Sign in as a new parent of the child on this phone; both agree. */
export async function signInAsParent(page, email) {
  await page.locator('.top-bar-parents').click();
  await page.locator('input[type=email]').fill(email);
  await page.locator('input[type=email]').press('Enter');
  const boxes = page.locator('input[inputmode=numeric]');
  await expect(boxes.first()).toBeVisible();
  for (let i = 0; i < await boxes.count(); i += 1) await boxes.nth(i).fill('1');
  await page.locator('.consent-check input').check();
  await page.locator('.consent-card .btn-primary').click();
  await page.locator('.consent-card .btn-primary').last().click();
  await expect.poll(async () => (await saved(page)).deviceToken).toBeTruthy();
  // The details forms have their own tests; go straight to the dashboard.
  await page.locator('[aria-label="Go back"]').first().click();
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('lexia_state_v2'));
    localStorage.setItem('lexia_state_v2', JSON.stringify({ ...s, onboardedAt: new Date().toISOString() }));
  });
  await page.reload();
  await page.locator('.top-bar-parents').click();
  await expect(page.getByRole('button', { name: 'Sign out', exact: true })).toBeVisible();
}
