import AxeBuilder from '@axe-core/playwright';
import { devices, expect, test, type Page } from '@playwright/test';
// Yolandi's screen-size rules (fire safety lesson page, "Player test, 2 December 2026"). Headless Chromium at
// representative sizes chosen for the test; the rules name no pixel sizes. Not real-device acceptance.

async function startLesson(page: Page) {
  await page.goto('/?story=mummys-party');
  await page.getByRole('button', { name: 'Start lesson' }).click();
  await page.getByRole('button', { name: 'Skip video' }).click();
  await expect(page.getByRole('heading', { name: 'The party table' })).toBeVisible();
}
const stageBox = (page: Page) => page.locator('[class*="_stage_"]').first().boundingBox();

test.describe('rule 1: the picture is letterboxed, never cropped', () => {
  for (const size of [{ width: 1920, height: 1080 }, { width: 1280, height: 720 }]) {
    test(`at ${size.width}x${size.height} the picture is contained in a 1376:768 stage`, async ({ page }) => {
      await page.setViewportSize(size);
      await startLesson(page);
      const picture = page.locator('[class*="_stage_"] img[class*="media"]').first();
      await expect(picture).toBeVisible();
      expect(await picture.evaluate((element) => getComputedStyle(element).objectFit)).toBe('contain');
      const box = await stageBox(page);
      expect(box && Math.abs(box.width / box.height - 1376 / 768)).toBeLessThan(0.01);
    });
  }
});

test.describe('rule 5: a phone held upright is asked to turn sideways for picture taps', () => {
  // A touch phone in Chromium: the iPhone 13 viewport with touch, without switching the browser.
  test.use({ viewport: devices['iPhone 13'].viewport, hasTouch: true, isMobile: true, deviceScaleFactor: 3 });
  test('portrait shows the hint and keeps the object list usable', async ({ page }) => {
    await startLesson(page);
    const hint = page.getByRole('note');
    await expect(hint).toHaveText('Turn your phone sideways to tap the picture, or choose from the list below.');
    await expect(page.getByRole('group', { name: 'Choose an object' })).toBeVisible();
    const axe = await new AxeBuilder({ page }).analyze();
    expect(axe.violations).toEqual([]);
  });
  test('landscape shows no hint', async ({ page }) => {
    await page.setViewportSize({ width: 844, height: 390 });
    await startLesson(page);
    await expect(page.getByRole('note')).toHaveCount(0);
  });
});

test('a narrow desktop window gets no rotate hint', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await startLesson(page);
  await expect(page.getByRole('note')).toHaveCount(0);
});
