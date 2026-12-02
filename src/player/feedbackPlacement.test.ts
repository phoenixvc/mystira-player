import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { FEEDBACK_PLATE, placeFeedback, type StageBox } from './feedbackPlacement';

const { maxWidthPx, maxWidthFraction, heightPx, insetPx, clearancePx } = FEEDBACK_PLATE;

/** The plate's pixel box for an on-picture placement, as the stylesheet draws it at most. */
function plateBox(placement: 'top-center' | 'top-left' | 'top-right', W: number) {
  const width = Math.min(W * maxWidthFraction, maxWidthPx);
  const left = placement === 'top-center' ? (W - width) / 2 : placement === 'top-left' ? insetPx : W - insetPx - width;
  return { left, top: insetPx, right: left + width, bottom: insetPx + heightPx };
}

const stage = { width: 1316, height: 735 };
/** A target box in pixels on `stage`, converted to fractions. */
const px = (left: number, top: number, width: number, height: number): StageBox => ({ left: left / stage.width, top: top / stage.height, width: width / stage.width, height: height / stage.height });

describe('placeFeedback', () => {
  // Feature: feedback plate, Property 1: An on-picture plate never comes within the clearance of a target
  it('keeps every on-picture plate inside the stage and at least the clearance away from every target', () => {
    const box = fc.record({ left: fc.double({ min: 0, max: 1, noNaN: true }), top: fc.double({ min: 0, max: 1, noNaN: true }), width: fc.double({ min: 0, max: 0.6, noNaN: true }), height: fc.double({ min: 0, max: 0.6, noNaN: true }) });
    fc.assert(fc.property(fc.integer({ min: 200, max: 2600 }), fc.integer({ min: 150, max: 1500 }), fc.array(box, { maxLength: 8 }), (W, H, targets) => {
      const placement = placeFeedback({ stage: { width: W, height: H }, narrow: false, targets });
      if (placement === 'below') return;
      const plate = plateBox(placement, W);
      expect(plate.left).toBeGreaterThanOrEqual(0);
      expect(plate.right).toBeLessThanOrEqual(W + 1e-9);
      expect(plate.bottom).toBeLessThanOrEqual(H);
      for (const target of targets) {
        const t = { left: target.left * W, top: target.top * H, right: (target.left + target.width) * W, bottom: (target.top + target.height) * H };
        const gap = Math.max(t.left - plate.right, plate.left - t.right, t.top - plate.bottom, plate.top - t.bottom);
        expect(gap).toBeGreaterThanOrEqual(clearancePx - 1e-9);
      }
    }), { numRuns: 300 });
  });

  it('prefers the top centre when it is clear', () => {
    expect(placeFeedback({ stage, narrow: false, targets: [px(300, 470, 60, 55)] })).toBe('top-center');
  });

  it('moves to the top-left corner when only the centre is blocked', () => {
    expect(placeFeedback({ stage, narrow: false, targets: [px(640, 20, 40, 40)] })).toBe('top-left');
  });

  it('moves to the top-right corner when the centre and the left are blocked', () => {
    expect(placeFeedback({ stage, narrow: false, targets: [px(640, 20, 40, 40), px(60, 30, 40, 40)] })).toBe('top-right');
  });

  it('falls back to below the picture when the centre and both corners are blocked', () => {
    expect(placeFeedback({ stage, narrow: false, targets: [px(640, 20, 40, 40), px(60, 30, 40, 40), px(1200, 30, 40, 40)] })).toBe('below');
  });

  it('treats a target exactly at the clearance as clear, and one pixel closer as blocking', () => {
    const plateBottom = insetPx + heightPx;
    expect(placeFeedback({ stage, narrow: false, targets: [px(600, plateBottom + clearancePx, 100, 40)] })).toBe('top-center');
    expect(placeFeedback({ stage, narrow: false, targets: [px(600, plateBottom + clearancePx - 1, 100, 40)] })).not.toBe('top-center');
  });

  it.each<[string, Parameters<typeof placeFeedback>[0]]>([
    ['a phone (narrow)', { stage, narrow: true, targets: [] }],
    ['an unmeasured stage', { stage: undefined, narrow: false, targets: [] }],
    ['a zero-size stage', { stage: { width: 0, height: 0 }, narrow: false, targets: [] }],
    ['a stage too short for the plate', { stage: { width: 800, height: 2 * (insetPx + heightPx) - 1 }, narrow: false, targets: [] }],
    ['a stage too narrow for the plate', { stage: { width: 2 * insetPx, height: 600 }, narrow: false, targets: [] }],
  ])('places the feedback below the picture for %s', (_label, input) => {
    expect(placeFeedback(input)).toBe('below');
  });
});
