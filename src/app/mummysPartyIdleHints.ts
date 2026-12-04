/** Owner-authorized provisional demo clues; only these exact authored scene hints may appear on idle. */
const allowedHints: Record<string, string> = {
  spot_corner: 'Look for paper close to something hot.',
  spot_backdoor: 'Could everyone use both ways out right now?',
  spot_lights: 'Look at how many things are plugged in.',
};

export function approvedMummysPartyIdleHint(sceneId: string, exactHintText: string): boolean {
  return allowedHints[sceneId] === exactHintText;
}
