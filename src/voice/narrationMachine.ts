/**
 * The narration state machine. Pure: no DOM, no React, no timers. `NarrationPlayer` feeds it events from the
 * voices and runs the side effects of each change.
 *
 * Convention: `transition` returns the same object when an event does not apply in the current state, so a
 * caller can tell "nothing happened" by reference.
 */

/** Host-facing state carried by `mp-narration` (requirement 8.6). Recorded clips only; see `hostNarrationState`. */
export type NarrationState = 'started' | 'paused' | 'resumed' | 'ended' | 'stopped' | 'failed';

export type NarrationSource = 'recorded' | 'speech';

export type NarrationMachineState =
  | { status: 'idle' }
  /** `blocked`: the browser refused to start the clip (`NotAllowedError`). The clip stays loaded, so seek can start it. */
  | { status: 'playing' | 'paused' | 'ended' | 'blocked' | 'failed'; source: 'recorded'; key: string }
  /** `clipHeld`: speech stands in for a blocked clip that is still loaded and seekable. */
  | { status: 'speaking'; source: 'speech'; key: string; clipHeld: boolean }
  | { status: 'ended' | 'failed'; source: 'speech'; key: string };

export type NarrationStatus = NarrationMachineState['status'];

export type NarrationEvent =
  /** A recorded clip was loaded for line `key` and play was requested. */
  | { type: 'play'; key: string }
  | { type: 'pause' }
  | { type: 'resume' }
  /** A word was activated. `mediaPaused` is the element's own `paused` flag at that moment. */
  | { type: 'seek'; mediaPaused: boolean }
  /**
   * The element fired `pause`. Today this changes no state (the clock stops in `NarrationPlayer`).
   * Seam for task 4.2: an unrequested pause on an element that has not ended becomes `paused`; so does `visibilitychange` to hidden.
   */
  | { type: 'mediaPaused' }
  | { type: 'ended' }
  | { type: 'error' }
  /**
   * `play()` rejected with a `DOMException` name (or `undefined` for a non-DOMException reason).
   * Seam for task 4.2: an `AbortError` after a requested pause or stop should keep that state instead of `failed`.
   */
  | { type: 'rejected'; name: string | undefined }
  | { type: 'stop' }
  | { type: 'speechStarted'; key: string }
  | { type: 'speechEnded' }
  /** Speech is unavailable or the utterance reported an error. */
  | { type: 'speechFailed' };

export const idleState: NarrationMachineState = { status: 'idle' };

const recorded = (status: 'playing' | 'paused' | 'ended' | 'blocked' | 'failed', key: string): NarrationMachineState => ({ status, source: 'recorded', key });

/** True while a recorded clip is loaded and usable, so seek can move it. */
export function clipHeld(state: NarrationMachineState): boolean {
  if (state.status === 'speaking') return state.clipHeld;
  return state.status !== 'idle' && state.source === 'recorded' && state.status !== 'failed';
}

export function transition(state: NarrationMachineState, event: NarrationEvent): NarrationMachineState {
  switch (event.type) {
    case 'play':
      return recorded('playing', event.key);
    case 'pause':
      return state.status === 'playing' ? recorded('paused', state.key) : state;
    case 'resume':
      return state.status === 'paused' ? recorded('playing', state.key) : state;
    case 'seek':
      if (state.status === 'playing') return event.mediaPaused ? recorded('playing', state.key) : state;
      return clipHeld(state) && state.status !== 'idle' ? recorded('playing', state.key) : state;
    case 'mediaPaused':
      return state;
    case 'ended':
      return state.status === 'playing' || state.status === 'paused' ? recorded('ended', state.key) : state;
    case 'error':
      if (state.status === 'speaking') return state.clipHeld ? { ...state, clipHeld: false } : state;
      return clipHeld(state) && state.status !== 'idle' ? recorded('failed', state.key) : state;
    case 'rejected':
      if (state.status !== 'playing' && state.status !== 'paused') return state;
      return recorded(event.name === 'NotAllowedError' ? 'blocked' : 'failed', state.key);
    case 'stop':
      return state.status === 'idle' ? state : idleState;
    case 'speechStarted':
      return { status: 'speaking', source: 'speech', key: event.key, clipHeld: state.status === 'blocked' && state.key === event.key };
    case 'speechEnded':
    case 'speechFailed':
      if (state.status !== 'speaking') return state;
      if (state.clipHeld) return recorded('blocked', state.key);
      return { status: event.type === 'speechEnded' ? 'ended' : 'failed', source: 'speech', key: state.key };
    default: {
      const unknown: never = event;
      return unknown;
    }
  }
}

/**
 * The `mp-narration` state for a change, or `undefined` when the change is not reported. Speech is not reported:
 * whether speech is offered in an embedded Host is open (requirement 7.6), so task 7.1 decides.
 */
export function hostNarrationState(previous: NarrationMachineState, event: NarrationEvent, next: NarrationMachineState): NarrationState | undefined {
  if (next === previous) return undefined;
  switch (event.type) {
    case 'play':
      return 'started';
    case 'resume':
      return 'resumed';
    case 'seek':
      return previous.status === 'paused' ? 'resumed' : 'started';
    case 'pause':
      return 'paused';
    case 'ended':
      return 'ended';
    case 'error':
    case 'rejected':
      return next.status === 'blocked' ? undefined : 'failed';
    case 'stop':
      return previous.status === 'playing' || previous.status === 'paused' ? 'stopped' : undefined;
    case 'mediaPaused':
    case 'speechStarted':
    case 'speechEnded':
    case 'speechFailed':
      return undefined;
    default: {
      const unknown: never = event;
      return unknown;
    }
  }
}
