/** A box on the stage, as fractions of the stage's width and height. */
export type StageBox = { left: number; top: number; width: number; height: number };

/** Where wrong-answer feedback for a choice or tap goes. `below`: directly under the picture, above the prompt or list. */
export type FeedbackPlacement = 'top-center' | 'top-left' | 'top-right' | 'below';

/**
 * The plate's reserved box, in pixels. The stylesheet caps the plate at these sizes (`.feedbackPlate`), and longer
 * text scrolls inside it, so the box checked here is never smaller than the plate that is drawn.
 */
export const FEEDBACK_PLATE = { maxWidthPx: 448, maxWidthFraction: 0.5, heightPx: 88, insetPx: 12, clearancePx: 8 } as const;

/**
 * Places the plate on the stage. It prefers the top centre, then a free top corner, and never covers a tap target:
 * each candidate must keep `clearancePx` from every target. Phones (where the scene shows the object list), an
 * unmeasured stage, or a stage too small for the plate get `below`. Pure: no DOM.
 */
export function placeFeedback(input: { stage: { width: number; height: number } | undefined; narrow: boolean; targets: readonly StageBox[] }): FeedbackPlacement {
  const { stage, narrow, targets } = input;
  if (narrow || !stage || !(stage.width > 0 && stage.height > 0)) return 'below';
  const { width: W, height: H } = stage;
  const { maxWidthPx, maxWidthFraction, heightPx, insetPx, clearancePx } = FEEDBACK_PLATE;
  const width = Math.min(W * maxWidthFraction, maxWidthPx);
  // Leave at least half the stage height free below the plate, or the plate would crowd the picture.
  if (insetPx + heightPx > H / 2 || width + 2 * insetPx > W) return 'below';
  const candidates: [FeedbackPlacement, number][] = [
    ['top-center', (W - width) / 2],
    ['top-left', insetPx],
    ['top-right', W - insetPx - width],
  ];
  const boxes = targets.map((box) => ({ left: box.left * W, top: box.top * H, right: (box.left + box.width) * W, bottom: (box.top + box.height) * H }));
  for (const [placement, left] of candidates) {
    const plate = { left: left - clearancePx, top: insetPx - clearancePx, right: left + width + clearancePx, bottom: insetPx + heightPx + clearancePx };
    const clear = boxes.every((box) => box.right <= plate.left || box.left >= plate.right || box.bottom <= plate.top || box.top >= plate.bottom);
    if (clear) return placement;
  }
  return 'below';
}
