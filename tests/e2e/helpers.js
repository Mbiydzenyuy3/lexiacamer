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
