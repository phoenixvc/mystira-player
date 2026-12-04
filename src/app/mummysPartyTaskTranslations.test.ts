import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import storyText from '../../content/manor/fire-door.story.yaml?raw';
import taskCopy from './mummysPartyTaskTranslations.json';
import { mummysPartyTaskTranslation } from './mummysPartyTaskTranslations';

const story = parse(storyText) as { scenes: Array<{ id: string; task?: { text: string } }> };
const scene = (id: string) => story.scenes.find((item) => item.id === id);

const LOCALES = ['af', 'de', 'es-MX', 'fr', 'zu'] as const;

/**
 * Held out of the UI on purpose. Both tasks tell the child to tap "Done", but the Player renders
 * that button from a hard-coded English literal (InspectView.tsx, SequenceView.tsx), so every
 * translated label names a word that is not on screen. Story decision D1 decides whether the copy
 * quotes the English literal or the button is localised; until then these two must not bind.
 */
const HELD_PENDING_DONE_DECISION = ['max_s2_06', 'max_s3_11'];

describe('provisional Fire Door task translations', () => {
  it('binds each task only to the exact current scene and English text', () => {
    for (const [sceneId, entry] of Object.entries(taskCopy)) {
      expect(scene(sceneId)?.task?.text, sceneId).toBe(entry.en);
      expect(mummysPartyTaskTranslation(sceneId, entry.en)).toEqual(entry.translations);
      expect(mummysPartyTaskTranslation(sceneId, `${entry.en} changed`)).toBeUndefined();
      expect(mummysPartyTaskTranslation('other-scene', entry.en)).toBeUndefined();
      expect(Object.keys(entry.translations).sort()).toEqual([...LOCALES].sort());
    }
  });

  it('covers every authored task scene except the ones held by decision D1', () => {
    const authored = story.scenes.filter((item) => item.task?.text).map((item) => item.id);
    const bound = Object.keys(taskCopy);
    // A newly authored task scene must be translated or explicitly held, never silently missed.
    expect([...authored].sort()).toEqual([...bound, ...HELD_PENDING_DONE_DECISION].sort());
    expect(bound).toHaveLength(33);
    expect(bound.length * LOCALES.length).toBe(165);
  });

  it('keeps the held "Done" rows out of the UI entirely', () => {
    for (const sceneId of HELD_PENDING_DONE_DECISION) {
      // The scene still exists and still says "Done" -- that is why it is held.
      expect(scene(sceneId)?.task?.text, sceneId).toContain('Done');
      expect(taskCopy).not.toHaveProperty(sceneId);
      expect(mummysPartyTaskTranslation(sceneId, scene(sceneId)!.task!.text)).toBeUndefined();
    }
  });

  it('translates the three screenshot hazard tasks', () => {
    // Superseded the earlier assertion that these returned undefined: that was correct only while
    // Story had supplied no copy for them. Story source: mystira-workspace 72220f4f3.
    for (const sceneId of ['spot_corner', 'spot_backdoor', 'spot_lights']) {
      const text = scene(sceneId)?.task?.text;
      expect(text, sceneId).toBeTruthy();
      const translations = mummysPartyTaskTranslation(sceneId, text!);
      expect(translations, sceneId).toBeDefined();
      expect(Object.keys(translations!).sort()).toEqual([...LOCALES].sort());
    }
    expect(mummysPartyTaskTranslation('spot_corner', scene('spot_corner')!.task!.text)?.af)
      .toBe('Soek die brandgevaar in hierdie hoek. Tik daarop.');
  });

  it('renders the same English identically wherever it is reused', () => {
    const byEnglish = new Map<string, string[]>();
    for (const [sceneId, entry] of Object.entries(taskCopy)) {
      byEnglish.set(entry.en, [...(byEnglish.get(entry.en) ?? []), sceneId]);
    }
    for (const [english, sceneIds] of byEnglish) {
      if (sceneIds.length < 2) continue;
      const first = taskCopy[sceneIds[0] as keyof typeof taskCopy].translations;
      for (const sceneId of sceneIds.slice(1)) {
        expect(taskCopy[sceneId as keyof typeof taskCopy].translations, english).toEqual(first);
      }
    }
  });

  it('binds no voice, clip or private media', () => {
    const serialised = JSON.stringify(taskCopy);
    expect(serialised).not.toMatch(/\.mp3|\.wav|audioUrl|clipUrl|https?:\/\//i);
    expect(serialised).not.toMatch(/"(voice|speaker|clip|narration|audio)"/i);
    for (const entry of Object.values(taskCopy)) {
      expect(Object.keys(entry).sort()).toEqual(['en', 'translations']);
    }
  });
});
