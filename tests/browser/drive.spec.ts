import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';

// These scenarios exercise controls, not rendering quality. Use supported
// settings to avoid competing with several software-rendered mirror cameras
// on shared CI runners. Dedicated live mirror tests retain their defaults.
async function startControlScenario(page: Page): Promise<void> {
  await page.addInitScript(() => {
    localStorage.setItem('autobahn-unlimited.mobile.v1', JSON.stringify({
      sensitivity: 'normal', quality: 'low', mirrorQuality: 'off', showFps: false
    }));
  });
  await page.goto('/');
  await expect(page.locator('#start')).toHaveText(/Start driving/);
  await page.locator('#start').click();
  await expect(page.locator('#overlay')).toBeHidden();
}


// Verify the actual served production HTML rather than just the source fixture.
test('served production build contains the unified cockpit', async ({ request }) => {
  const response = await request.get('/');
  expect(response.ok()).toBe(true);
  const html = await response.text();
  for (const id of ['quick-panel-tab', 'service-panel-tab', 'dashboard-toggle']) {
    expect(html, `Missing ${id}: rebuild dist from the unified cockpit source`).toContain(`id="${id}"`);
  }
  expect(html).toContain('aria-label="Settings and pause"');
  expect(html.indexOf('id="reset"')).toBeGreaterThan(html.indexOf('id="overlay"'));
});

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
  await page.getByRole('button', { name: 'Settings and pause' }).click();
  const speed = await page.locator('#speed').textContent();
  await page.waitForTimeout(400);
  await expect(page.locator('#speed')).toHaveText(speed!);
  await page.getByRole('button', { name: 'Return to road' }).click();
  await page.getByRole('button', { name: 'Resume drive' }).click();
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
      return ['wheel', 'gas', 'brake', 'pause', 'dashboard-toggle', 'service-panel-tab'].map(id => {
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

// Running-game smoke test: traffic is populated even when the player is stopped.
test('traffic is populated at startup and remains bounded during driving', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await expect(page.locator('#start')).toBeEnabled();
  await page.locator('#settings summary').click();
  await page.locator('#show-fps').check();
  const trafficCount = async () => Number((await page.locator('#performance').textContent())?.match(/(\d+) vehicles/)?.[1] ?? 0);
  await expect.poll(trafficCount).toBeGreaterThan(12);
  expect(await trafficCount()).toBeLessThanOrEqual(48);
  await page.locator('#start').click();
  await page.keyboard.down('ArrowUp');
  try {
    await expect.poll(async () => Number(await page.locator('#speed').textContent()), { timeout: 15000 }).toBeGreaterThan(20);
    expect(await trafficCount()).toBeGreaterThan(12);
    expect(await trafficCount()).toBeLessThanOrEqual(48);
  } finally { await page.keyboard.up('ArrowUp'); }
  await page.getByRole('button', { name: 'Settings and pause' }).click();
  const count = await trafficCount();
  await page.waitForTimeout(300);
  expect(await trafficCount()).toBe(count);
  expect(errors).toEqual([]);
});

test('mirror apertures fit the cockpit without blocking primary controls', async ({ page }) => {
  const { readFile } = await import('node:fs/promises');
  const html = await readFile(new URL('../../index.html', import.meta.url), 'utf8');
  const css = await readFile(new URL('../../src/styles.css', import.meta.url), 'utf8');
  await page.setContent(html.replace('<link rel="stylesheet" href="/src/styles.css" />', `<style>${css}</style>`)
    .replace('<script type="module" src="/src/main.ts"></script>', ''));
  await page.locator('#overlay').evaluate(el => { (el as HTMLElement).hidden = true; });
  for (const [width, height] of [[874,402],[667,375],[568,320],[390,844],[320,568],[1280,720]]) {
    await page.setViewportSize({ width, height });
    const issues = await page.evaluate(() => {
      const rect = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
      const overlap = (a: DOMRect, b: DOMRect) => Math.min(a.right,b.right)>Math.max(a.left,b.left) && Math.min(a.bottom,b.bottom)>Math.max(a.top,b.top);
      const controls = ['#wheel','#gas','#brake','#pause','.centre-console'];
      const issues: string[] = [];
      for (const id of ['rear','left','right']) {
        const glass = rect(`#mirror-${id} .mirror-glass`);
        if (glass.left<0 || glass.top<0 || glass.right>innerWidth || glass.bottom>innerHeight || glass.width<40 || glass.height<20) issues.push(`${id} aperture out of bounds`);
        for (const selector of controls) if (overlap(glass,rect(selector))) issues.push(`${id} overlaps ${selector}`);
      }
      return issues;
    });
    expect(issues, `${width}x${height}`).toEqual([]);
  }
});

// A ready CSS aperture must reveal the shared canvas; a loading aperture must
// hide it. Checking class names or bounding boxes alone misses opaque ancestors.
test('mirror housings reveal actual canvas pixels only when ready', async ({ page }) => {
  const { readFile } = await import('node:fs/promises');
  const html = await readFile(new URL('../../index.html', import.meta.url), 'utf8');
  const css = await readFile(new URL('../../src/styles.css', import.meta.url), 'utf8');
  await page.setContent(html.replace('<link rel="stylesheet" href="/src/styles.css" />', `<style>${css}</style>`)
    .replace('<script type="module" src="/src/main.ts"></script>', ''));
  await page.evaluate(() => {
    document.getElementById('overlay')!.hidden = true;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    document.getElementById('view')!.append(canvas);
  });
  for (const [width, height] of [[874,402],[667,375],[568,320],[390,844],[320,568],[1280,720],[1024,768],[844,390]]) {
    await page.setViewportSize({ width, height });
    for (const ready of [false, true]) {
      await page.evaluate(value => document.querySelectorAll('.mirror').forEach(el => el.classList.toggle('mirror-ready', value)), ready);
      const capture = async (color: string) => {
        await page.evaluate(value => {
          const context = document.querySelector<HTMLCanvasElement>('#view canvas')!.getContext('2d')!;
          context.fillStyle = value;
          context.fillRect(0, 0, 1, 1);
        }, color);
        const images: Buffer[] = [];
        for (const id of ['rear', 'left', 'right']) {
          const r = (await page.locator(`#mirror-${id} .mirror-glass`).boundingBox())!;
          images.push(await page.screenshot({ clip: { x: Math.floor(r.x + r.width / 2) - 4, y: Math.floor(r.y + r.height / 2) - 4, width: 8, height: 8 } }));
        }
        return images;
      };
      const pink = await capture('#e52c83'), green = await capture('#19d76a');
      for (let i = 0; i < pink.length; i++) {
        expect(pink[i].equals(green[i]), `${width}x${height} mirror ${i}, ready=${ready}`).toBe(!ready);
      }
    }
  }
});

test('all mirror views initialize, switch off, and restore persisted quality', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('/');
  await expect(page.locator('#start')).toBeEnabled();
  await expect(page.locator('.mirror-ready')).toHaveCount(3);
  await page.locator('#settings summary').click();
  await page.locator('#mirror-quality').selectOption('off');
  await expect(page.locator('.mirror[hidden]')).toHaveCount(3);
  await page.reload();
  await expect(page.locator('#start')).toBeEnabled();
  await page.locator('#settings summary').click();
  await expect(page.locator('#mirror-quality')).toHaveValue('off');
  await page.locator('#mirror-quality').selectOption('low');
  await expect(page.locator('.mirror-ready')).toHaveCount(3);
  await page.locator('#start').click();
  await expect(page.locator('#overlay')).toBeHidden();
  await expect(page.locator('.mirror-ready')).toHaveCount(3);
  await page.locator('#service-panel-tab').click();
  await expect(page.locator('#reset')).toBeVisible();
  await page.locator('#reset').click();
  await expect(page.locator('.mirror-ready')).toHaveCount(3);
  expect(errors).toEqual([]);
});

