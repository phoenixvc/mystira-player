import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import storyText from '../../content/manor/fire-door.story.yaml?raw';
import { mummysPartyIdleReminder } from './mummysPartyIdleReminders';

type Scene = {
  id: string;
  task?: { text: string };
  objects?: Array<{ id: string; label: string; reveal?: { text: string } }>;
  practice?: { answer?: { object?: string } };
};
const story = parse(storyText) as { scenes: Scene[] };
const scene = (id: string) => story.scenes.find((item) => item.id === id);
const expected = [
  ['spot_corner', 'Take another look around this corner.'],
  ['spot_backdoor', 'Look closely near the back door.'],
  ['spot_lights', 'Take another look near the lights.'],
] as const;

describe('Fire Door answer-neutral idle reminders', () => {
  it.each(expected)('binds only to the current exact task in %s', (sceneId, reminder) => {
    const scene = story.scenes.find((item) => item.id === sceneId);
    expect(scene?.task?.text).toBeTruthy();
    expect(mummysPartyIdleReminder(sceneId, scene!.task!.text)).toBe(reminder);
    expect(mummysPartyIdleReminder(sceneId, `${scene!.task!.text} changed`)).toBeUndefined();
    expect(mummysPartyIdleReminder('other-scene', scene!.task!.text)).toBeUndefined();
  });

  it('does not expose the prior answer cues or unrelated practice hints', () => {
    expect(JSON.stringify(expected)).not.toMatch(/paper|hot|plugged|socket|blocked/i);
    expect(mummysPartyIdleReminder('q1', 'Tap where to look.')).toBeUndefined();
  });
});

/**
 * The banned-word check above pins today's copy against a fixed list. This derives the forbidden
 * words from the story data instead, so new or reworded copy is checked against the actual answer
 * rather than against a list someone has to remember to extend.
 */
const STOP = new Set(['a', 'an', 'the', 'is', 'it', 'in', 'on', 'at', 'of', 'to', 'by', 'and', 'or',
  'this', 'that', 'with', 'for', 'can', 'are', 'be', 'you', 'your', 'us', 'we']);
const words = (text: string) =>
  (text.toLowerCase().match(/[a-z]+/g) ?? []).filter((word) => !STOP.has(word));

const HINT_SCENES = ['spot_corner', 'spot_backdoor', 'spot_lights'] as const;

describe('Fire Door idle reminders disclose nothing about the target', () => {
  it.each(HINT_SCENES)('%s names nothing the task did not already name', (sceneId) => {
    const node = scene(sceneId);
    expect(node, sceneId).toBeDefined();
    const targetId = node!.practice?.answer?.object;
    const target = node!.objects?.find((item) => item.id === targetId);
    expect(target, `${sceneId} has a resolvable answer object`).toBeDefined();

    const reminder = mummysPartyIdleReminder(sceneId, node!.task!.text);
    expect(reminder, sceneId).toBeDefined();

    // A reminder word may overlap the target only where the task text already gave the child
    // that word -- repeating the question is fine, narrowing the answer is not.
    const alreadyInTask = new Set(words(node!.task!.text));
    const targetWords = new Set([...words(target!.label), ...words(target!.reveal?.text ?? '')]);
    const leaked = words(reminder!).filter((word) => targetWords.has(word) && !alreadyInTask.has(word));
    expect(leaked, `${sceneId} leaks target words`).toEqual([]);
  });

  it.each(HINT_SCENES)('%s uses no number, which would single out a countable target', (sceneId) => {
    const reminder = mummysPartyIdleReminder(sceneId, scene(sceneId)!.task!.text)!;
    expect(reminder).not.toMatch(/\d/);
    expect(reminder.toLowerCase()).not.toMatch(/\b(one|two|three|four|five|six|many|every|all|both)\b/);
  });

  it('serves nothing for a scene that authored no reminder', () => {
    const table = scene('spot_table');
    expect(table?.task?.text, 'spot_table still exists').toBeTruthy();
    expect(mummysPartyIdleReminder('spot_table', table!.task!.text)).toBeUndefined();
  });
});
