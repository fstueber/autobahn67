import { test, expect } from '@playwright/test';
test('bus is selectable at startup and has a dedicated door control',async({page})=>{
  await page.goto('/');
  await expect(page.locator('#start')).toBeEnabled();
  await page.locator('#vehicle-kind').selectOption('bus');
  await page.locator('#start').click();
  await expect(page.locator('#bus-doors')).toBeVisible();
  await expect(page.locator('#bus-summary')).toContainText('201');
  await page.locator('#bus-doors').click();
  await expect(page.locator('#bus-doors')).toHaveAttribute('aria-pressed','false');
});

for(const line of ['301','302'])test(`city bus ${line} starts at a stop and can open the doors`,async({page})=>{
  await page.goto('/');await expect(page.locator('#start')).toBeEnabled();
  await page.locator('#vehicle-kind').selectOption(`city-${line}`);await page.locator('#start').click();
  await expect(page.locator('#bus-summary')).toContainText(line);
  await expect(page.locator('#bus-doors')).toBeVisible();await page.locator('#bus-doors').click();
  await expect(page.locator('#bus-doors')).toHaveAttribute('aria-pressed','true');
});

for(const line of ['301','302'])test(`double-decker ${line} starts at the terminal and has 100 passenger capacity`,async({page})=>{
  await page.goto('/');await expect(page.locator('#start')).toBeEnabled();
  await page.locator('#vehicle-kind').selectOption(`double-${line}`);await page.locator('#start').click();
  await expect(page.locator('#bus-summary')).toContainText(line);await expect(page.locator('#bus-summary')).toContainText('/100');
  await page.locator('#bus-doors').click();await expect(page.locator('#bus-doors')).toHaveAttribute('aria-pressed','true');
});