test('fuel and condition instruments fit compact screens, including portrait', async ({ page }) => {
  const { readFile } = await import('node:fs/promises');
  const html = await readFile(new URL('../../index.html', import.meta.url), 'utf8');
  const css = await readFile(new URL('../../src/styles.css', import.meta.url), 'utf8');
  await page.setContent(html.replace('<link rel="stylesheet" href="/src/styles.css" />', `<style>${css}</style>`)
    .replace('<script type="module" src="/src/main.ts"></script>', ''));
  await page.locator('#overlay').evaluate(el => { (el as HTMLElement).hidden = true; });
  for (const [width, height] of [[874,402],[667,375],[568,320],[390,844],[320,568],[1280,720]]) {
    await page.setViewportSize({ width, height });
    const issues = await page.evaluate(() => {
      const panel = document.querySelector('.fuel-console')!.getBoundingClientRect();
      const overlap = (a: DOMRect, b: DOMRect) => Math.min(a.right,b.right)>Math.max(a.left,b.left) && Math.min(a.bottom,b.bottom)>Math.max(a.top,b.top);
      const issues: string[] = [];
      if (panel.left<0 || panel.top<0 || panel.right>innerWidth || panel.bottom>innerHeight) issues.push('fuel panel outside viewport');
      for (const id of ['#wheel','#gas','#brake','.instrument-cluster','.mirror-glass','.vehicle-controls']) {
        for (const el of document.querySelectorAll(id)) if (overlap(panel,el.getBoundingClientRect())) issues.push(`fuel overlaps ${id}`);
      }
      for (const el of document.querySelectorAll('.fuel-heading,.fuel-details,.condition-details')) if (el.scrollWidth>el.clientWidth+1) issues.push('fuel text clipped');
      return issues;
    });
    expect(issues, `${width}x${height}`).toEqual([]);
  }
});

