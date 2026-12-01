import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { parse } from 'yaml';

// The ghost must not stand over the sweets and cookies on the party table, or over a scene's tap targets, in the
// party-room scenes from the table to the back door. Checked on the rendered character box in the built app.

type Scene = { id: string; objects?: { id: string; geometry?: { bounds?: number[] } }[] };
const story = parse(readFileSync(resolve(process.cwd(), 'content/manor/fire-door.story.yaml'), 'utf8')) as { scenes: Scene[] };
const bounds = (sceneId: string, objectId: string) => story.scenes.find((scene) => scene.id === sceneId)!.objects!.find((object) => object.id === objectId)!.geometry!.bounds!;
const table = { sweets: bounds('spot_table', 'sweets'), cookies: bounds('spot_table', 'cookies') };

type Rect = { x: number; y: number; w: number; h: number; label: string };
const overlaps = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** The ghost's character box, the sweets and cookies boxes, and any tap targets on the picture, in stage pixels. */
async function cast(page: Page) {
  return page.evaluate(({ sweets, cookies }) => {
    const stage = document.querySelector<HTMLElement>('[aria-label="Story player"] img[src*="party-room"]')!.parentElement!;
    const S = stage.getBoundingClientRect();
    const W = stage.clientWidth, H = stage.clientHeight;
    const rect = (element: Element, label: string) => { const r = element.getBoundingClientRect(); return { label, x: r.left - S.left - stage.clientLeft, y: r.top - S.top - stage.clientTop, w: r.width, h: r.height }; };
    const fromBounds = (b: number[], label: string) => ({ label, x: b[0]! * W, y: b[1]! * H, w: b[2]! * W, h: b[3]! * H });
    const ghost = [...stage.querySelectorAll('button')].find((button) => button.getAttribute('aria-label')?.startsWith('The little ghost'));
    return {
      ghost: ghost ? rect(ghost, 'ghost') : undefined,
      keepVisible: [fromBounds(sweets, 'sweets'), fromBounds(cookies, 'cookies'), ...[...stage.querySelectorAll('button[class*="hotspot"]')].map((button) => rect(button, button.getAttribute('aria-label')!))],
    };
  }, table);
}

async function expectGhostClear(page: Page, scene: string) {
  const heading = page.getByRole('region', { name: 'Story player' }).getByRole('heading', { level: 1 });
  await expect(heading).toHaveText(scene);
  const { ghost, keepVisible } = await cast(page);
  expect(ghost, `${scene}: ghost on stage`).toBeDefined();
  for (const item of keepVisible) expect(overlaps(ghost!, item), `${scene}: ghost over ${item.label}`).toBe(false);
}

/**
 * Answers with the hazard (a picture target or a list option), then moves through its "What changes" scene,
 * checking it when `checkAfter` is set. The table's "What changes" scene is outside this check; it is tracked separately.
 */
async function solve(page: Page, hazard: string, next: string, checkAfter: boolean) {
  await page.getByRole('button', { name: new RegExp(`^${hazard}( →)?$`) }).click();
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  if (checkAfter) await expectGhostClear(page, 'What changes');
  else await expect(page.getByRole('region', { name: 'Story player' }).getByRole('heading', { level: 1 })).toHaveText('What changes');
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Story player' }).getByRole('heading', { level: 1 })).toHaveText(next);
}

for (const viewport of [{ width: 1920, height: 1080 }, { width: 1280, height: 720 }]) {
  test(`${viewport.width}x${viewport.height}: the ghost leaves the sweets, the cookies and each scene's targets visible from the table to the back door`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/?story=mummys-party');
    await page.getByRole('button', { name: 'Start lesson' }).click();
    await page.getByRole('button', { name: 'Skip video' }).click();
    await expectGhostClear(page, 'The party table');
    await solve(page, 'The pumpkin lantern', 'The corner with the lamp', false);
    await expectGhostClear(page, 'The corner with the lamp');
    await solve(page, 'The lamp with the paper bats', 'The back door', true);
    await expectGhostClear(page, 'The back door');
    await solve(page, 'The sofa', 'The wall with the party lights', true);
  });
}
