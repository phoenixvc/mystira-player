/**
 * The foreground arbiter: at most one Player-owned audio source holds the foreground at a time. Player audio spec
 * (`.kiro/specs/player-audio`), task 2.1; requirements 3.1, 3.2, 3.3, 3.7, 7.7 and 7.8. Not wired into the Player yet
 * (that is task 3.1), and no Host interface is added here.
 *
 * The core is pure (`transition`), like `narrationMachine`: it returns the next state and the side effects to run.
 * `ForegroundArbiter` runs those effects on each source's controls and is an external store, like `NarrationPlayer`.
 *
 * Rules:
 * - Rank, highest first: `video`, `clip` (a recorded line or task clip), `sceneClip`, `speech`.
 * - One holder at a time. A holder is `playing` or `paused`; a paused holder still holds the foreground.
 * - A request from a higher rank than the holder is granted and stops the holder. Nothing resumes it automatically.
 * - A request from a lower rank than the holder is refused, whether the holder is playing or paused.
 * - Equal rank: a new request of the same rank replaces the holder, which is stopped. This matches `NarrationPlayer`,
 *   where playing the next line releases the clip of the line before. A paused holder continues only through an
 *   explicit `resume` with its own grant, never through a new request.
 * - `pauseAll` leaves nothing playing: a video or clip is paused and keeps its place; browser speech cannot be paused and
 *   resumed, so it is stopped and released (as `NarrationPlayer.pauseNarration` does). Nothing starts afterwards on its own.
 * - `stopAll` stops and releases the holder.
 * - Mute: while muted every request and every resume is refused. Turning mute on pauses a video and stops any other
 *   source (requirement 7.7: stop narration and speech, pause the video). Turning mute off starts nothing (7.9).
 * - Stale grants (an earlier holder, or a grant from before a stop) are ignored by `paused`, `resume` and `release`.
 */

export type ForegroundSource = 'video' | 'clip' | 'sceneClip' | 'speech';

/** Highest first. */
export const FOREGROUND_RANK: readonly ForegroundSource[] = ['video', 'clip', 'sceneClip', 'speech'];

const rank = (source: ForegroundSource) => FOREGROUND_RANK.length - FOREGROUND_RANK.indexOf(source);

export type Holder = { grant: number; source: ForegroundSource; status: 'playing' | 'paused' };

export type ArbiterState = { holder: Holder | undefined; muted: boolean; nextGrant: number };

export type ArbiterEvent =
  /** A source asks to start. */
  | { type: 'request'; source: ForegroundSource }
  /** The source with this grant paused itself (the child pressed Pause, the tab was hidden). */
  | { type: 'paused'; grant: number }
  /** The child asked the paused source with this grant to continue. */
  | { type: 'resume'; grant: number }
  /** The source with this grant ended, failed or was stopped by its owner. */
  | { type: 'release'; grant: number }
  | { type: 'pauseAll' }
  | { type: 'stopAll' }
  | { type: 'mute'; muted: boolean };

export type ArbiterEffect = { type: 'pause' | 'stop'; grant: number };

export type RequestOutcome = { granted: true; grant: number } | { granted: false; reason: 'muted' | 'outranked' };

export type TransitionResult = { state: ArbiterState; effects: ArbiterEffect[]; outcome?: RequestOutcome; resumed?: boolean };

export const initialArbiterState: ArbiterState = { holder: undefined, muted: false, nextGrant: 1 };