test('fuel consumption is paused with simulation and recovery does not refuel', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#start')).toHaveText(/Start driving/);
  const gauge = page.getByRole('meter', { name: 'Fuel remaining' });
  const litres = async () => Number(await gauge.getAttribute('aria-valuenow'));
  expect(await litres()).toBe(12);
  await page.locator('#start').click();
  await expect.poll(litres).toBeLessThan(12);
  await page.locator('#pause').click();
  const stopped = await litres();
  await page.waitForTimeout(400);
  expect(await litres()).toBe(stopped);
  await page.locator('#reset').click();
  await page.locator('#start').click();
  expect(await litres()).toBeLessThanOrEqual(stopped);
  await expect(page.locator('#fuel-range')).not.toHaveText('0');
  await expect(page.locator('#assistance')).toBeHidden();
});

test('vehicle operation controls fit all cockpit layouts', async ({ page }) => {
  const { readFile } = await import('node:fs/promises');
  const html = await readFile(new URL('../../index.html', import.meta.url), 'utf8');
  const css = await readFile(new URL('../../src/styles.css', import.meta.url), 'utf8');
  await page.setContent(html.replace('<link rel="stylesheet" href="/src/styles.css" />', `<style>${css}</style>`)
    .replace('<script type="module" src="/src/main.ts"></script>', ''));
  await page.locator('#overlay').evaluate(el => { (el as HTMLElement).hidden = true; });
  await page.evaluate(() => { document.querySelector<HTMLElement>('.vehicle-controls')!.dataset.bank = 'drive'; document.getElementById('drive-bank')!.hidden = false; });
  for (const [width, height] of [[874,402],[667,375],[568,320],[390,844],[320,568],[1280,720]]) {
    await page.setViewportSize({ width, height });
    const issues = await page.evaluate(() => {
      const panel = document.querySelector('.operation-panel')!.getBoundingClientRect();
      const overlap = (a: DOMRect, b: DOMRect) => Math.min(a.right,b.right)>Math.max(a.left,b.left) && Math.min(a.bottom,b.bottom)>Math.max(a.top,b.top);
      const issues: string[] = [];
      for (const button of document.querySelectorAll('.operation-panel button')) {
        const r = button.getBoundingClientRect();
        if (r.width<44 || r.height<44 || r.left<0 || r.right>innerWidth || r.top<0 || r.bottom>innerHeight) issues.push(`invalid target ${button.id}`);
      }
      for (const el of document.querySelectorAll('#wheel,#gas,#brake,.instrument-cluster,.mirror-glass,.fuel-console,#reset,#pause')) {
        if (overlap(panel,el.getBoundingClientRect())) issues.push(`operation panel overlaps ${el.id || el.className}`);
      }
      return issues;
    });
    expect(issues, `${width}x${height}`).toEqual([]);
  }
});

