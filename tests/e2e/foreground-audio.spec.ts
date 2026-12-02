import { expect, test, type Page } from '@playwright/test';
import { parse } from 'yaml';
import { LocalEngine } from '../../src/engine/local/LocalEngine';
import { StoryYamlSchema } from '../../src/schema/story-yaml';
// Player audio spec, task 3.1 (browser). The built element in Chromium: one foreground source at a time, video sound
// behind the gesture gate, language change and scene boundaries. Headless, so it is not real-device acceptance.
// Nothing is added to the production build: the host page and the media are served by page.route.
const HOST_URL = '/__e2e__/foreground-host.html';
const VIDEO_URL = '/__e2e__/fixture-video.wav';
const TASK_URL = '/__e2e__/fixture-task.wav';
const LINE_URL = '/__e2e__/fixture-line.wav';
/** Schema 2.1, two scenes, every 2.0-required scene field present, invented names only. */
const STORY_YAML = `
schema_version: "2.1"
title: Foreground audio browser fixture
description: "Invented fixture for the foreground audio browser check."
image: ""
tags: []
difficulty: Easy
session_length: Short
age_group: "6-9"
minimum_age: 6
core_axes: {}
archetypes: []
characters: []
scenes:
  - id: film
    title: The film
    type: narrative
    active_character: null
    description: The lantern film plays.
    lines:
      - speaker: narrator
        text: The lantern flickers in the hall.
        audio: ${LINE_URL}
    task:
      text: Watch the film.
      audio: ${TASK_URL}
    next_scene: hall
    difficulty: null
    media:
      image: null
      audio: null
      video: ${VIDEO_URL}
    branches: []
    metadata:
      creative_instruction: Invented fixture scene.
  - id: hall
    title: The hall
    type: narrative
    active_character: null
    description: The hall is quiet.
    lines:
      - speaker: narrator
        text: The hall is quiet now.
        audio: ${LINE_URL}
    next_scene: null
    difficulty: null
    media:
      image: null
      audio: null
      video: null
    branches: []
    metadata:
      creative_instruction: Invented fixture scene.
demo:
  profiles:
    - id: demo-child
      display_name: Demo Child
`;

/** A silent 16-bit mono PCM WAV of the given length. No binary is committed. Chromium plays it in a video element too. */
function silentWav(seconds: number, sampleRate = 8000): Buffer {
  const samples = Math.round(seconds * sampleRate);
  const data = samples * 2;
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + data, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(data, 40);
  return Buffer.concat([header, Buffer.alloc(data)]);
}

/** The production compiler's output for the YAML above: the first step and the one after `continue`. */
async function compiledSteps() {
  const story = StoryYamlSchema.parse(parse(STORY_YAML));
  const engine = new LocalEngine(story);
  const first = await engine.startSession({ activityId: story.title, players: [] });
  const second = await engine.respond(first.sessionId, { answerRequestId: 'fixture-1', version: first.version, nodeId: first.node.id, answer: { kind: 'continue' }, playerId: first.activePlayerId });
  return [first, second];
}

