import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';

// Wrong-answer feedback: on the picture when the child tapped the picture, clear of every tap target; directly under
// the picture when the answer came from a list or on a phone. The host harness for the light theme is served by
// page.route, so nothing is added to the production build.

type Rect = { left: number; top: number; right: number; bottom: number };
const rect = (locator: Locator) => locator.evaluate((el) => { const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom }; });
const inViewport = (r: Rect, page: Page) => r.top >= 0 && r.bottom <= (page.viewportSize()?.height ?? 0);
const stageOf = (page: Page) => page.locator('[aria-label="Story player"] img[src*="party-room"]').first().locator('..');
const feedback = (page: Page) => page.locator('[data-feedback-plate]');
/** The visible box of the feedback: the plate on the picture, or the paragraph under it. */
const feedbackBox = (page: Page) => feedback(page).locator(':scope > *').first();

async function openPartyTable(page: Page, viewport: { width: number; height: number }) {
  await page.setViewportSize(viewport);
  await page.goto('/?story=mummys-party');
  await page.getByRole('button', { name: 'Start lesson' }).click();
  await page.getByRole('button', { name: 'Skip video' }).click();
  await expect(page.getByRole('region', { name: 'Story player' }).getByRole('heading', { level: 1 })).toHaveText('The party table');
}

/** WCAG contrast ratio between two sRGB colours given as [r, g, b] in 0-255. */
function contrast(a: number[], b: number[]) {
  const lum = (c: number[]) => { const [r, g, bl] = c.map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r! + 0.7152 * g! + 0.0722 * bl!; };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

/** The plate's text contrast in the worst case, with its slightly transparent backing over pure black and pure white. */
async function worstPlateContrast(plate: Locator) {
  const { color, background } = await plate.evaluate((el) => {
    const parse = (value: string) => {
      const probe = document.createElement('canvas').getContext('2d')!;
      probe.fillStyle = value;
      probe.fillRect(0, 0, 1, 1);
      return [...probe.getImageData(0, 0, 1, 1).data];
    };
    const style = getComputedStyle(el);
    return { color: parse(style.color), background: parse(style.backgroundColor) };
  });
  const alpha = background[3]! / 255;
  const over = (base: number) => background.slice(0, 3).map((v) => v * alpha + base * (1 - alpha));
  return Math.min(contrast(color.slice(0, 3), over(0)), contrast(color.slice(0, 3), over(255)));
}

test('1920x1080: a wrong tap on the picture shows the plate at the top centre, on screen and clear of every tap target', async ({ page }) => {
  await openPartyTable(page, { width: 1920, height: 1080 });
  // The live region is on the picture and empty before the first answer, so the text arrives as a change.
  await expect(feedback(page)).toHaveAttribute('data-feedback-plate', 'top-center');
  await expect(feedback(page)).toHaveAttribute('role', 'status');
  await expect(feedback(page)).toHaveText('');
  await page.getByRole('button', { name: 'The bowl of sweets', exact: true }).click();
  await expect(feedback(page)).toHaveAttribute('data-feedback-plate', 'top-center');
  await expect(feedbackBox(page)).toHaveText('Not yet. Try again.');
  const plate = await rect(feedbackBox(page));
  const stage = await rect(stageOf(page));
  expect(inViewport(plate, page)).toBe(true);
  expect(plate.left).toBeGreaterThanOrEqual(stage.left);
  expect(plate.right).toBeLessThanOrEqual(stage.right);
  expect(plate.top).toBeGreaterThanOrEqual(stage.top);
  const targets = stageOf(page).locator('button[class*="hotspot"]');
  expect(await targets.count()).toBeGreaterThan(0);
  for (const target of await targets.all()) {
    const t = await rect(target);
    const gap = Math.max(t.left - plate.right, plate.left - t.right, t.top - plate.bottom, plate.top - t.bottom);
    expect(gap, `plate clear of ${await target.getAttribute('aria-label')}`).toBeGreaterThanOrEqual(7.5);
  }
  expect(await page.getByRole('status').count()).toBe(1);
});

test('1280x720: a list answer tapped at the resulting scroll position shows the feedback under the picture, with the picture and the list on screen', async ({ page }) => {
  await openPartyTable(page, { width: 1280, height: 720 });
  // Let late images settle first, so the browser's scroll anchoring does not move the page between taps.
  await page.waitForLoadState('networkidle');
  await page.evaluate(async () => { await Promise.all([...document.images].map((img) => img.decode().catch(() => undefined))); });
  const list = page.getByRole('group', { name: 'Choose an object' });
  await expect(list).toBeVisible();
  // The child scrolls to the list and taps an option there; the page stays at that position.
  await list.getByRole('button', { name: /^The bowl of sweets/ }).click();
  await expect(feedback(page)).toHaveAttribute('data-feedback-plate', 'below');
  await expect(feedbackBox(page)).toHaveText('Not yet. Try again.');
  const scrolledTo = await page.evaluate(() => window.scrollY);
  expect(scrolledTo).toBeGreaterThan(0);
  const box = await rect(feedbackBox(page));
  const stage = await rect(stageOf(page));
  const option = await rect(list.getByRole('button', { name: /^The spider cookies/ }));
  expect(inViewport(box, page)).toBe(true);
  expect(stage.bottom).toBeGreaterThan(0);
  expect(box.top).toBeGreaterThanOrEqual(stage.bottom - 1);
  expect(inViewport(option, page)).toBe(true);
  // A second wrong answer from that position: the feedback and the option just tapped are both still on screen.
  const second = list.getByRole('button', { name: /^The spider cookies/ });
  await second.click();
  await expect(feedbackBox(page)).toHaveText(/\S/);
  expect(inViewport(await rect(feedbackBox(page)), page)).toBe(true);
  expect(inViewport(await rect(second), page)).toBe(true);
});

for (const viewport of [{ width: 390, height: 844 }, { width: 844, height: 390 }]) {
  test(`${viewport.width}x${viewport.height}: on a phone the feedback goes directly under the picture, above the prompt and the list`, async ({ page }) => {
    await openPartyTable(page, viewport);
    const list = page.getByRole('group', { name: 'Choose an object' });
    await list.getByRole('button', { name: /^The bowl of sweets/ }).click();
    await expect(feedback(page)).toHaveAttribute('data-feedback-plate', 'below');
    const box = await rect(feedbackBox(page));
    const stage = await rect(stageOf(page));
    const prompt = await rect(page.getByText('Find the hazard on the table. Tap it.'));
    const firstOption = await rect(list.getByRole('button').first());
    expect(box.top).toBeGreaterThanOrEqual(stage.bottom - 1);
    expect(box.bottom).toBeLessThanOrEqual(prompt.top + 1);
    expect(box.bottom).toBeLessThanOrEqual(firstOption.top + 1);
    expect(inViewport(box, page)).toBe(true);
  });
}

test('axe finds no violations with the plate shown, and the plate text keeps at least 4.5:1 contrast over any picture', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openPartyTable(page, { width: 1920, height: 1080 });
  await page.getByRole('button', { name: 'The bowl of sweets', exact: true }).click();
  await expect(feedbackBox(page)).toHaveText('Not yet. Try again.');
  expect(await worstPlateContrast(feedbackBox(page))).toBeGreaterThanOrEqual(4.5);
  const results = await new AxeBuilder({ page }).include('[aria-label="Story player"]').analyze();
  expect(results.violations).toEqual([]);
});