test('selector accepts stationary shifts and rejects accelerator-held shifts', async ({ page }) => {
  await startControlScenario(page);
  await page.locator('#drive-panel-tab').click();
  for (const [id, gear] of [['n', 'N'], ['p', 'P'], ['r', 'R'], ['d', 'D1']]) {
    await page.locator(`#select-${id}`).click();
    await expect(page.locator(`#select-${id}`)).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#gear')).toHaveText(gear);
  }
  // Letter shortcuts also work, without requiring a separate brake key.
  await page.keyboard.press('KeyN');
  await expect(page.locator('#gear')).toHaveText('N');
  // With the engine decoupled, holding the accelerator must block a shift.
  await page.keyboard.down('KeyW');
  try {
    await page.locator('#select-r').click();
    await expect(page.locator('#warning')).toHaveText('Release the accelerator first');
    await expect(page.locator('#gear')).toHaveText('N');
  } finally { await page.keyboard.up('KeyW'); }
});

test('secondary touch selects reverse while holding the brake', async ({ page }) => {
  await startControlScenario(page);
  await page.locator('#drive-panel-tab').click();
  await page.keyboard.press('KeyN');
  await expect(page.locator('#gear')).toHaveText('N');
  // A second thumb must work even when no native click is synthesized.
  await page.locator('#brake').dispatchEvent('pointerdown', { pointerId: 21, pointerType: 'touch', isPrimary: true, button: 0 });
  try {
    const reverse = page.locator('#select-r');
    const r = (await reverse.boundingBox())!;
    const event = { pointerId: 22, pointerType: 'touch', isPrimary: false, button: 0, clientX: r.x+r.width/2, clientY: r.y+r.height/2 };
    await reverse.dispatchEvent('pointerdown', event);
    await reverse.dispatchEvent('pointerup', event);
    await expect(reverse).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#gear')).toHaveText('R');
  } finally { await page.locator('#brake').dispatchEvent('pointerup', { pointerId: 21, pointerType: 'touch' }); }
});

test('keyboard brake and ignition interlocks allow stopping and restarting the engine', async ({ page }) => {
  await startControlScenario(page);
  await page.locator('#drive-panel-tab').click();
  await page.keyboard.press('KeyR');
  await expect(page.locator('#gear')).toHaveText('R');
  await page.keyboard.down('KeyS');
  try {
    await page.keyboard.press('Digit1');
    await expect(page.locator('#gear')).toHaveText('P');
    await page.keyboard.press('KeyI');
    await expect(page.locator('#ignition')).toHaveText('START');
    await expect(page.locator('#rpm')).toHaveText('0.0');
    await page.keyboard.press('KeyI');
    await expect(page.locator('#ignition')).toHaveText('STOP');
    await page.keyboard.press('Digit4');
    await expect(page.locator('#gear')).toHaveText('D1');
  } finally { if (!page.isClosed()) await page.keyboard.up('KeyS'); }
});

test('four control banks fit all cockpit layouts', async ({ page }) => {
  const { readFile } = await import('node:fs/promises');
  const html = await readFile(new URL('../../index.html', import.meta.url), 'utf8');
  const css = await readFile(new URL('../../src/styles.css', import.meta.url), 'utf8');
  await page.setContent(html.replace('<link rel="stylesheet" href="/src/styles.css" />', `<style>${css}</style>`)
    .replace('<script type="module" src="/src/main.ts"></script>', ''));
  for (const [width,height] of [[874,402],[667,375],[568,320],[390,844],[320,568],[1280,720]]) {
    await page.setViewportSize({width,height});
    for (const bank of [0,1,2,3]) {
      const issues = await page.evaluate(bank => {
        document.getElementById('overlay')!.hidden = true;
        document.querySelector<HTMLElement>('.vehicle-controls')!.dataset.bank = ['quick','drive','equipment','cruise'][bank];
        ['#quick-bank','.operation-panel','.equipment-panel','.cruise-panel'].forEach((selector,i) => { document.querySelector<HTMLElement>(selector)!.hidden = i !== bank; });
        const panel = document.querySelector('.vehicle-controls')!.getBoundingClientRect();
        const overlaps = (r: DOMRect) => Math.min(r.right,panel.right)>Math.max(r.left,panel.left) && Math.min(r.bottom,panel.bottom)>Math.max(r.top,panel.top);
        const issues: string[] = [];
        for (const el of document.querySelectorAll('.vehicle-controls button')) {
          if (!el.getClientRects().length) continue;
          const r = el.getBoundingClientRect();
          if (r.width<44 || r.height<44 || r.left<0 || r.right>innerWidth || r.top<0 || r.bottom>innerHeight) issues.push(`invalid target ${el.id}`);
        }
        for (const el of document.querySelectorAll('#wheel,#gas,#brake,.instrument-cluster,.mirror-glass,.fuel-console,#reset,#pause')) {
          if (el.getClientRects().length && overlaps(el.getBoundingClientRect())) issues.push(`overlap ${el.id || el.className}`);
        }
        return issues;
      }, bank);
      expect(issues, `${width}x${height}, bank=${bank}`).toEqual([]);
    }
  }
});

