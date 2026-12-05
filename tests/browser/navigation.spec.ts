import { test, expect } from '@playwright/test';

test('optional navigation map shows destinations without moving the driving controls',async ({page})=>{
  await page.addInitScript(()=>localStorage.setItem('autobahn-unlimited.mobile.v1',JSON.stringify({quality:'low',mirrorQuality:'off'})));
  await page.goto('/');
  await expect(page.locator('#start')).toHaveText(/Start driving/);
  await page.locator('#start').click();
  const gas=page.locator('#gas'),before=await gas.boundingBox();
  await page.locator('#more').click();
  await page.locator('#navigation-panel summary').click();
  await expect(page.locator('#navigation-target option')).toHaveCount(4);
  await expect(page.locator('#navigation-panel .nav-bridge')).toHaveCount(1);
  await expect(page.locator('#navigation-panel .nav-motorway')).toHaveCount(2);
  await expect(page.locator('#navigation-panel .nav-tunnel')).toHaveCount(1);
  await expect(page.locator('#navigation-panel svg text').filter({hasText:/^P$/})).toHaveCount(2);
  await expect(page.locator('#garage-panel')).toBeHidden();
  await expect(page.locator('#navigation-target option[value="hamlet"]')).toHaveText('Birkenhof');
  await page.locator('#navigation-target').selectOption('hamlet');
  await expect(page.locator('#navigation-panel svg')).toHaveClass(/nav-target-scenic/);
  await expect(page.locator('[data-navigation-status]')).toContainText('Birkenhof');
  expect(await gas.boundingBox()).toEqual(before);
  await page.locator('#more').click();
  await expect(page.locator('#navigation-panel')).toBeHidden();
});
