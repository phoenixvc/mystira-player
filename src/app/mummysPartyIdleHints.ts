/**
 * Dedicated idle-hint field for the Fire Door demo.
 *
 * This is the ONLY approved source of idle-hint copy. It is deliberately separate from
 * `practice.hint`, which is not an idle field at all: `practice.hint` is the first fallback in the
 * WRONG-ANSWER ladder (wrong try n plays `onWrong[n-1]` if present, else `hint`, else the built-in
 * "Not yet. Try again."). Writing idle copy into `practice.hint` silently replaces a scene's
 * wrong-answer message, which is an interaction change wearing a content change's clothes.
 *
 * Source: Story, mystira-workspace `72220f4f3`,
 * docs/reviews/fire-door-idle-hints-story-proposal-2026-12-04.json.
 * Speaker: Ghost, per Yolandi's ruling "The ghost reads all task instructions."
 *
 * Each line is non-answer-revealing by construction: its only content word is the location, which
 * the child has already read in the scene's `task.text`. None names an object, a property unique to
 * the target, or a number, and none eliminates a decoy or pre-empts the scene's `_after` teaching
 * line. See the Story proposal for the recorded five-point leak test per hint.
 *
 * Provisional and unreviewed. Not approved teaching content: pending Yolandi's decision `f3adfccc`,
 * which also holds an Option B that teaches more. English only -- the hints are unapproved source,
 * so no translation is bound here and none should be rendered.
 */
const idleHints: Record<string, string> = {
  spot_corner: 'Take another look around this corner.',
  spot_backdoor: 'Look closely near the back door.',
  spot_lights: 'Take another look near the lights.',
};

/** The dedicated field: the approved idle hint for a scene, or undefined when none is authored. */
export function mummysPartyIdleHint(sceneId: string): string | undefined {
  return idleHints[sceneId];
}

/**
 * Host approval gate for showing an exact hint string on idle.
 *
 * Returns true only when the text is byte-for-byte the scene's approved idle hint. Any other
 * string is refused -- including text the engine surfaces from `practice.hint`, which is
 * wrong-answer copy and must never appear as an idle hint. That refusal is the point: it keeps
 * unapproved copy out of the UI even while the engine still routes a scene's wrong-answer hint
 * through this gate.
 */
export function approvedMummysPartyIdleHint(sceneId: string, exactHintText: string): boolean {
  return idleHints[sceneId] === exactHintText;
}