test('equipment buttons and keyboard update independent dashboard state', async ({ page }) => {
  await startControlScenario(page); await page.locator('#equipment-panel-tab').click();
  await expect(page.locator('#select-d')).toBeHidden();
  await page.locator('#signal-left').click(); await expect(page.locator('#signal-left')).toHaveAttribute('aria-pressed','true');
  await page.keyboard.press('KeyX'); await expect(page.locator('#hazard')).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('#signal-left')).toHaveAttribute('aria-pressed','false');
  await page.keyboard.press('KeyL'); await page.locator('#high-beam').click();
  await expect(page.locator('#equipment-status')).toHaveAttribute('aria-label','Indicators: hazard; headlights: high');
  await expect(page.locator('#beam-lamp')).toHaveClass(/high/);
  await page.locator('#horn').click(); await page.locator('#drive-panel-tab').click();
  await expect(page.locator('#select-d')).toBeVisible();
  await expect(page.locator('#equipment-status')).toHaveAttribute('aria-label','Indicators: hazard; headlights: high');
  await page.locator('#service-panel-tab').click();
  await expect(page.locator('#reset')).toBeVisible();
  await page.locator('#reset').click(); await expect(page.locator('#equipment-status')).toHaveAttribute('aria-label','Indicators: hazard; headlights: high');
});


test('speed limiter is selectable at rest and pause cancels assistance', async ({ page }) => {
  await startControlScenario(page); await page.locator('#cruise-panel-tab').click();
  await expect(page.locator('#select-d')).toBeHidden();
  await page.locator('#cruise-set').click(); // conventional cruise requires motion
  await expect(page.locator('#cruise-set')).toHaveAttribute('aria-pressed','false');
  await page.locator('#cruise-mode').click(); await page.locator('#cruise-mode').click();
  await page.locator('#cruise-set').click();
  await expect(page.locator('#cruise-status')).toHaveText('LIM 30');
  await expect(page.locator('#cruise-set')).toHaveAttribute('aria-pressed','true');
  await page.keyboard.press('Equal'); await expect(page.locator('#cruise-status')).toHaveText('LIM 35');
  await page.locator('#pause').click(); await page.locator('#start').click();
  await expect(page.locator('#cruise-set')).toHaveAttribute('aria-pressed','false');
  await page.locator('#cruise-resume').click();
  await expect(page.locator('#cruise-set')).toHaveAttribute('aria-pressed','true');
  await page.locator('#service-panel-tab').click();
  await expect(page.locator('#reset')).toBeVisible();
  await page.locator('#reset').click();
  await expect(page.locator('#cruise-set')).toHaveAttribute('aria-pressed','false');
});


test('vehicle condition is visible and healthy cars cannot request emergency repairs', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#start')).toHaveText(/Start driving/);
  await page.locator('#start').click();
  await expect(page.locator('#condition-health')).toHaveText('100%');
  await expect(page.locator('#condition-lamp')).toHaveText('OK');
  await page.locator('#pause').click();
  await expect(page.locator('#repair')).toBeHidden();
  const temperature = await page.locator('#condition-temperature').textContent();
  await page.waitForTimeout(250);
  await expect(page.locator('#condition-temperature')).toHaveText(temperature!);
});