/** A hotspot scene in the `<mystira-player>` element, served by page.route, with optional authored overlays. */
async function openHarness(page: Page, overlays: unknown[] = []) {
  const step = {
    sessionId: 's1', version: '1', ageGroupId: '6-9', players: [],
    node: { type: 'scene', id: 'room', title: 'The room', media: { alt: 'A room' }, characters: [], speakers: [], lines: [], overlays,
      interaction: { type: 'hotspots', spots: [
        { id: 'crow', label: 'The crow', region: { shape: 'rect', x: .7, y: .6, w: .15, h: .2 } },
        { id: 'dog', label: 'The dog', region: { shape: 'rect', x: .1, y: .6, w: .2, h: .25 } },
      ], local: { correctId: 'crow' } } },
  };
  const json = JSON.stringify(step).replace(/</g, '\\u003c');
  await page.route('**/feedback-plate-harness.html', (route) => route.fulfill({ contentType: 'text/html', body: `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Feedback plate harness</title></head><body><main><h1>Feedback plate harness</h1>
    <mystira-player theme="mystira-light" music="host" locale="en" notes="off"></mystira-player></main>
    <script type="application/json" id="step">${json}</script>
    <script type="module">
      import '/mystira-player.js';
      const step = JSON.parse(document.getElementById('step').textContent);
      const player = document.querySelector('mystira-player');
      player.engine = { startSession: async () => step, resumeSession: async () => step, respond: async () => step };
      player.start({ activityId: 'fixture', players: [] });
    </script></body></html>` }));
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/feedback-plate-harness.html');
  return page.locator('mystira-player');
}

