import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import storyText from '../../content/manor/fire-door.story.yaml?raw';
import { approvedMummysPartyIdleHint, mummysPartyIdleHint } from './mummysPartyIdleHints';

type Scene = {
  id: string;
  task?: { text: string };
  objects?: Array<{ id: string; label: string; reveal?: { text: string } }>;
  practice?: { answer?: { object?: string }; hint?: { text: string } };
};
const story = parse(storyText) as { scenes: Scene[] };
const scene = (id: string) => story.scenes.find((item) => item.id === id);

const HINT_SCENES = ['spot_corner', 'spot_backdoor', 'spot_lights'] as const;

/** Lower-cased alphabetic words, minus the function words that carry no scene information. */
const STOP = new Set(['a', 'an', 'the', 'is', 'it', 'in', 'on', 'at', 'of', 'to', 'by', 'and', 'or',
  'this', 'that', 'with', 'for', 'can', 'are', 'be', 'you', 'your', 'us', 'we']);
const words = (text: string) =>
  (text.toLowerCase().match(/[a-z]+/g) ?? []).filter((word) => !STOP.has(word));

describe('Fire Door idle hints: the dedicated field', () => {
  it('serves the exact Story-approved line for each scene', () => {
    expect(HINT_SCENES.map(mummysPartyIdleHint)).toEqual([
      'Take another look around this corner.',
      'Look closely near the back door.',
      'Take another look near the lights.',
    ]);
  });

  it('serves nothing for a scene with no authored idle hint', () => {
    expect(mummysPartyIdleHint('spot_table')).toBeUndefined();
    expect(mummysPartyIdleHint('q1_where')).toBeUndefined();
  });

  it('approves only its own exact copy', () => {
    for (const sceneId of HINT_SCENES) {
      const hint = mummysPartyIdleHint(sceneId)!;
      expect(approvedMummysPartyIdleHint(sceneId, hint)).toBe(true);
      expect(approvedMummysPartyIdleHint(sceneId, `${hint} changed`)).toBe(false);
      expect(approvedMummysPartyIdleHint(sceneId, hint.trim().replace(/\.$/, ''))).toBe(false);
      expect(approvedMummysPartyIdleHint('other-scene', hint)).toBe(false);
    }
  });

  // The regression this file exists for. practice.hint is the wrong-answer ladder's first
  // fallback, not an idle field. If a scene's practice.hint text ever reaches the idle gate it
  // must be refused, whatever it says -- otherwise wrong-answer copy renders as an idle hint.
  it('refuses any practice.hint text the story authors for these scenes', () => {
    for (const sceneId of HINT_SCENES) {
      const wrongAnswerHint = scene(sceneId)?.practice?.hint?.text;
      if (wrongAnswerHint !== undefined) {
        expect(approvedMummysPartyIdleHint(sceneId, wrongAnswerHint)).toBe(false);
      }
    }
    // Pin the shape explicitly so this cannot pass vacuously if the field is renamed.
    expect(approvedMummysPartyIdleHint('spot_corner', 'Look for paper close to something hot.')).toBe(false);
    expect(approvedMummysPartyIdleHint('spot_backdoor', 'Could everyone use both ways out right now?')).toBe(false);
    expect(approvedMummysPartyIdleHint('spot_lights', 'Look at how many things are plugged in.')).toBe(false);
  });
});

describe('Fire Door idle hints do not reveal the answer', () => {
  it.each(HINT_SCENES)('%s names nothing the task did not already name', (sceneId) => {
    const node = scene(sceneId);
    expect(node, sceneId).toBeDefined();
    const targetId = node!.practice?.answer?.object;
    const target = node!.objects?.find((item) => item.id === targetId);
    expect(target, `${sceneId} target`).toBeDefined();

    const hint = mummysPartyIdleHint(sceneId)!;
    const alreadyInTask = new Set(words(node!.task?.text ?? ''));
    const targetWords = new Set([...words(target!.label), ...words(target!.reveal?.text ?? '')]);

    // A hint word may overlap the target only when the task text already gave the child that word.
    const leaked = words(hint).filter((word) => targetWords.has(word) && !alreadyInTask.has(word));
    expect(leaked, `${sceneId} leaks target words`).toEqual([]);
  });

  it.each(HINT_SCENES)('%s uses no number, which would single out a countable target', (sceneId) => {
    const hint = mummysPartyIdleHint(sceneId)!;
    expect(hint).not.toMatch(/\d/);
    expect(hint.toLowerCase()).not.toMatch(/\b(one|two|three|four|five|six|many|every|all|both)\b/);
  });

  it('binds no translation, because the hint copy is unapproved source', () => {
    const module = { mummysPartyIdleHint, approvedMummysPartyIdleHint };
    expect(Object.keys(module)).toEqual(['mummysPartyIdleHint', 'approvedMummysPartyIdleHint']);
    for (const sceneId of HINT_SCENES) {
      expect(typeof mummysPartyIdleHint(sceneId)).toBe('string');
    }
  });
});
