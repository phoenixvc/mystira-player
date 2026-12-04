import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import storyText from '../../content/manor/fire-door.story.yaml?raw';
import taskCopy from './mummysPartyTaskTranslations.json';
import { mummysPartyTaskTranslation } from './mummysPartyTaskTranslations';

const story = parse(storyText) as { scenes: Array<{ id: string; task?: { text: string } }> };

describe('provisional Fire Door task translations', () => {
  it('binds each task only to the exact current scene and English text', () => {
    for (const [sceneId, entry] of Object.entries(taskCopy)) {
      const scene = story.scenes.find((item) => item.id === sceneId);
      expect(scene?.task?.text, sceneId).toBe(entry.en);
      expect(mummysPartyTaskTranslation(sceneId, entry.en)).toEqual(entry.translations);
      expect(mummysPartyTaskTranslation(sceneId, `${entry.en} changed`)).toBeUndefined();
      expect(mummysPartyTaskTranslation('other-scene', entry.en)).toBeUndefined();
      expect(Object.keys(entry.translations).sort()).toEqual(['af', 'de', 'es-MX', 'fr', 'zu'].sort());
    }
  });

  it('does not contain a private audio URL', () => {
    expect(JSON.stringify(taskCopy)).not.toMatch(/\.mp3|audioUrl|clipUrl|https?:\/\//i);
  });

  it('does not invent translations for the three screenshot hazard tasks', () => {
    for (const sceneId of ['spot_corner', 'spot_backdoor', 'spot_lights']) {
      const scene = story.scenes.find((item) => item.id === sceneId);
      expect(scene?.task?.text).toBeTruthy();
      expect(mummysPartyTaskTranslation(sceneId, scene!.task!.text)).toBeUndefined();
    }
  });
});