test('the plate keeps at least 4.5:1 contrast in the Mystira light theme', async ({ page }) => {
  const player = await openHarness(page);
  await player.getByRole('button', { name: 'The dog' }).click();
  const plate = player.locator('[data-feedback-plate]');
  await expect(plate).not.toHaveAttribute('data-feedback-plate', 'below');
  expect(await worstPlateContrast(plate.locator(':scope > *').first())).toBeGreaterThanOrEqual(4.5);
});

test('a long overlay across the top of the picture is measured, and the plate never covers its text', async ({ page }) => {
  const longText = 'A long authored caption that runs across almost the whole width of the picture and wraps onto more than one line here.';
  const player = await openHarness(page, [{ id: 'cap', text: longText, anchor: { x: 0, y: 0 }, align: 'start', style: 'caption' }]);
  await player.getByRole('button', { name: 'The dog' }).click();
  const region = player.locator('[data-feedback-plate]');
  await expect(region).toContainText('Not yet. Try again.');
  const overlay = await rect(player.getByText(longText));
  const plate = await rect(region.locator(':scope > *').first());
  const overlap = plate.left < overlay.right && overlay.left < plate.right && plate.top < overlay.bottom && overlay.top < plate.bottom;
  expect(overlap, `placement ${await region.getAttribute('data-feedback-plate')}`).toBe(false);
});

test('a narrow, tall overlay is measured where it really reaches, so the plate does not cover its wrapped text', async ({ page }) => {
  // An estimate of 20% height would put this caption below the plate's band; its wrapped text actually reaches up into it.
  const tallText = 'This caption is narrow on purpose, so its words wrap onto many short lines and the box grows much taller than a fixed guess would allow, reaching up towards the top of the picture where the plate would go.';
  const player = await openHarness(page, [{ id: 'tall', text: tallText, anchor: { x: 0.5, y: 0.3 }, align: 'center', style: 'callout', maxWidth: 0.15 }]);
  await player.getByRole('button', { name: 'The dog' }).click();
  const region = player.locator('[data-feedback-plate]');
  await expect(region).toContainText('Not yet. Try again.');
  const overlay = await rect(player.getByText(tallText));
  const plate = await rect(region.locator(':scope > *').first());
  const stage = await rect(player.locator('[data-overlay]').locator('xpath=ancestor::div[1]'));
  // The overlay really does reach into the plate's band, so the old 20% estimate would have been wrong here.
  expect(overlay.top - stage.top).toBeLessThan(100);
  const overlap = plate.left < overlay.right && overlay.left < plate.right && plate.top < overlay.bottom && overlay.top < plate.bottom;
  expect(overlap, `placement ${await region.getAttribute('data-feedback-plate')}`).toBe(false);
});

test('a small overlay in the top-left corner still leaves the top centre for the plate', async ({ page }) => {
  const player = await openHarness(page, [{ id: 'tag', text: 'Hall', anchor: { x: 0, y: 0 }, align: 'start', style: 'label' }]);
  await player.getByRole('button', { name: 'The dog' }).click();
  await expect(player.locator('[data-feedback-plate]')).toHaveAttribute('data-feedback-plate', 'top-center');
});

test('crossing the phone breakpoint with feedback showing keeps the same live region and only moves it', async ({ page }) => {
  await openPartyTable(page, { width: 1920, height: 1080 });
  await page.getByRole('button', { name: 'The bowl of sweets', exact: true }).click();
  await expect(feedback(page)).toHaveAttribute('data-feedback-plate', 'top-center');
  const region = await feedback(page).elementHandle();
  const text = await feedback(page).textContent();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(feedback(page)).toHaveAttribute('data-feedback-plate', 'below');
  expect(await region!.evaluate((el) => el.isConnected && el.getAttribute('data-feedback-plate'))).toBe('below');
  expect(await feedback(page).textContent()).toBe(text);
  expect(await page.getByRole('status').count()).toBe(1);
});

test('reduced motion removes the plate animation; without it the fade runs', async ({ page }) => {
  const animationName = () => feedbackBox(page).evaluate((el) => getComputedStyle(el).animationName);
  await openPartyTable(page, { width: 1920, height: 1080 });
  await page.getByRole('button', { name: 'The bowl of sweets', exact: true }).click();
  await expect(feedbackBox(page)).toBeVisible();
  expect(await animationName()).not.toBe('none');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(await animationName()).toBe('none');
});
