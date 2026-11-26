import { test, expect } from '@playwright/test';

test('initializes, accelerates, pauses, resumes and resets', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await page.getByRole('button', { name: /Start driving/ }).click();
  await expect(page.locator('#view canvas')).toBeVisible();
  await expect(page.locator('#overlay')).toBeHidden();
  await page.keyboard.down('ArrowUp');
  try { await expect.poll(async () => Number(await page.locator('#speed').textContent()), { timeout: 15000 }).toBeGreaterThan(12); }
  finally { await page.keyboard.up('ArrowUp'); }
  await page.getByRole('button', { name: 'Pause game' }).click();
  const speed = await page.locator('#speed').textContent();
  await page.waitForTimeout(400);
  await expect(page.locator('#speed')).toHaveText(speed!);
  await page.getByRole('button', { name: 'Resume drive' }).click();
  await page.getByRole('button', { name: 'Return to road' }).click();
  await expect(page.locator('#speed')).toHaveText('0');
  expect(errors).toEqual([]);
});

test('touch steering and accelerator can be held simultaneously', async ({ page, context }, info) => {
  test.skip(info.project.name !== 'mobile-chromium', 'Requires a mobile Chromium touch context.');
  await page.goto('/');
  await page.getByRole('button', { name: /Start driving/ }).tap();
  const wheel = (await page.locator('#wheel').boundingBox())!;
  const gas = (await page.locator('#gas').boundingBox())!;
  const cdp = await context.newCDPSession(page);
  const w = { x: wheel.x + wheel.width * .35, y: Math.min(wheel.y + wheel.height * .35, 380), id: 1 };
  const g = { x: gas.x + gas.width / 2, y: gas.y + gas.height / 2, id: 2 };
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [w] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [w, g] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...w, x: w.x + 24 }, g] });
  try {
    await expect(page.locator('#wheel')).toHaveClass(/held/);
    await expect(page.locator('#gas')).toHaveClass(/held/);
    await expect.poll(async () => Number(await page.locator('#speed').textContent()), { timeout: 15000 }).toBeGreaterThan(5);
  } finally { await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
  await expect(page.locator('#gas')).not.toHaveClass(/held/);
  await expect(page.locator('#wheel')).not.toHaveClass(/held/);
});

// Tests the actual CSS/HTML hit targets independently of WebGL or WASM initialization.
test('cockpit controls remain reachable on compact mobile viewports', async ({ page }) => {
  const { readFile } = await import('node:fs/promises');
  const html = await readFile(new URL('../../index.html', import.meta.url), 'utf8');
  const css = await readFile(new URL('../../src/styles.css', import.meta.url), 'utf8');
  await page.setContent(html.replace('<link rel="stylesheet" href="/src/styles.css" />', `<style>${css}</style>`)
    .replace('<script type="module" src="/src/main.ts"></script>', ''));
  await page.locator('#overlay').evaluate(el => { (el as HTMLElement).hidden = true; });
  for (const [width, height] of [[874, 402], [667, 375], [390, 844], [320, 568]]) {
    await page.setViewportSize({ width, height });
    const result = await page.evaluate(() => {
      return ['wheel', 'gas', 'brake', 'reset', 'pause'].map(id => {
        const element = document.getElementById(id)!;
        const r = element.getBoundingClientRect();
        const visibleHeight = Math.min(r.bottom, innerHeight) - Math.max(r.top, 0);
        const x = r.left + r.width / 2, y = Math.max(r.top, 0) + visibleHeight / 2;
        return { id, hit: document.elementFromPoint(x, y)?.closest(`#${id}`)?.id, width: r.width, visibleHeight };
      });
    });
    for (const control of result) {
      expect(control.hit, `${width}x${height} ${control.id}`).toBe(control.id);
      expect(control.width).toBeGreaterThanOrEqual(44);
      expect(control.visibleHeight).toBeGreaterThanOrEqual(44);
    }
  }
});

test('mobile settings persist, fixed quality is reflected in the HUD, rotation pauses', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#start')).toBeEnabled();
  await page.locator('#settings summary').click();
  await page.locator('#sensitivity').selectOption('gentle');
  await page.locator('#quality').selectOption('low');
  await page.locator('#show-fps').check();
  await expect(page.locator('#performance')).toHaveText(/65% scale/);
  await page.reload();
  await expect(page.locator('#start')).toBeEnabled();
  await page.locator('#settings summary').click();
  await expect(page.locator('#sensitivity')).toHaveValue('gentle');
  await expect(page.locator('#quality')).toHaveValue('low');
  await expect(page.locator('#show-fps')).toBeChecked();
  await expect(page.locator('#touch-mode')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#start').click();
  await expect(page.locator('#overlay')).toBeHidden();
  const current = page.viewportSize()!;
  await page.setViewportSize({ width: current.height, height: current.width });
  await expect(page.locator('#overlay')).toBeVisible();
  await expect(page.locator('#menu-text')).toContainText('orientation changed');
  await expect(page.locator('#start')).toHaveText('Resume drive');
});

test('interrupted controls release immediately and driving resumes explicitly', async ({ page }) => {
  await page.goto('/'); await page.locator('#start').click();
  await page.keyboard.down('ArrowUp');
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await expect(page.locator('#overlay')).toBeVisible();
  const speed = await page.locator('#speed').textContent();
  await page.waitForTimeout(300);
  await expect(page.locator('#speed')).toHaveText(speed!);
  await page.keyboard.up('ArrowUp');
  await page.locator('#start').click();
  await expect(page.locator('#overlay')).toBeHidden();
});

// Settings can be scrolled on small landscape phones without starting the 3D engine.
test('mobile settings remain reachable on compact screens', async ({ page }) => {
  const { readFile } = await import('node:fs/promises');
  const html = await readFile(new URL('../../index.html', import.meta.url), 'utf8');
  const css = await readFile(new URL('../../src/styles.css', import.meta.url), 'utf8');
  await page.setContent(html.replace('<link rel="stylesheet" href="/src/styles.css" />', `<style>${css}</style>`)
    .replace('<script type="module" src="/src/main.ts"></script>', ''));
  await page.locator('#settings').evaluate(el => { (el as HTMLDetailsElement).open = true; });
  for (const [width, height] of [[874, 402], [667, 375], [390, 844], [320, 568], [568, 320]]) {
    await page.setViewportSize({ width, height });
    for (const id of ['start', 'touch-mode', 'tilt-mode', 'sensitivity', 'quality', 'show-fps', 'calibrate', 'fullscreen']) {
      const control = page.locator(`#${id}`);
      await control.scrollIntoViewIfNeeded();
      const hit = await control.evaluate(el => {
        const r = el.getBoundingClientRect();
        return { height: r.height, target: document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest(`#${el.id}`)?.id };
      });
      expect(hit.target, `${width}x${height} ${id}`).toBe(id);
      if (id !== 'show-fps') expect(hit.height).toBeGreaterThanOrEqual(44);
    }
  }
});
