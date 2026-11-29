import { test, expect } from '@playwright/test';

test('weather settings persist independently, update cockpit and keep the simulation paused', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => {
    localStorage.setItem('autobahn-unlimited.mobile.v1', JSON.stringify({ quality:'low', mirrorQuality:'off' }));
  });
  await page.goto('/');
  await expect(page.locator('#start')).toHaveText(/Start driving/);
  await page.locator('#start').click();
  await page.locator('#more').click();
  await page.locator('#pause').click();
  await expect(page.locator('#overlay')).toBeVisible();
  await expect(page.locator('#daylight')).toHaveValue('day');
  await expect(page.locator('#precipitation')).toHaveValue('clear');
  await page.locator('#daylight').selectOption('night');
  await page.locator('#precipitation').selectOption('rain');
  await expect(page.locator('#weather-help')).toContainText('reduced grip');
  await expect(page.locator('#weather-status')).toHaveText('Darkness · Rain · wet road');
  await expect(page.locator('#overlay')).toBeVisible();
  await page.reload();
  await expect(page.locator('#start')).toHaveText(/Start driving/);
  await page.locator('#start').click();
  await page.locator('#more').click();
  await expect(page.locator('#weather-status')).toBeVisible();
  await page.locator('#pause').click();
  await expect(page.locator('#daylight')).toHaveValue('night');
  await expect(page.locator('#precipitation')).toHaveValue('rain');
  await page.locator('#precipitation').selectOption('clear');
  await expect(page.locator('#weather-status')).toHaveText('Darkness · Clear · dry road');
  await page.locator('#daylight').selectOption('day');
  await expect(page.locator('#weather-status')).toHaveJSProperty('hidden', true);
  expect(errors).toEqual([]);
});

test('windscreen wipers cycle by pointer or keyboard and freeze during pause', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('autobahn-unlimited.weather.v1', JSON.stringify({ daylight:'day', precipitation:'rain' }));
    localStorage.setItem('autobahn-unlimited.mobile.v1', JSON.stringify({ quality:'low', mirrorQuality:'off' }));
  });
  await page.goto('/');
  await page.locator('#start').click();
  await expect(page.locator('#overlay')).toBeHidden();
  await page.locator('#more').click();
  await page.locator('#quick-panel-tab').click();
  const button = page.locator('#wipers'), glass = page.locator('#windscreen-effects');
  await expect(button).toHaveAttribute('data-mode','off');
  await expect(glass).toBeVisible();
  await button.click(); await expect(button).toHaveAttribute('data-mode','intermittent');
  await page.keyboard.press('KeyV'); await expect(button).toHaveAttribute('data-mode','slow');
  await page.keyboard.press('KeyV'); await expect(button).toHaveAttribute('data-mode','fast');
  await page.keyboard.press('Escape'); await expect(page.locator('#overlay')).toBeVisible();
  const frozen = await glass.evaluate(el => (el as HTMLCanvasElement).toDataURL());
  await page.waitForTimeout(300);
  expect(await glass.evaluate(el => (el as HTMLCanvasElement).toDataURL())).toBe(frozen);
  await page.locator('#start').click();
  await page.keyboard.press('KeyV'); await expect(button).toHaveAttribute('data-mode','off');
});

