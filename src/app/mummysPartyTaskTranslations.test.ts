import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import storyText from '../../content/manor/fire-door.story.yaml?raw';
import taskCopy from './mummysPartyTaskTranslations.json';
import { mummysPartyTaskTranslation } from './mummysPartyTaskTranslations';

const story = parse(storyText) as { scenes: Array<{ id: string; task?: { text: string } }> };

/**
 * Held out of the UI on purpose. Both tasks instruct the child to tap "Done", but the Player
 * renders that button from a hard-coded English literal (InspectView.tsx:45, SequenceView.tsx:59),
 * so every translated instruction names a word that is not on screen in that language. Story
 * decision D1 settles whether the copy quotes the English literal or the button is localised;
 * until it does, these two must not bind. Story source: mystira-workspace 72220f4f3.
 */
const HELD_PENDING_DONE_DECISION = ['max_s2_06', 'max_s3_11'];

describe('provisional Fire Door task translations', () => {
  it('binds each task only to the exact current scene and English text', () => {
    expect(Object.keys(taskCopy)).toHaveLength(33);
    // Every authored task scene is either bound or explicitly held -- never silently missed.
    expect([...Object.keys(taskCopy), ...HELD_PENDING_DONE_DECISION].sort())
      .toEqual(story.scenes.filter((scene) => scene.task).map((scene) => scene.id).sort());
    for (const [sceneId, entry] of Object.entries(taskCopy)) {
      const scene = story.scenes.find((item) => item.id === sceneId);
      expect(scene?.task?.text, sceneId).toBe(entry.en);
      expect(mummysPartyTaskTranslation(sceneId, entry.en)).toEqual(entry.translations);
      expect(mummysPartyTaskTranslation(sceneId, `${entry.en} changed`)).toBeUndefined();
      expect(mummysPartyTaskTranslation('other-scene', entry.en)).toBeUndefined();
      expect(Object.keys(entry.translations).sort()).toEqual(['af', 'de', 'es-MX', 'fr', 'zu'].sort());
    }
  });

  it('keeps the held "Done" rows out of the UI entirely', () => {
    for (const sceneId of HELD_PENDING_DONE_DECISION) {
      const scene = story.scenes.find((item) => item.id === sceneId);
      // The scene still exists and still says "Done" -- that is precisely why it is held.
      expect(scene?.task?.text, sceneId).toContain('Done');
      expect(taskCopy, sceneId).not.toHaveProperty(sceneId);
      expect(mummysPartyTaskTranslation(sceneId, scene!.task!.text), sceneId).toBeUndefined();
    }
  });

  it('does not contain a private audio URL', () => {
    expect(JSON.stringify(taskCopy)).not.toMatch(/\.mp3|audioUrl|clipUrl|https?:\/\//i);
  });

  it('includes the three screenshot hazard tasks from Story’s expanded handoff', () => {
    for (const sceneId of ['spot_corner', 'spot_backdoor', 'spot_lights']) {
      const scene = story.scenes.find((item) => item.id === sceneId);
      expect(scene?.task?.text).toBeTruthy();
      expect(Object.keys(mummysPartyTaskTranslation(sceneId, scene!.task!.text) ?? {})).toHaveLength(5);
    }
  });
});
