import { test, expect } from '@playwright/test';

/**
 * A cheap phone on a slow mobile connection: 400 kbit/s, 400 ms per round
 * trip, a processor four times slower than this one. The limits are what the
 * app does today plus some room, so a change that makes it slower is noticed.
 */
async function slowPhone(page) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 400, downloadThroughput: 50_000, uploadThroughput: 25_000 });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
}

test('on a slow phone and network', async ({ page }) => {
  test.setTimeout(120_000);
  await slowPhone(page);
  const t0 = Date.now();
  await page.goto('/', { waitUntil: 'commit' });
  await expect(page.locator('h1')).toBeVisible({ timeout: 60_000 });
  const readable = Date.now() - t0;
  await page.locator('.lp-btn-primary').first().click();
  await expect(page.locator('input').first()).toBeVisible({ timeout: 60_000 });
  const playable = Date.now() - t0;
  console.log(`slow phone, first visit: readable ${readable} ms, playable ${playable} ms`);

  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => page.evaluate(async () => (await Promise.all((await caches.keys()).map(async (k) => (await (await caches.open(k)).keys()).length))).reduce((a, b) => a + b, 0)), { timeout: 100_000 }).toBeGreaterThan(100);
  const t1 = Date.now();
  await page.reload({ waitUntil: 'commit' });
  await expect(page.locator('input').first()).toBeVisible({ timeout: 60_000 });
  const again = Date.now() - t1;
  console.log(`slow phone, every visit after: ${again} ms`);
  expect(readable).toBeLessThan(9_000);
  expect(playable).toBeLessThan(14_000);
  expect(again).toBeLessThan(5_000);
});
