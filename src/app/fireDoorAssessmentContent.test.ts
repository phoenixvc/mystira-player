import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import fireDoorYaml from '../../content/manor/fire-door.story.yaml?raw';
import { LocalEngine } from '../engine/local/LocalEngine';
import { StoryYamlSchema } from '../schema/story-yaml';
import type { Answer, Step } from '../engine/types';

const story = StoryYamlSchema.parse(parse(fireDoorYaml));
const scene = (id: string) => story.scenes.find((item) => item.id === id)!;

function approvedAnswer(step: Step): Answer {
  const interaction = step.node.interaction;
  if (interaction.type === 'continue') return { kind: 'continue' };
  if (interaction.type === 'choices') return { kind: 'choice', choiceId: interaction.local!.correctId };
  if (interaction.type === 'hotspots') return { kind: 'hotspot', hotspotId: interaction.local!.correctId };
  throw new Error(`No approved answer for ${step.node.id}`);
}

describe('Fire Door assessment content supported by the current Player YAML', () => {
  it('keeps the approved intro, three silent research tasks, and corrected Ghost lines', () => {
    expect(scene('assessment_intro').lines).toEqual([
      { speaker: 'ghost', text: 'The witch at Witch’s Poo-tions cooks potions on real fire all day.' },
      { speaker: 'ghost', text: 'Is her shop safe? This time you check it without me.' },
    ]);
    expect(scene('assessment_intro').overlays?.[0]?.text).toBe('Three questions. Only your first try counts. Take your time.');
    for (const id of ['q1_find', 'q2_find', 'q3_find']) expect(scene(id).lines).toEqual([]);
    expect(scene('q1_find').task?.text).toBe('Which rule fits the witch’s table? Tap it.');
    expect(scene('q2_find').task?.text).toBe('What do you ask her?');
    expect(scene('q3_find').task?.text).toBe('Where is the air better? Tap it.');
    expect(scene('q3_find').objects?.find((item) => item.id === 'floor')?.reveal?.text).toBe('Smoke goes up, so get low.');
    expect(scene('q2_verify').lines).toEqual([
      { speaker: 'fire', text: 'Meet outside, away from the building.' },
      { speaker: 'ghost', text: 'Now check the three places.' },
    ]);
    expect(scene('q3_verify').lines).toEqual([{ speaker: 'ghost', text: 'You saw the smoke. Now check the poster.' }]);
    expect(scene('q3_verify').objects?.find((item) => item.id === 'rsmoke')?.reveal?.text).toBe('Smoke? Get low. Keep crawling to the door.');
  });

  it('routes a wrong first Q1 answer through research, then scores only first tries', async () => {
    const engine = new LocalEngine(story, ['choices', 'hotspots', 'sequence', 'inspect']);
    let step = await engine.startSession({ activityId: 'fire_door', players: [{ type: 'Profile', profileId: 'demo_zoe' }], startNodeId: 'assessment' });
    let serial = 0;
    const reply = async (answer: Answer) => {
      step = await engine.respond(step.sessionId, { answerRequestId: `assessment-content-${++serial}`, version: step.version, nodeId: step.node.id, answer });
    };
    expect(step.node.id).toBe('assessment_intro');
    await reply({ kind: 'continue' });
    expect(step.node.id).toBe('q1');
    await reply({ kind: 'choice', choiceId: 'q1_b' });
    for (const id of ['q1_where', 'q1_find', 'q1_verify', 'q1_use']) {
      expect(step.node.id).toBe(id);
      await reply(approvedAnswer(step));
    }
    expect(step.node.id).toBe('q1');
    expect(step.node.type).toBe('check');
    if (step.node.type !== 'check') throw new Error('Q1 retry must remain a check');
    expect(step.node.attempt).toBe(2);
    expect(step.node.scored).toBe(false);
    await reply({ kind: 'choice', choiceId: 'q1_a' });
    for (const [id, choiceId] of [['q2', 'q2_a'], ['q3', 'q3_a']] as const) {
      expect(step.node.id).toBe(id);
      await reply({ kind: 'choice', choiceId });
    }
    expect(step.node.id).toBe('result');
    expect(step.node.type).toBe('result');
    const resumed = await engine.resumeSession(step.sessionId);
    expect(resumed.node.type).toBe('result');
    if (resumed.node.type !== 'result') throw new Error('Assessment must end at result');
    expect(resumed.node.correctFirstTry).toBe(2);
    expect(resumed.node.total).toBe(3);
  });
});
