import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
// Right-answer reveals (desktop review, 2 December, PDF pp. 8-9): the plate covered the object just picked and could run
// off the right edge. Headless Chromium; not real-device acceptance.
type Box = { x: number; y: number; width: number; height: number };
const overlap = (a: Box, b: Box) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

async function pickLantern(page: Page) {
  await page.goto('/?story=mummys-party');
  await page.getByRole('button', { name: 'Start lesson' }).click();
  await page.getByRole('button', { name: 'Skip video' }).click();
  await expect(page.getByRole('heading', { name: 'The party table' })).toBeVisible();
  const lantern = page.getByRole('button', { name: /pumpkin lantern/i }).first();
  await expect(lantern).toBeVisible();
  const picked = (await lantern.boundingBox())!;
  await lantern.click();
  return picked;
}
const stage = (page: Page) => page.locator('[class*="_stage_"]').first();

test('at 1920x1080 a picture-tap reveal sits on the plate, clear of the picked object and inside the picture', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  const picked = await pickLantern(page);
  const region = page.locator('[data-reveal-plate]');
  await expect(region).toContainText('A real candle!');
  expect(await region.getAttribute('data-reveal-plate')).not.toBe('below');
  const plate = (await region.locator('div').first().boundingBox())!;
  const frame = (await stage(page).boundingBox())!;
  expect(overlap(plate, picked)).toBe(false);
  expect(plate.x >= frame.x && plate.x + plate.width <= frame.x + frame.width + 1).toBe(true);
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations).toEqual([]);
});

test('at 1280x720, where the scene shows the object list, the reveal goes directly under the picture', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/?story=mummys-party');
  await page.getByRole('button', { name: 'Start lesson' }).click();
  await page.getByRole('button', { name: 'Skip video' }).click();
  await page.getByRole('group', { name: 'Choose an object' }).getByRole('button', { name: /pumpkin lantern/i }).click();
  const region = page.locator('[data-reveal-plate]');
  await expect(region).toContainText('A real candle!');
  expect(await region.getAttribute('data-reveal-plate')).toBe('below');
  const below = (await region.boundingBox())!;
  const frame = (await stage(page).boundingBox())!;
  expect(below.y >= frame.y + frame.height - 1).toBe(true);
});
