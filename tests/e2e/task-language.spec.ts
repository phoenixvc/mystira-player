import { expect, test, type Page } from '@playwright/test';

// The provisional Fire Door task translations, in the built standalone app, at a laptop size and a
// phone portrait size. spot_corner is the scene that matters here: it carries no translation before
// this change, so the second-language control appearing on it is the binding working end to end.
// Story source: mystira-workspace 72220f4f3.

const DESKTOP = { width: 1280, height: 720 };
const PHONE = { width: 390, height: 844 };

const player = (page: Page) => page.getByRole('region', { name: 'Story player' });
const heading = (page: Page) => player(page).getByRole('heading', { level: 1 });

// The advance control renders its arrow with `::after { content: "→" }`, and CSS generated
// content counts towards the accessible name -- so the button is named "Next→", not "Next".
// Anchored at both ends so a future "Next chapter" control cannot satisfy this.
const nextButton = (page: Page) => page.getByRole('button', { name: /^Next\s*→?$/ });

/** Start the lesson and advance to the corner scene by tapping the table's hazard. */
async function toCorner(page: Page, viewport: { width: number; height: number }) {
  await page.setViewportSize(viewport);
  await page.goto('/?story=mummys-party');
  await page.getByRole('button', { name: 'Start lesson' }).click();
  await page.getByRole('button', { name: 'Skip video' }).click();
  await expect(heading(page)).toHaveText('The party table');
  // A stage target is named by its label; a list option adds an arrow.
  await page.getByRole('button', { name: /^The pumpkin lantern( →)?$/ }).click();
  await nextButton(page).click();
  await expect(heading(page)).toHaveText('What changes');
  await nextButton(page).click();
  await expect(heading(page)).toHaveText('The corner with the lamp');
}

// Two comboboxes on the task screen share the accessible name "Second language": the task-prompt
// translation picker this branch binds (Player.tsx:971, no `name`), and the pre-existing dialogue
// second-language bar (Player.tsx:1035, `name="second-language"`). Disambiguate structurally --
// the duplicate label is a real a11y defect, reported on the PR rather than fixed here because it
// belongs to the task-screen change this branch is stacked on.
const secondLanguage = (page: Page) =>
  player(page).locator('select:not([name="second-language"])');

for (const [name, viewport] of [['laptop 1280x720', DESKTOP], ['phone portrait 390x844', PHONE]] as const) {
  test.describe(`${name}`, () => {
    test('offers every supplied locale on a newly bound task scene, and shows the chosen one', async ({ page }) => {
      await toCorner(page, viewport);

      const select = secondLanguage(page);
      // Exactly one task-translation picker, distinct from the dialogue language bar.
      await expect(select).toHaveCount(1);
      await expect(select).toBeVisible();
      await expect(select.locator('option')).toHaveText(['None', 'Afrikaans', 'Deutsch', 'Español', 'Français', 'isiZulu']);

      await select.selectOption('es-MX');
      await expect(player(page).getByText('Encuentra el peligro de incendio en este rincón. Tócalo.')).toBeVisible();

      await select.selectOption('zu');
      await expect(player(page).getByText('Thola ingozi yomlilo kuleli khoneni. Yithinte.')).toBeVisible();
    });

    test('labels the translation as provisional whenever one is shown', async ({ page }) => {
      await toCorner(page, viewport);
      await secondLanguage(page).selectOption('af');
      await expect(player(page).getByText('Soek die brandgevaar in hierdie hoek. Tik daarop.')).toBeVisible();
      // The child-facing copy must never read as approved teaching content.
      await expect(player(page).getByText('Demo translation · review pending')).toBeVisible();
    });

    test('shows no second language until one is chosen', async ({ page }) => {
      await toCorner(page, viewport);
      await expect(secondLanguage(page)).toHaveValue('none');
      await expect(player(page).getByText('Soek die brandgevaar in hierdie hoek. Tik daarop.')).toHaveCount(0);
      await expect(player(page).getByText('Encuentra el peligro de incendio en este rincón. Tócalo.')).toHaveCount(0);
      await expect(player(page).getByText('Demo translation · review pending')).toHaveCount(0);
    });

    test('never shows the superseded answer-revealing idle hint', async ({ page }) => {
      await toCorner(page, viewport);
      // Superseded copy that named the target's own words. It must not reach the child by any
      // route, including the wrong-answer ladder.
      await expect(page.getByText('Look for paper close to something hot.')).toHaveCount(0);
      await page.getByRole('button', { name: /^The armchair( →)?$/ }).click();
      await expect(page.getByText('Look for paper close to something hot.')).toHaveCount(0);
    });
  });
}
