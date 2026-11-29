import { test, expect } from '@playwright/test';

test('walking mode cannot be activated from the motorway, even in Park with the engine off', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('autobahn-unlimited.mobile.v1', JSON.stringify({ quality:'low', mirrorQuality:'off' })));
  await page.goto('/');
  await expect(page.locator('#start')).toHaveText(/Start driving/);
  await page.locator('#start').click();
  await page.keyboard.press('Digit1');
  await page.keyboard.down('KeyS');
  try { await page.keyboard.press('KeyI'); } finally { await page.keyboard.up('KeyS'); }
  await page.locator('#more').click();
  await expect(page.locator('#exit-car')).toBeHidden();
  await page.keyboard.press('KeyF');
  await expect(page.locator('#walk-ui')).toBeHidden();
  await expect(page.locator('.cockpit')).toBeVisible();
  await expect(page.locator('#walk-paused')).toBeHidden();
});