function hostPage(steps: unknown[]): string {
  const json = JSON.stringify(steps).replace(/</g, '\\u003c');
  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><title>Foreground audio harness</title></head>
<body>
  <main>
    <h1>Foreground audio harness</h1>
    <mystira-player theme="mystira-light" music="host" locale="en" notes="off"></mystira-player>
  </main>
  <script type="application/json" id="steps">${json}</script>
  <script type="module">
    import '/mystira-player.js';
    const [first, second] = JSON.parse(document.getElementById('steps').textContent);
    const player = document.querySelector('mystira-player');
    player.engine = { startSession: async () => first, resumeSession: async () => first, respond: async () => second };
    // Started by the page itself on load, with no user activation, so the Player's gesture gate starts closed.
    player.start({ activityId: 'fixture', players: [] });
    window.harnessReady = true;
  </script>
</body>
</html>`;
}

/** Keeps every clip the player creates, so the test reads each one's own state. */
async function trackClips(page: Page) {
  await page.addInitScript(() => {
    const Original = window.Audio;
    const clips: HTMLAudioElement[] = [];
    Object.assign(window, { clips });
    function Tracked(this: unknown, ...args: ConstructorParameters<typeof Audio>) {
      const clip = new Original(...args);
      clips.push(clip);
      return clip;
    }
    Tracked.prototype = Original.prototype;
    window.Audio = Tracked as unknown as typeof Audio;
  });
}

const player = (page: Page) => page.locator('mystira-player');
/** Every clip the Player made: its file and whether it is playing. */
const clips = (page: Page) => page.evaluate(() => (window as unknown as { clips: HTMLAudioElement[] }).clips.map((clip) => ({ src: new URL(clip.src || 'about:blank').pathname, playing: !clip.paused })));
const videoPlaying = (page: Page) => page.evaluate(() => {
  const video = document.querySelector('mystira-player')?.shadowRoot?.querySelector('video');
  return video ? !video.paused : undefined;
});
/** The browser's play(), as the video's own Play control would call it. */
const playVideo = (page: Page) => page.evaluate(() => document.querySelector('mystira-player')!.shadowRoot!.querySelector('video')!.play().catch(() => undefined));

test('Foreground audio: one source at a time, video sound behind the gesture, language change and scene boundary', async ({ page }) => {
  const steps = await compiledSteps();
  await trackClips(page);
  await page.route(`**${HOST_URL}`, (route) => route.fulfill({ contentType: 'text/html', body: hostPage(steps) }));
  for (const url of [VIDEO_URL, TASK_URL, LINE_URL]) await page.route(`**${url}`, (route) => route.fulfill({ contentType: 'audio/wav', body: silentWav(30) }));
  await page.goto(HOST_URL);
  await page.waitForFunction(() => (window as unknown as { harnessReady?: boolean }).harnessReady === true);
  await expect(player(page).getByRole('heading', { name: 'The film' })).toBeVisible();

  // An unclassified video: the line is shown, nothing narrates it, and there are no narration controls.
  await expect(player(page).getByText('The lantern flickers in the hall.', { exact: true })).toBeVisible();
  await expect(player(page).getByRole('button', { name: 'Replay line' })).toHaveCount(0);
  expect(await clips(page)).toEqual([]);

  // No gesture in the Player yet: a play is paused at once.
  await playVideo(page);
  await expect.poll(() => videoPlaying(page)).toBe(false);

  // The child's gesture on the video, then Play: the video plays.
  await player(page).locator('video').click({ position: { x: 5, y: 5 } });
  await playVideo(page);
  await expect.poll(() => videoPlaying(page)).toBe(true);

  // Replay instruction stops the video and plays the task clip; playing the video again stops the clip.
  await player(page).getByRole('button', { name: 'Replay instruction' }).click();
  await expect.poll(() => videoPlaying(page)).toBe(false);
  await expect.poll(() => clips(page)).toEqual([{ src: TASK_URL, playing: true }]);
  await playVideo(page);
  await expect.poll(() => videoPlaying(page)).toBe(true);
  await expect.poll(() => clips(page)).toEqual([{ src: TASK_URL, playing: false }]);

  // A language change leaves the playing video alone.
  await player(page).evaluate((element) => element.setAttribute('locale', 'af'));
  await page.waitForTimeout(300);
  expect(await videoPlaying(page)).toBe(true);
  await player(page).evaluate((element) => element.setAttribute('locale', 'en'));

  // Mute pauses the video; unmuting starts nothing.
  await player(page).evaluate((element) => { (element as unknown as { muted: boolean }).muted = true; });
  await expect.poll(() => videoPlaying(page)).toBe(false);
  await player(page).evaluate((element) => { (element as unknown as { muted: boolean }).muted = false; });
  await page.waitForTimeout(300);
  expect(await videoPlaying(page)).toBe(false);
  expect((await clips(page)).filter((clip) => clip.playing)).toEqual([]);
  await playVideo(page);
  await expect.poll(() => videoPlaying(page)).toBe(true);

  // The scene boundary: the old video goes, and the next scene's line takes the foreground alone.
  await player(page).getByRole('button', { name: 'Skip video' }).click();
  await expect(player(page).getByRole('heading', { name: 'The hall' })).toBeVisible();
  expect(await videoPlaying(page)).toBeUndefined();
  await expect.poll(async () => (await clips(page)).filter((clip) => clip.playing)).toEqual([{ src: LINE_URL, playing: true }]);
});
