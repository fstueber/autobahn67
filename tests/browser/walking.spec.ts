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

test('the parked harbour car stays off and secured after reloading on foot', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('autobahn-unlimited.mobile.v1',
      JSON.stringify({ quality: 'low', mirrorQuality: 'off' }));
  });
  await page.goto('/');
  await expect(page.locator('#start')).toBeEnabled();
  await page.locator('#vehicle-kind').selectOption('car-harbour');
  await page.locator('#start').click();
  await page.keyboard.press('Digit1');
  await page.keyboard.down('KeyS');
  try {
    await page.keyboard.press('KeyI');
    await page.keyboard.press('KeyB');
  } finally { await page.keyboard.up('KeyS'); }
  await expect(page.locator('#ignition')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#parking-brake')).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('KeyF');
  await expect(page.locator('#walk-ui')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.locator('#walk-save').click();
  await expect(page.locator('#walk-save-status')).toHaveText('Game saved in this browser.');
  await page.reload();
  await page.locator('#continue-game').click();
  await expect(page.locator('#walk-ui')).toBeVisible();
  await page.locator('#enter-car').click();
  await expect(page.locator('#select-p')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#ignition')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#parking-brake')).toHaveAttribute('aria-pressed', 'true');
});