test('quick bank folds independently and keeps indicator and horn state in sync', async ({ page }) => {
  await startControlScenario(page);
  await expect(page.locator('#drive-panel-tab')).toHaveAttribute('aria-expanded', 'false');
  await page.locator('#drive-panel-tab').click();
  await expect(page.locator('#drive-bank')).toBeVisible();
  await page.locator('#drive-panel-tab').click();
  await expect(page.locator('#drive-panel-tab')).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('#drive-bank')).toBeHidden();
  await expect(page.locator('#quick-bank')).toBeHidden();
  await page.locator('#quick-panel-tab').click();
  await page.locator('#quick-left').click();
  await expect(page.locator('#quick-left')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#equipment-panel-tab').click();
  await expect(page.locator('#signal-left')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#signal-right').click();
  await expect(page.locator('#quick-right')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#quick-left')).toHaveAttribute('aria-pressed', 'false');
  await page.locator('#quick-panel-tab').click();
  await page.locator('#quick-horn').click();
});

test('quick bank keeps cruise cancellation in sync', async ({ page }) => {
  await startControlScenario(page);
  await page.locator('#cruise-panel-tab').click();
  await page.locator('#cruise-mode').click(); await page.locator('#cruise-mode').click();
  await page.locator('#cruise-set').click();
  await expect(page.locator('#cruise-set')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#cruise-panel-tab').click();
  await page.locator('#quick-panel-tab').click();
  await page.locator('#quick-cruise-cancel').click();
  await expect(page.locator('#cruise-status')).not.toHaveClass(/active/);
  await page.locator('#cruise-panel-tab').click();
  await expect(page.locator('#cruise-set')).toHaveAttribute('aria-pressed', 'false');
});

test('unified cockpit keeps instruments and controls in the three bottom zones', async ({ page }) => {
  const { readFile } = await import('node:fs/promises');
  const html = await readFile(new URL('../../index.html', import.meta.url), 'utf8');
  const css = await readFile(new URL('../../src/styles.css', import.meta.url), 'utf8');
  await page.setContent(html.replace('<link rel="stylesheet" href="/src/styles.css" />', `<style>${css}</style>`)
    .replace('<script type="module" src="/src/main.ts"></script>', ''));
  await expect(page.locator('.brand,.brand-icon')).toHaveCount(0);
  await expect(page.locator('.instrument-cluster .trip')).toHaveCount(1);
  await expect(page.locator('.vehicle-controls')).toHaveAttribute('data-bank', 'closed');
  // Deliberately use wider font metrics to exercise the wrapping fallback,
  // even on hosts where the system UI font fits the readings on one line.
  await page.addStyleTag({ content: '.fuel-details { font-family: Arial, sans-serif; letter-spacing: .65px; }' });
  // Long values must fit the compact cluster without hiding warnings or the trip.
  await page.evaluate(() => {
    const readings = { speed:'190', gear:'D6', 'cruise-status':'ACC 190', rpm:'6.6', 'route-label':'REPAIR', distance:'99999.9', 'fuel-status':'LOW FUEL', 'fuel-litres':'50.0', 'fuel-range':'1666', 'fuel-average':'23.5', 'condition-health':'100%', 'condition-temperature':'125°C', 'condition-lamp':'STOP' };
    for (const [id,value] of Object.entries(readings)) document.getElementById(id)!.textContent = value;
  });
  for (const [width, height] of [[874,402],[667,375],[568,320],[390,844],[320,568],[1280,720],[844,390],[640,360]]) {
    await page.setViewportSize({width,height});
    for (const bank of ['quick','drive','equipment','cruise','closed']) {
      const issues = await page.evaluate(bank => {
        document.getElementById('overlay')!.hidden = true;
        const console = document.querySelector<HTMLElement>('.vehicle-controls')!;
        console.dataset.bank = bank;
        for (const name of ['quick','drive','equipment','cruise']) {
          document.getElementById(`${name}-bank`)!.hidden = name !== bank;
          document.getElementById(`${name}-panel-tab`)!.setAttribute('aria-expanded', String(name === bank));
        }
        for (const [id,message] of Object.entries({'weather-status':'Darkness · Rain · wet road',warning:'OUT OF FUEL · Brake to a stop for assistance',performance:'60 FPS · 65% scale · 48 vehicles','tilt-notice':'Tilt unavailable · use the wheel'})) { const el = document.getElementById(id)!; el.hidden = false; el.textContent = message; }
        const visible = (el: Element) => el.getClientRects().length > 0;
        const issues: string[] = [];
        for (const el of document.querySelectorAll('.centre-console button,#wheel,#gas,#brake,#pause')) {
          if (!visible(el)) continue;
          const r = el.getBoundingClientRect();
          const visibleHeight = Math.min(r.bottom,innerHeight) - Math.max(r.top,0);
          const hit = document.elementFromPoint(r.x+r.width/2, Math.max(r.top,0)+visibleHeight/2);
          if (r.width<44 || visibleHeight<44 || r.left<0 || r.right>innerWidth || !hit?.closest(`#${el.id}`)) issues.push(`invalid target ${el.id}`);
        }
        const centre = document.querySelector('.centre-console')!.getBoundingClientRect();
        if (innerWidth > innerHeight) {
          if (document.getElementById('wheel')!.getBoundingClientRect().right > centre.left + .1 || centre.right > document.querySelector('.pedals')!.getBoundingClientRect().left + .1) issues.push('three-zone layout violated');
        }
        if (innerWidth > innerHeight && centre.bottom < innerHeight - 12) issues.push('console not bottom aligned');
        if (document.querySelectorAll('.topbar button').length !== 1 || !document.querySelector('.topbar #pause')) issues.push('extra windscreen control');
        for (const id of ['weather-status','warning','performance','tilt-notice','dashboard-toggle','quick-bank']) if (!document.getElementById(id)!.closest('.centre-console')) issues.push(`outside centre console: ${id}`);
        const groups = [...document.querySelectorAll('.vehicle-tabs,.operation-panel,.equipment-panel,.cruise-panel,.quick-controls,.console-status,.fuel-console,.instrument-cluster,#wheel,#gas,#brake,.mirror-glass,#pause')].filter(visible);
        for (let i=0;i<groups.length;i++) for (let j=i+1;j<groups.length;j++) {
          const a=groups[i].getBoundingClientRect(), b=groups[j].getBoundingClientRect();
          if (Math.min(a.right,b.right)>Math.max(a.left,b.left)+.1 && Math.min(a.bottom,b.bottom)>Math.max(a.top,b.top)+.1) issues.push(`overlap ${groups[i].id || groups[i].className} / ${groups[j].id || groups[j].className}`);
        }
        for (const el of document.querySelectorAll('.fuel-heading,.fuel-details,.condition-details,.speed-display,.gear,.trip')) if (el.scrollWidth>el.clientWidth+1) issues.push(`clipped ${el.className}`);
        for (const el of document.querySelectorAll('.mirror-glass')) {
          const r = el.getBoundingClientRect();
          if (r.left<0 || r.right>innerWidth || r.top<0 || r.bottom>innerHeight || r.width<40 || r.height<20) issues.push('mirror aperture out of bounds');
        }
        return issues;
      },bank);
      expect(issues, `${width}x${height} ${bank}`).toEqual([]);
    }
  }
});

test('pump panel stays hidden outside service and fits small scrollable menus', async ({ page }) => {
  const { readFile } = await import('node:fs/promises');
  const html = await readFile(new URL('../../index.html', import.meta.url), 'utf8');
  const css = await readFile(new URL('../../src/styles.css', import.meta.url), 'utf8');
  await page.setContent(html.replace(/<script[^>]*>.*?<\/script>/gs, '').replace(/<link[^>]*rel="stylesheet"[^>]*>/g, '').replace('</head>', '<style>'+css+'</style></head>'));
  await expect(page.locator('#pump-panel')).toBeHidden();
  await page.evaluate(() => {
    document.getElementById('pump-panel')!.hidden = false;
    document.getElementById('pump-controls')!.hidden = false;
    document.getElementById('menu-title')!.textContent = 'Petrol station.';
    document.getElementById('pump-message')!.textContent = 'Choose an amount or fill your tank.';
  });
  for (const [width,height] of [[874,402],[667,375],[568,320],[390,844],[320,568],[1280,720]]) {
    await page.setViewportSize({width,height});
    for (const id of ['pump-amount','pump-start','pump-stop']) {
      const control = page.locator('#'+id);
      await control.evaluate(el => el.scrollIntoView({block:'center'}));
      const rect = (await control.boundingBox())!;
      expect(rect.width).toBeGreaterThanOrEqual(44); expect(rect.height).toBeGreaterThanOrEqual(44);
      expect(rect.x).toBeGreaterThanOrEqual(0); expect(rect.x+rect.width).toBeLessThanOrEqual(width+1);
      expect(rect.y).toBeGreaterThanOrEqual(-1); expect(rect.y+rect.height).toBeLessThanOrEqual(height+1);
    }
  }
});

test('workshop panel is initially hidden and its controls fit small scrollable menus', async ({ page }) => {
  const { readFile } = await import('node:fs/promises');
  const html = await readFile(new URL('../../index.html', import.meta.url), 'utf8');
  const css = await readFile(new URL('../../src/styles.css', import.meta.url), 'utf8');
  await page.setContent(html.replace(/<script[^>]*>.*?<\/script>/gs, '').replace(/<link[^>]*rel="stylesheet"[^>]*>/g, '').replace('</head>', '<style>'+css+'</style></head>'));
  await expect(page.locator('#workshop-panel')).toBeHidden();
  await page.evaluate(() => {
    document.getElementById('workshop-panel')!.hidden=false;
    document.getElementById('menu-title')!.textContent='Repair workshop.';
    document.getElementById('workshop-message')!.textContent='Inspection complete. Start a full service.';
    document.getElementById('workshop-inspection')!.textContent='Engine disabled. Damage detected. Cooling required.';
  });
  for (const [width,height] of [[874,402],[667,375],[568,320],[390,844],[320,568],[1280,720]]) {
    await page.setViewportSize({width,height});
    for(const id of ['workshop-start','workshop-stop']) {
      const control=page.locator('#'+id); await control.evaluate(el=>el.scrollIntoView({block:'center'}));
      const rect=(await control.boundingBox())!;
      expect(rect.width).toBeGreaterThanOrEqual(44); expect(rect.height).toBeGreaterThanOrEqual(44);
      expect(rect.x).toBeGreaterThanOrEqual(0); expect(rect.x+rect.width).toBeLessThanOrEqual(width+1);
      expect(rect.y).toBeGreaterThanOrEqual(-1); expect(rect.y+rect.height).toBeLessThanOrEqual(height+1);
    }
  }
});


test('speed dashboard can be hidden and restored while driving', async ({ page }, info) => {
  await startControlScenario(page);
  const toggle = page.locator('#dashboard-toggle');
  const cluster = page.locator('#instrument-cluster');
  const activate = async () => {
    if (info.project.name === 'mobile-chromium') await toggle.tap();
    else await toggle.click();
  };
  await expect(cluster).toBeVisible();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await activate();
  await expect(cluster).toBeHidden();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(toggle).toBeVisible();
  for (const selector of ['#wheel', '#gas', '#brake', '#pause', '#service-panel-tab', '.fuel-console', '#quick-panel-tab', '#drive-panel-tab'])
    await expect(page.locator(selector)).toBeVisible();
  await page.keyboard.down('ArrowUp');
  try {
    await expect.poll(async () => Number(await page.locator('#speed').textContent()), { timeout: 15000 }).toBeGreaterThan(5);
  } finally { await page.keyboard.up('ArrowUp'); }
  await page.locator('#pause').click();
  await page.locator('#start').click();
  await expect(cluster).toBeHidden();
  await activate();
  await expect(cluster).toBeVisible();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  // Keyboard activation must also work without a duplicate pointer toggle.
  await toggle.focus();
  await page.keyboard.press('Enter');
  await expect(cluster).toBeHidden();
  await page.keyboard.press('Space');
  await expect(cluster).toBeVisible();
});


test('settings and Service open the pause dialog; recovery lives inside it', async ({ page }) => {
  await startControlScenario(page);
  await expect(page.locator('#reset')).toBeHidden();
  await page.locator('#pause').click();
  await expect(page.locator('#overlay')).toBeVisible();
  await expect(page.locator('#settings')).toHaveJSProperty('open', true);
  await expect(page.locator('#reset')).toBeVisible();
  await page.locator('#start').click();
  await page.locator('#service-panel-tab').click();
  await expect(page.locator('#overlay')).toBeVisible();
  await expect(page.locator('#settings')).toHaveJSProperty('open', false);
  await expect(page.locator('#reset')).toBeVisible();
  await page.locator('#reset').click();
  await expect(page.locator('#speed')).toHaveText('0');
});