/** Pure: the next state, the effects to run on the sources' controls, and the outcome of a request or resume. */
export function transition(state: ArbiterState, event: ArbiterEvent): TransitionResult {
  const { holder } = state;
  switch (event.type) {
    case 'request': {
      if (state.muted) return { state, effects: [], outcome: { granted: false, reason: 'muted' } };
      if (holder && rank(event.source) < rank(holder.source)) return { state, effects: [], outcome: { granted: false, reason: 'outranked' } };
      const grant = state.nextGrant;
      return {
        state: { ...state, holder: { grant, source: event.source, status: 'playing' }, nextGrant: grant + 1 },
        effects: holder ? [{ type: 'stop', grant: holder.grant }] : [],
        outcome: { granted: true, grant },
      };
    }
    case 'paused':
      if (!holder || holder.grant !== event.grant || holder.status !== 'playing') return { state, effects: [] };
      // Speech cannot be paused and resumed; a speech source that stops of its own accord should release.
      if (holder.source === 'speech') return { state: { ...state, holder: undefined }, effects: [] };
      return { state: { ...state, holder: { ...holder, status: 'paused' } }, effects: [] };
    case 'resume':
      if (state.muted || !holder || holder.grant !== event.grant || holder.status !== 'paused') return { state, effects: [], resumed: false };
      return { state: { ...state, holder: { ...holder, status: 'playing' } }, effects: [], resumed: true };
    case 'release':
      if (!holder || holder.grant !== event.grant) return { state, effects: [] };
      return { state: { ...state, holder: undefined }, effects: [] };
    case 'pauseAll':
      if (!holder || holder.status !== 'playing') return { state, effects: [] };
      if (holder.source === 'speech') return { state: { ...state, holder: undefined }, effects: [{ type: 'stop', grant: holder.grant }] };
      return { state: { ...state, holder: { ...holder, status: 'paused' } }, effects: [{ type: 'pause', grant: holder.grant }] };
    case 'stopAll':
      if (!holder) return { state, effects: [] };
      return { state: { ...state, holder: undefined }, effects: [{ type: 'stop', grant: holder.grant }] };
    case 'mute': {
      if (!event.muted) return { state: { ...state, muted: false }, effects: [] };
      if (!holder) return { state: { ...state, muted: true }, effects: [] };
      if (holder.source === 'video') {
        return holder.status === 'playing'
          ? { state: { ...state, muted: true, holder: { ...holder, status: 'paused' } }, effects: [{ type: 'pause', grant: holder.grant }] }
          : { state: { ...state, muted: true }, effects: [] };
      }
      return { state: { ...state, muted: true, holder: undefined }, effects: [{ type: 'stop', grant: holder.grant }] };
    }
  }
}

/** What the arbiter calls on a source. Each call is a command; the source must not start itself again afterwards. */
export type SourceControl = { pause: () => void; stop: () => void };

export type ArbiterSnapshot = { holder: Readonly<Holder> | undefined; muted: boolean };

/**
 * Runs `transition` and applies its effects to the controls of the sources it granted. An external store for
 * `useSyncExternalStore`. The source starts its own playback only after `request` returns `granted`.
 */
export class ForegroundArbiter {
  private state: ArbiterState = initialArbiterState;
  private snapshot: ArbiterSnapshot = { holder: undefined, muted: false };
  private readonly controls = new Map<number, SourceControl>();
  private readonly listeners = new Set<() => void>();

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };

  getSnapshot = (): ArbiterSnapshot => this.snapshot;

  /** Asks for the foreground. On `granted`, start playback and keep the grant for `paused`, `resume` and `release`. */
  request = (source: ForegroundSource, control: SourceControl): RequestOutcome => {
    const result = this.apply({ type: 'request', source });
    if (result.outcome?.granted) this.controls.set(result.outcome.grant, control);
    return result.outcome!;
  };

  /** The source paused itself. */
  paused = (grant: number): void => { this.apply({ type: 'paused', grant }); };

  /** An explicit, child-initiated resume. Returns false (and the source must stay paused) when it is refused. */
  resume = (grant: number): boolean => this.apply({ type: 'resume', grant }).resumed === true;

  /** The source ended, failed or stopped itself. */
  release = (grant: number): void => { this.apply({ type: 'release', grant }); };

  pauseAll = (): void => { this.apply({ type: 'pauseAll' }); };

  stopAll = (): void => { this.apply({ type: 'stopAll' }); };

  setMuted = (muted: boolean): void => { this.apply({ type: 'mute', muted }); };

  private apply(event: ArbiterEvent): TransitionResult {
    const previous = this.state;
    const result = transition(previous, event);
    this.state = result.state;
    for (const effect of result.effects) {
      const control = this.controls.get(effect.grant);
      if (effect.type === 'stop') this.controls.delete(effect.grant);
      if (effect.type === 'pause') control?.pause(); else control?.stop();
    }
    // A holder that is gone keeps no control: nothing can be paused or stopped through a stale grant.
    if (previous.holder && previous.holder.grant !== result.state.holder?.grant) this.controls.delete(previous.holder.grant);
    if (result.state !== previous) {
      this.snapshot = { holder: result.state.holder, muted: result.state.muted };
      for (const listener of this.listeners) listener();
    }
    return result;
  }
}

/**
 * Drives a `NarrationPlayer` as a foreground source. Its `pauseNarration` already pauses a clip (keeping its place)
 * and stops speech, which is what the arbiter's `pause` means; `stop` releases the clip and cancels speech.
 */
export function narrationControl(player: { pauseNarration: () => void; stop: () => void }): SourceControl {
  return { pause: () => player.pauseNarration(), stop: () => player.stop() };
}