test('automatic time advances in active simulation, freezes while paused and persists', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('autobahn-unlimited.mobile.v1', JSON.stringify({ quality:'low', mirrorQuality:'off' }));
  });
  await page.goto('/');
  await expect(page.locator('#start')).toHaveText(/Start driving/);
  await page.locator('#settings summary').click();
  await page.locator('#daylight').selectOption('cycle');
  await page.locator('#clock-time').fill('17:59');
  await page.locator('#clock-rate').selectOption('120');
  await page.locator('#precipitation').selectOption('rain');
  const status = page.locator('#weather-status');
  await expect(status).toHaveText('17:59 · Sunset · Rain · wet road');
  await page.locator('#start').click();
  await expect(status).not.toHaveText('17:59 · Sunset · Rain · wet road', { timeout:15000 });
  await page.keyboard.press('Escape');
  await expect(page.locator('#overlay')).toBeVisible();
  const frozen = await status.textContent();
  await page.waitForTimeout(1200);
  await expect(status).toHaveText(frozen!);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('autobahn-unlimited.clock.v1')!));
  expect(saved.automatic).toBe(true); expect(saved.rate).toBe(120); expect(saved.minute).toBeGreaterThan(1079);
  await page.reload();
  await expect(page.locator('#start')).toHaveText(/Start driving/);
  await expect(status).toHaveText(frozen!);
  await page.locator('#settings summary').click();
  await expect(page.locator('#daylight')).toHaveValue('cycle');
  await expect(page.locator('#clock-rate')).toHaveValue('120');
  await expect(page.locator('#precipitation')).toHaveValue('rain');
  await page.locator('#daylight').selectOption('night');
  await expect(page.locator('#clock-time')).toBeHidden();
  await expect(status).toHaveText('Darkness · Rain · wet road');
});


test('automatic weather advances gradually, freezes while paused and restores its episode', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('autobahn-unlimited.mobile.v1', JSON.stringify({ quality:'low', mirrorQuality:'off' }));
    if (!localStorage.getItem('autobahn-unlimited.dynamic-weather.v1')) {
      localStorage.setItem('autobahn-unlimited.weather.v1', JSON.stringify({ daylight:'day', precipitation:'auto' }));
      localStorage.setItem('autobahn-unlimited.dynamic-weather.v1', JSON.stringify({ intensity:0, wetness:0, target:0, remaining:.05, seed:2048 }));
    }
  });
  await page.goto('/');
  const status = page.locator('#weather-status');
  await expect(page.locator('#start')).toHaveText(/Start driving/);
  await expect(status).toHaveText('Daylight · Clear · dry road');
  await page.locator('#start').click();
  await expect.poll(async () => Number(await status.getAttribute('data-rain-intensity')), { timeout:15000 }).toBeGreaterThan(.02);
  await page.keyboard.press('Escape');
  await expect(page.locator('#overlay')).toBeVisible();
  const frozen = await status.getAttribute('data-rain-intensity');
  const wetness = await status.getAttribute('data-road-wetness');
  await page.waitForTimeout(500);
  await expect(status).toHaveAttribute('data-rain-intensity', frozen!);
  await expect(status).toHaveAttribute('data-road-wetness', wetness!);
  await page.reload();
  await expect(page.locator('#start')).toHaveText(/Start driving/);
  await expect(status).toHaveAttribute('data-rain-intensity', frozen!);
  await expect(status).toHaveAttribute('data-road-wetness', wetness!);
  await page.locator('#settings summary').click();
  await expect(page.locator('#precipitation')).toHaveValue('auto');
  await page.locator('#precipitation').selectOption('clear');
  await expect(status).toHaveAttribute('data-road-wetness','0.0000');
  await expect(status).toHaveJSProperty('hidden', true);
});


test('heavy rain can be selected independently and persists across reload', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('autobahn-unlimited.mobile.v1', JSON.stringify({ quality:'low', mirrorQuality:'off' }));
  });
  await page.goto('/');
  await expect(page.locator('#start')).toHaveText(/Start driving/);
  await page.locator('#settings summary').click();
  await page.locator('#precipitation').selectOption('heavy');
  await expect(page.locator('#weather-status')).toHaveText('Daylight · Heavy rain · wet road');
  await expect(page.locator('#weather-status')).toHaveAttribute('data-rain-intensity','1.0000');
  await expect(page.locator('#weather-help')).toContainText('traffic skids');
  await page.reload();
  await expect(page.locator('#start')).toHaveText(/Start driving/);
  await page.locator('#settings summary').click();
  await expect(page.locator('#precipitation')).toHaveValue('heavy');
  await page.locator('#precipitation').selectOption('rain');
  await expect(page.locator('#weather-status')).toHaveAttribute('data-rain-intensity','0.4500');
});
