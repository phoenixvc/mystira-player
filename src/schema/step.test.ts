import { describe, expect, it } from 'vitest';
import fixture from './fixtures/feedback-steps.v1.proposed.json';
import { checkStep, PLAYER_CAPABILITIES } from './step';

// The agreed Host Step fixture: a byte copy of `.kiro/specs/staged-scenes/fixtures/feedback-steps.v1.proposed.json`
// at #71 head 25687c8 (SHA-256 8369AE39…).
type FixtureStep = { case: string; step: Record<string, unknown> & { node: Record<string, unknown> } };
const steps = fixture.steps as unknown as FixtureStep[];
const byCase = (prefix: string) => structuredClone(steps.find((item) => item.case.startsWith(prefix))!.step);

describe('checkStep with the agreed Host fixture', () => {
  it.each(steps.map((item) => [item.case, item.step] as const))('accepts %s and keeps only presentation state', (_name, step) => {
    const checked = checkStep(step);
    expect(checked).toMatchObject({ ok: true });
    const text = JSON.stringify(checked.ok ? checked.step : {});
    for (const key of ['"local"', '"reveal"', 'answerKey', 'branchTargets', 'scoreBuckets', 'delivery_version', 'delivery_directives']) expect(text).not.toContain(key);
  });

  it('keeps the feedback and speaker fields it accepted, rather than dropping them', () => {
    const checked = checkStep(byCase('practice: wrong try'));
    expect(checked.ok && checked.step.node.feedback).toEqual({ outcome: 'wrong', answerId: 'jar', lines: [{ speakerId: 'ghost', text: 'A jar is safe.' }, { speakerId: 'caller', text: 'Look near the heat.' }] });
    expect(checked.ok && checked.step.node.task?.speakerId).toBe('ghost');
  });
});

describe('checkStep rejects instead of discarding', () => {
  it('reports an unknown required capability as unsupported, by name', () => {
    const step = byCase('practice: first');
    step.presentation = { requires: ['speakers.bound@1', 'stage.shots@1', 'stage.motion@1'] };
    expect(checkStep(step)).toMatchObject({ ok: false, reason: 'unsupported', sceneId: 'hazard', missing: ['stage.shots@1', 'stage.motion@1'] });
  });

  it('reports feedback as unsupported to a Player without feedback.lines@1', () => {
    const supported = PLAYER_CAPABILITIES.filter((name) => name !== 'feedback.lines@1');
    expect(checkStep(byCase('practice: wrong try'), supported)).toMatchObject({ ok: false, reason: 'unsupported', missing: ['feedback.lines@1'] });
  });

  it('rejects feedback the Step did not declare, instead of letting the schema drop it', () => {
    const step = byCase('practice: wrong try');
    step.presentation = { requires: ['speakers.bound@1'] };
    expect(checkStep(step)).toMatchObject({ ok: false, reason: 'invalid' });
  });

  it('rejects a bound task speaker the Step did not declare', () => {
    const step = byCase('practice: first');
    delete step.presentation;
    expect(checkStep(step)).toMatchObject({ ok: false, reason: 'invalid' });
  });

  it('rejects a speaker that is not one of the node speakers', () => {
    const step = byCase('practice: wrong try');
    (step.node.feedback as { lines: { speakerId: string }[] }).lines[1]!.speakerId = 'spider';
    expect(checkStep(step)).toMatchObject({ ok: false, reason: 'invalid' });
  });

  it('rejects right-answer feedback that leaves the question open, and wrong feedback that only offers Next', () => {
    const right = byCase('practice: right try');
    right.node.interaction = { type: 'choices', options: [{ id: 'paper', label: 'The papers' }, { id: 'jar', label: 'The jar' }] };
    expect(checkStep(right)).toMatchObject({ ok: false, reason: 'invalid' });
    const wrong = byCase('practice: wrong try');
    wrong.node.interaction = { type: 'continue' };
    expect(checkStep(wrong)).toMatchObject({ ok: false, reason: 'invalid' });
  });

  it('rejects wrong feedback on every interaction that takes no answer: terminal and roll as well as continue', () => {
    const terminal = byCase('practice: wrong try');
    terminal.node.type = 'terminal';
    terminal.node.interaction = { type: 'terminal' };
    expect(checkStep(terminal)).toMatchObject({ ok: false, reason: 'invalid' });
    const roll = byCase('practice: wrong try');
    roll.node.interaction = { type: 'roll', state: 'ready' };
    expect(checkStep(roll)).toMatchObject({ ok: false, reason: 'invalid' });
    const sequence = byCase('practice: wrong try');
    sequence.node.interaction = { type: 'sequence', items: [{ id: 'a', label: 'First' }, { id: 'b', label: 'Second' }, { id: 'c', label: 'Third' }] };
    expect(checkStep(sequence)).toMatchObject({ ok: true });
  });

  it('rejects feedback on a check node, which the Engine judges', () => {
    const check = byCase('check: attempt 1');
    check.node.feedback = { outcome: 'wrong', answerId: 'cup', lines: [{ speakerId: 'ghost', text: 'Not that one.' }] };
    check.presentation = { requires: ['speakers.bound@1', 'feedback.lines@1'] };
    expect(checkStep(check)).toMatchObject({ ok: false, reason: 'invalid' });
  });

  it('rejects a malformed capability name and a malformed node', () => {
    const named = byCase('practice: first');
    named.presentation = { requires: ['Stage Shots'] };
    expect(checkStep(named)).toMatchObject({ ok: false, reason: 'invalid' });
    const node = byCase('result:');
    delete node.node.lines;
    expect(checkStep(node)).toMatchObject({ ok: false, reason: 'invalid', sceneId: 'result' });
  });
});
