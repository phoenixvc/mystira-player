import type { NarrationStatus } from '../voice/narrationMachine';

type Props = {
  status: NarrationStatus;
  afrikaans: boolean;
  onPause: () => void;
  onResume: () => void;
};

/** Pause while a recorded clip plays, Resume while it is paused, nothing otherwise. */
export function NarrationControls({ status, afrikaans, onPause, onResume }: Props) {
  if (status !== 'playing' && status !== 'paused') return null;
  const playing = status === 'playing';
  // One button whose label changes, so keyboard focus stays on it between Pause and Resume.
  return <button type="button" onClick={playing ? onPause : onResume}>{playing ? afrikaans ? 'Pouseer' : 'Pause' : afrikaans ? 'Gaan voort' : 'Resume'}</button>;
}
