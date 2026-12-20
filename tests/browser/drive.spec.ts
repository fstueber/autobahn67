import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { MAX_SCENE_TRAFFIC } from '../../src/traffic/traffic.ts';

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


async function openMore(page: Page): Promise<void> {
  if (await page.locator('#more').getAttribute('aria-expanded') !== 'true') await page.locator('#more').click();
  await expect(page.locator('#more-panel')).toBeVisible();
}

// Verify the actual served production HTML rather than just the source fixture.
test('served production build contains the minimal cockpit', async ({ request }) => {
  const response = await request.get('/');
  expect(response.ok()).toBe(true);
  const html = await response.text();
  for (const id of ['quick-left', 'quick-right', 'more', 'more-panel', 'quick-panel-tab', 'service-panel-tab', 'station-status', 'road-limit', 'offence-log', 'offence-count', 'offence-entries']) {
    expect(html, `Missing ${id}: rebuild dist from the minimal cockpit source`).toContain(`id="${id}"`);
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
  await openMore(page); await page.getByRole('button', { name: 'Settings and pause' }).click();
  const speed = await page.locator('#speed').textContent();
  await page.waitForTimeout(400);
  await expect(page.locator('#speed')).toHaveText(speed!);
  await page.getByRole('button', { name: 'Return to road' }).click();
  await page.getByRole('button', { name: 'Resume drive' }).click();
  await expect(page.locator('#speed')).toHaveText('0');
  expect(errors).toEqual([]);
});

for (const above of [false, true]) test(`touch steering ${above ? 'above' : 'on'} the wheel and accelerator can be held simultaneously`, async ({ page, context }, info) => {
  test.skip(info.project.name !== 'mobile-chromium', 'Requires a mobile Chromium touch context.');
  await page.goto('/');
  await page.getByRole('button', { name: /Start driving/ }).tap();
  const wheel = (await page.locator('#wheel').boundingBox())!;
  const gas = (await page.locator('#gas').boundingBox())!;
  const cdp = await context.newCDPSession(page);
  const w = { x: wheel.x + wheel.width * .35, y: above ? wheel.y - 60 : wheel.y + wheel.height * .35, id: 1 };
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
      return ['quick-left', 'wheel', 'quick-right', 'more', 'brake', 'gas'].map(id => {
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

test('mouse steering starts above the wheel and releases outside the target', async ({ page }) => {
  await startControlScenario(page);
  const wheel = (await page.locator('#wheel').boundingBox())!;
  const x = wheel.x + wheel.width / 2, y = wheel.y - 60;
  await page.mouse.move(x, y);
  await page.mouse.down();
  try {
    await expect(page.locator('#wheel')).toHaveClass(/held/);
    await page.mouse.move(x + wheel.width / 2 + 24, y - 20);
    await expect.poll(async () => page.locator('#wheel-art').evaluate(el =>
      Number.parseFloat((el as SVGElement).style.transform.replace('rotate(', '')) || 0)).toBeGreaterThan(5);
  } finally { await page.mouse.up(); }
  await expect(page.locator('#wheel')).not.toHaveClass(/held/);
});

test('invisible steering extension leaves other controls and menus reachable', async ({ page }) => {
  await loadCockpitFixture(page);
  for (const [width,height] of cockpitSizes) {
    await page.setViewportSize({width,height});
    const issues = await page.evaluate(() => {
      const wheel = document.getElementById('wheel')!, r = wheel.getBoundingClientRect();
      const x = r.x+r.width/2, y = r.top-60;
      const hit = (x:number,y:number) => document.elementFromPoint(x,y);
      const issues:string[] = [];
      if (hit(x,y)?.closest('#wheel') !== wheel) issues.push('missing upper target');
      const panel = document.getElementById('more-panel')!;
      panel.hidden = false;
      const overlap = panel.getBoundingClientRect();
      const left = Math.max(r.left-12,overlap.left), right = Math.min(r.right+12,overlap.right);
      const top = Math.max(r.top-96,overlap.top), bottom = Math.min(r.top,overlap.bottom);
      if (left < right && top < bottom && !hit((left+right)/2,(top+bottom)/2)?.closest('#more-panel')) issues.push('steering covers More');
      panel.hidden = true;
      const cockpit = wheel.closest<HTMLElement>('.cockpit')!;
      cockpit.hidden = true;
      if (hit(x,y)?.closest('#wheel')) issues.push('steering active while walking');
      cockpit.hidden = false;
      const overlay = document.getElementById('overlay')!;
      overlay.hidden = false;
      if (hit(x,y)?.closest('#wheel')) issues.push('steering active while paused');
      overlay.hidden = true;
      return issues;
    });
    expect(issues, `${width}x${height}`).toEqual([]);
    expect(await primaryIssues(page)).toEqual([]);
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
  expect(await trafficCount()).toBeLessThanOrEqual(MAX_SCENE_TRAFFIC);
  await page.locator('#start').click();
  await page.keyboard.down('ArrowUp');
  try {
    await expect.poll(async () => Number(await page.locator('#speed').textContent()), { timeout: 15000 }).toBeGreaterThan(20);
    expect(await trafficCount()).toBeGreaterThan(12);
    expect(await trafficCount()).toBeLessThanOrEqual(MAX_SCENE_TRAFFIC);
  } finally { await page.keyboard.up('ArrowUp'); }
  await openMore(page); await page.getByRole('button', { name: 'Settings and pause' }).click();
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
      const controls = ['#quick-left','#wheel','#quick-right','.mini-dashboard','#more','#brake','#gas'];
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
  await openMore(page); await page.locator('#service-panel-tab').click();
  await expect(page.locator('#reset')).toBeVisible();
  await page.locator('#reset').click();
  await expect(page.locator('.mirror-ready')).toHaveCount(3);
  expect(errors).toEqual([]);
});

test('fuel and detailed condition readings fit compact screens', async ({ page }) => {
  await loadCockpitFixture(page);
  for (const [width,height] of cockpitSizes) {
    await page.setViewportSize({width,height});
    await page.evaluate(() => {
      document.getElementById('more-panel')!.hidden = false;
      (document.getElementById('vehicle-readings') as HTMLDetailsElement).open = true;
      for (const [id,value] of Object.entries({'fuel-status':'LOW FUEL','fuel-litres':'50.0','fuel-range':'1666','fuel-average':'23.5','condition-health':'100%','condition-temperature':'125°C','condition-lamp':'STOP'})) document.getElementById(id)!.textContent = value;
    });
    for (const selector of ['.fuel-heading','.fuel-details','.condition-details','.reading-grid']) {
      const fits = await page.locator(selector).evaluate(el => el.scrollWidth <= el.clientWidth + 1);
      expect(fits, `${width}x${height} ${selector}`).toBe(true);
    }
  }
});

test('fuel consumption is paused with simulation and recovery does not refuel', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#start')).toHaveText(/Start driving/);
  const gauge = page.locator('#fuel-gauge');
  await expect(gauge).toHaveAttribute('role', 'meter');
  const litres = async () => Number(await gauge.getAttribute('aria-valuenow'));
  expect(await litres()).toBe(12);
  await page.locator('#start').click();
  await expect.poll(litres).toBeLessThan(12);
  await openMore(page); await page.locator('#pause').click();
  const stopped = await litres();
  await page.waitForTimeout(400);
  expect(await litres()).toBe(stopped);
  await page.locator('#reset').click();
  await page.locator('#start').click();
  expect(await litres()).toBeLessThanOrEqual(stopped);
  await expect(page.locator('#fuel-range')).not.toHaveText('0');
  await expect(page.locator('#assistance')).toBeHidden();
});

test('vehicle operation controls fit and leave driving targets reachable', async ({ page }) => {
  await loadCockpitFixture(page);
  for (const [width,height] of cockpitSizes) {
    await page.setViewportSize({width,height});
    await page.evaluate(() => { document.getElementById('more-panel')!.hidden = false; document.getElementById('drive-bank')!.hidden = false; });
    for (const button of await page.locator('#drive-bank button').all()) {
      await button.scrollIntoViewIfNeeded();
      const r = (await button.boundingBox())!;
      expect(r.width).toBeGreaterThanOrEqual(44); expect(r.height).toBeGreaterThanOrEqual(44);
      expect(r.x).toBeGreaterThanOrEqual(0); expect(r.x+r.width).toBeLessThanOrEqual(width+1);
      expect(r.y).toBeGreaterThanOrEqual(0); expect(r.y+r.height).toBeLessThanOrEqual(height+1);
      await expect(button).toBeVisible();
    }
    expect(await primaryIssues(page), `${width}x${height}`).toEqual([]);
  }
});

test('selector accepts stationary shifts and rejects accelerator-held shifts', async ({ page }) => {
  await startControlScenario(page);
  await openMore(page); await page.locator('#drive-panel-tab').click();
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
    await expect(page.locator('#mini-warning')).toHaveText('RELEASE GAS');
    await expect(page.locator('#gear')).toHaveText('N');
  } finally { await page.keyboard.up('KeyW'); }
});

test('secondary touch selects reverse while holding the brake', async ({ page }) => {
  await startControlScenario(page);
  await openMore(page); await page.locator('#drive-panel-tab').click();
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
  await openMore(page); await page.locator('#drive-panel-tab').click();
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

test('all four More banks have reachable touch controls on compact screens', async ({ page }) => {
  await loadCockpitFixture(page);
  for (const [width,height] of cockpitSizes) {
    await page.setViewportSize({width,height});
    for (const bank of ['quick','drive','equipment','cruise']) {
      await page.evaluate(bank => {
        document.getElementById('more-panel')!.hidden = false;
        for (const name of ['quick','drive','equipment','cruise']) document.getElementById(`${name}-bank`)!.hidden = name !== bank;
      },bank);
      for (const button of await page.locator('#more-panel button:visible').all()) {
        await button.scrollIntoViewIfNeeded();
        const result = await button.evaluate(el => {
          const r = el.getBoundingClientRect();
          return { width:r.width, height:r.height, hit:document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button') === el };
        });
        expect(result.width).toBeGreaterThanOrEqual(44); expect(result.height).toBeGreaterThanOrEqual(44);
        expect(result.hit, `${width}x${height} ${bank}`).toBe(true);
      }
      expect(await primaryIssues(page), `${width}x${height} ${bank}`).toEqual([]);
    }
  }
});

test('equipment buttons and keyboard update independent dashboard state', async ({ page }) => {
  await startControlScenario(page); await openMore(page); await page.locator('#equipment-panel-tab').click();
  await expect(page.locator('#select-d')).toBeHidden();
  await page.locator('#quick-left').click(); await expect(page.locator('#quick-left')).toHaveAttribute('aria-pressed','true');
  await page.keyboard.press('KeyX'); await expect(page.locator('#hazard')).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('#quick-left')).toHaveAttribute('aria-pressed','false');
  await page.keyboard.press('KeyL'); await page.locator('#high-beam').click();
  await expect(page.locator('#equipment-status')).toHaveAttribute('aria-label','Indicators: hazard; headlights: high');
  await expect(page.locator('#beam-lamp')).toHaveClass(/high/);
  await openMore(page); await page.locator('#quick-panel-tab').click(); await page.locator('#quick-horn').click(); await openMore(page); await page.locator('#drive-panel-tab').click();
  await expect(page.locator('#select-d')).toBeVisible();
  await expect(page.locator('#equipment-status')).toHaveAttribute('aria-label','Indicators: hazard; headlights: high');
  await openMore(page); await page.locator('#service-panel-tab').click();
  await expect(page.locator('#reset')).toBeVisible();
  await page.locator('#reset').click(); await expect(page.locator('#equipment-status')).toHaveAttribute('aria-label','Indicators: hazard; headlights: high');
});


test('speed limiter is selectable at rest and pause cancels assistance', async ({ page }) => {
  await startControlScenario(page); await openMore(page); await page.locator('#cruise-panel-tab').click();
  await expect(page.locator('#select-d')).toBeHidden();
  await page.locator('#cruise-set').click(); // conventional cruise requires motion
  await expect(page.locator('#cruise-set')).toHaveAttribute('aria-pressed','false');
  await page.locator('#cruise-mode').click(); await page.locator('#cruise-mode').click();
  await page.locator('#cruise-set').click();
  await expect(page.locator('#cruise-status')).toHaveText('LIM 30');
  await expect(page.locator('#cruise-set')).toHaveAttribute('aria-pressed','true');
  await page.keyboard.press('Equal'); await expect(page.locator('#cruise-status')).toHaveText('LIM 35');
  await openMore(page); await page.locator('#pause').click(); await page.locator('#start').click();
  await expect(page.locator('#cruise-set')).toHaveAttribute('aria-pressed','false');
  await openMore(page); await page.locator('#cruise-resume').click();
  await expect(page.locator('#cruise-set')).toHaveAttribute('aria-pressed','true');
  await openMore(page); await page.locator('#service-panel-tab').click();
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
  await openMore(page); await page.locator('#pause').click();
  await expect(page.locator('#repair')).toBeHidden();
  const temperature = await page.locator('#condition-temperature').textContent();
  await page.waitForTimeout(250);
  await expect(page.locator('#condition-temperature')).toHaveText(temperature!);
});

test('quick bank folds independently and keeps indicator and horn state in sync', async ({ page }) => {
  await startControlScenario(page);
  await expect(page.locator('#drive-panel-tab')).toHaveAttribute('aria-expanded', 'false');
  await openMore(page); await page.locator('#drive-panel-tab').click();
  await expect(page.locator('#drive-bank')).toBeVisible();
  await openMore(page); await page.locator('#drive-panel-tab').click();
  await expect(page.locator('#drive-panel-tab')).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('#drive-bank')).toBeHidden();
  await expect(page.locator('#quick-bank')).toBeHidden();
  await openMore(page); await page.locator('#quick-panel-tab').click();
  await page.locator('#quick-left').click();
  await expect(page.locator('#quick-left')).toHaveAttribute('aria-pressed', 'true');
  await openMore(page); await page.locator('#equipment-panel-tab').click();
  await expect(page.locator('#quick-left')).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('KeyE');
  await expect(page.locator('#quick-right')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#quick-left')).toHaveAttribute('aria-pressed', 'false');
  await openMore(page); await page.locator('#quick-panel-tab').click();
  await page.locator('#quick-horn').click();
});

test('quick bank keeps cruise cancellation in sync', async ({ page }) => {
  await startControlScenario(page);
  await openMore(page); await page.locator('#cruise-panel-tab').click();
  await page.locator('#cruise-mode').click(); await page.locator('#cruise-mode').click();
  await page.locator('#cruise-set').click();
  await expect(page.locator('#cruise-set')).toHaveAttribute('aria-pressed', 'true');
  await openMore(page); await page.locator('#cruise-panel-tab').click();
  await openMore(page); await page.locator('#quick-panel-tab').click();
  await page.locator('#quick-cruise-cancel').click();
  await expect(page.locator('#cruise-status')).not.toHaveClass(/active/);
  await openMore(page); await page.locator('#cruise-panel-tab').click();
  await expect(page.locator('#cruise-set')).toHaveAttribute('aria-pressed', 'false');
});

const cockpitSizes = [[874,402],[667,375],[568,320],[390,844],[320,568],[1280,720],[844,390],[640,360]];
async function loadCockpitFixture(page: Page): Promise<void> {
  const { readFile } = await import('node:fs/promises');
  const html = await readFile(new URL('../../index.html', import.meta.url), 'utf8');
  const css = await readFile(new URL('../../src/styles.css', import.meta.url), 'utf8');
  await page.setContent(html.replace('<link rel="stylesheet" href="/src/styles.css" />', `<style>${css}</style>`)
    .replace('<script type="module" src="/src/main.ts"></script>', ''));
  await page.locator('#overlay').evaluate(el => { (el as HTMLElement).hidden = true; });
}
async function primaryIssues(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const ids = ['quick-left','wheel','quick-right','more','brake','gas'];
    const issues: string[] = [];
    for (const id of ids) {
      const el = document.getElementById(id)!, r = el.getBoundingClientRect();
      if (r.width<44 || r.height<44 || r.left<0 || r.top<0 || r.right>innerWidth+.1 || r.bottom>innerHeight+.1 || !document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest(`#${id}`)) issues.push(`invalid target ${id}`);
    }
    return issues;
  });
}
test('minimal cockpit is exactly one compact row in landscape; More never moves the pedals', async ({ page }) => {
  await loadCockpitFixture(page);
  await page.evaluate(() => {
    for (const [id,value] of Object.entries({speed:'190',gear:'D6','fuel-status':'LOW FUEL','fuel-litres':'50.0','mini-warning':'ENGINE STOPPED'})) document.getElementById(id)!.textContent = value;
    document.getElementById('mini-warning')!.hidden = false;
  });
  for (const [width,height] of cockpitSizes) {
    await page.setViewportSize({width,height});
    await page.evaluate(() => { document.getElementById('more-panel')!.hidden = true; });
    const issues = await page.evaluate(() => {
      const row = document.querySelector('.driving-row')!;
      const children = [...row.children].filter(el=>!el.hasAttribute('hidden'));
      const expected = ['quick-left','wheel','quick-right','mini-dashboard','more','brake','gas'];
      const actual = children.map(el => el.id || el.className);
      const issues: string[] = [];
      if (actual.join() !== expected.join()) issues.push('wrong primary control order');
      const rects = children.map(el => el.getBoundingClientRect());
      if (innerWidth>innerHeight) {
        for (let i=1;i<rects.length;i++) if (rects[i].left < rects[i-1].right-.1) issues.push('row overlap');
        const centres = rects.map(r => r.top+r.height/2);
        if (Math.max(...centres)-Math.min(...centres)>1) issues.push('not one row');
        if (innerHeight<=430 && row.getBoundingClientRect().height>innerHeight*.28) issues.push('row too tall');
      }
      if (document.querySelectorAll('.topbar').length) issues.push('obsolete windscreen toolbar');
      if (document.querySelectorAll('.driving-row button:not([hidden])').length!==5) issues.push('extra permanent controls');
      if (document.querySelector('.fuel-heading')!.scrollWidth>document.querySelector('.fuel-heading')!.clientWidth+1) issues.push('fuel text clipped');
      return issues;
    });
    expect(issues, `${width}x${height}`).toEqual([]);
    expect(await primaryIssues(page)).toEqual([]);
    const before = await page.locator('#gas').boundingBox();
    await page.evaluate(() => { document.getElementById('more-panel')!.hidden = false; });
    expect(await page.locator('#gas').boundingBox()).toEqual(before);
    expect(await primaryIssues(page)).toEqual([]);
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


test('More can be opened and closed without pausing or hiding speed and fuel', async ({ page }, info) => {
  await startControlScenario(page);
  const toggle = page.locator('#more');
  const activate = async () => {
    if (info.project.name === 'mobile-chromium') await toggle.tap(); else await toggle.click();
  };
  await expect(page.locator('#more-panel')).toBeHidden();
  await activate();
  await expect(toggle).toHaveAttribute('aria-expanded','true');
  await expect(page.locator('#more-panel')).toBeVisible();
  await expect(page.locator('#overlay')).toBeHidden();
  await page.keyboard.down('ArrowUp');
  try { await expect.poll(async () => Number(await page.locator('#speed').textContent()), { timeout:15000 }).toBeGreaterThan(5); }
  finally { await page.keyboard.up('ArrowUp'); }
  await activate();
  await expect(page.locator('#more-panel')).toBeHidden();
  await expect(page.locator('#speed')).toBeVisible();
  await expect(page.locator('#fuel-gauge')).toBeVisible();
  await toggle.focus(); await page.keyboard.press('Enter');
  await expect(page.locator('#more-panel')).toBeVisible();
  await page.keyboard.press('Space');
  await expect(page.locator('#more-panel')).toBeHidden();
  await openMore(page); await page.locator('#pause').click();
  await page.locator('#start').click();
  await expect(page.locator('#more-panel')).toBeHidden();
});

test('settings and Service open the pause dialog; recovery lives inside it', async ({ page }) => {
  await startControlScenario(page);
  await expect(page.locator('#reset')).toBeHidden();
  await openMore(page); await page.locator('#pause').click();
  await expect(page.locator('#overlay')).toBeVisible();
  await expect(page.locator('#settings')).toHaveJSProperty('open', true);
  await expect(page.locator('#reset')).toBeVisible();
  await page.locator('#start').click();
  await openMore(page); await page.locator('#service-panel-tab').click();
  await expect(page.locator('#overlay')).toBeVisible();
  await expect(page.locator('#settings')).toHaveJSProperty('open', false);
  await expect(page.locator('#reset')).toBeVisible();
  await page.locator('#reset').click();
  await expect(page.locator('#speed')).toHaveText('0');
});


test('More exposes the current road restriction and an initially empty offence journal', async ({ page }) => {
  await startControlScenario(page);
  await openMore(page);
  await expect(page.locator('#road-limit')).toHaveText('Speed limit: —');
  await page.locator('#offence-log summary').click();
  await expect(page.locator('#offence-count')).toHaveText('0');
  await expect(page.locator('#offence-entries')).toHaveText('No recorded offences.');
});
