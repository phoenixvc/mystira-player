import { describe, expect, it } from 'vitest';
import { approvedMummysPartyIdleHint } from './mummysPartyIdleHints';

describe('provisional Fire Door idle hints', () => {
  it.each([
    ['spot_corner', 'Look for paper close to something hot.'],
    ['spot_backdoor', 'Could everyone use both ways out right now?'],
    ['spot_lights', 'Look at how many things are plugged in.'],
  ])('accepts only exact approved copy for %s', (sceneId, hint) => {
    expect(approvedMummysPartyIdleHint(sceneId, hint)).toBe(true);
    expect(approvedMummysPartyIdleHint(sceneId, `${hint} changed`)).toBe(false);
    expect(approvedMummysPartyIdleHint('other-scene', hint)).toBe(false);
  });

  it('does not expose a different authored hint', () => {
    expect(approvedMummysPartyIdleHint('q1', 'The answer is on the poster.')).toBe(false);
  });
});
