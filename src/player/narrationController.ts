import { startAudioClock } from './audioClock';

export type NarrationState = 'started' | 'paused' | 'resumed' | 'ended' | 'stopped' | 'failed';

/** Where the current clip stands. `blocked` means the browser refused to start it (autoplay policy). */
export type NarrationStatus = 'idle' | 'playing' | 'paused' | 'ended' | 'blocked' | 'failed';

export type NarrationClock = { key: string; elapsedMs: number; durationMs?: number };

export type UnplayableReason = 'error' | 'rejected' | 'blocked';

export type NarrationClip = {
  /** Identifies the line; the clock carries it so the reader can ignore a clock from another line. */
  key: string;
  url: string;
  /** The clip played to its natural end. */
  onEnded?: () => void;
  /** The clip cannot play (`error`, `rejected`) or the browser refused to start it (`blocked`). */
  onUnplayable?: (reason: UnplayableReason) => void;
};

type Options = {
  /** Called with the clip position while it plays, and with `undefined` whenever there is no running clock. */
  onClock?: (clock: NarrationClock | undefined) => void;
};

/**
 * Owns the single audio element for the line being narrated. Plain TypeScript: the Player supplies callbacks.
 * `resume` and `seek` reuse the same element; only `play` creates one, and `stop` releases it.
 */
export class NarrationController {
  private sound: HTMLAudioElement | undefined;
  private clip: NarrationClip | undefined;
  private current: NarrationStatus = 'idle';
  private stopFrames: (() => void) | undefined;
  private readonly listeners = new Set<(state: NarrationState) => void>();

  constructor(private readonly options: Options = {}) {}

  get status(): NarrationStatus { return this.current; }

  /** Clip position in milliseconds while a clip is playing; `undefined` otherwise. */
  get clockMs(): number | undefined {
    return this.sound && this.current === 'playing' ? this.sound.currentTime * 1000 : undefined;
  }

  onState(listener: (state: NarrationState) => void): () => void {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  }

  /** Starts a clip on a new audio element. A clip that is still held from an earlier line is released first, silently. */
  play(clip: NarrationClip): void {
    this.release();
    const sound = new Audio(clip.url);
    this.sound = sound;
    this.clip = clip;
    this.current = 'playing';
    sound.onplay = () => { if (this.sound !== sound) return; this.endClock(); this.tick(); this.stopFrames = startAudioClock(() => this.tick()); };
    sound.ontimeupdate = () => { if (this.sound === sound) this.tick(); };
    sound.onpause = () => { if (this.sound !== sound) return; this.endClock(); this.options.onClock?.(undefined); };
    sound.onended = () => {
      if (this.sound !== sound) return;
      this.endClock();
      this.options.onClock?.(undefined);
      this.current = 'ended';
      this.emit('ended');
      clip.onEnded?.();
    };
    sound.onerror = () => { if (this.sound === sound && this.current !== 'failed') this.fail('error'); };
    this.emit('started');
    this.startPlayback(sound);
  }

  /** Pauses and keeps the position. The highlight clears because the clock stops. */
  pause(): void {
    if (!this.sound || this.current !== 'playing') return;
    this.current = 'paused';
    this.sound.pause();
    this.endClock();
    this.options.onClock?.(undefined);
    this.emit('paused');
  }

  /** Continues the same element from the kept position. Never creates an audio element. */
  resume(): void {
    if (!this.sound || this.current !== 'paused') return;
    this.current = 'playing';
    this.emit('resumed');
    this.startPlayback(this.sound);
  }

  /** Moves the playhead of the current element; plays when it was paused, finished or blocked. Never changes the line. */
  seek(startMs: number): void {
    const sound = this.sound;
    if (!sound || this.current === 'idle' || this.current === 'failed') return;
    sound.currentTime = startMs / 1000;
    if (this.current === 'playing' && !sound.paused) return;
    // From a pause this continues the clip; after the end or a blocked start it begins playback again.
    const state: NarrationState = this.current === 'paused' ? 'resumed' : 'started';
    this.current = 'playing';
    this.emit(state);
    this.startPlayback(sound);
  }

  /** Ends playback and releases the element. Reports `stopped` only when a clip was playing or paused. */
  stop(): void {
    const wasActive = this.current === 'playing' || this.current === 'paused';
    this.release();
    if (wasActive) this.emit('stopped');
  }

  private startPlayback(sound: HTMLAudioElement): void {
    void sound.play().catch((reason: unknown) => {
      if (this.sound !== sound) return;
      if (reason instanceof DOMException && reason.name === 'NotAllowedError') {
        this.current = 'blocked';
        this.clip?.onUnplayable?.('blocked');
      } else this.fail('rejected');
    });
  }

  private fail(reason: UnplayableReason): void {
    const clip = this.clip;
    this.endClock();
    this.options.onClock?.(undefined);
    this.current = 'failed';
    this.emit('failed');
    clip?.onUnplayable?.(reason);
  }

  private tick(): void {
    const sound = this.sound;
    const clip = this.clip;
    if (!sound || !clip || this.current !== 'playing') return;
    const durationMs = Number.isFinite(sound.duration) && sound.duration > 0 ? sound.duration * 1000 : undefined;
    this.options.onClock?.({ key: clip.key, elapsedMs: sound.currentTime * 1000, durationMs });
  }

  private endClock(): void {
    this.stopFrames?.();
    this.stopFrames = undefined;
  }

  private release(): void {
    const sound = this.sound;
    this.endClock();
    this.sound = undefined;
    this.clip = undefined;
    this.current = 'idle';
    this.options.onClock?.(undefined);
    if (!sound) return;
    sound.pause();
    sound.onplay = null;
    sound.ontimeupdate = null;
    sound.onpause = null;
    sound.onended = null;
    sound.onerror = null;
    if (typeof sound.removeAttribute === 'function') sound.removeAttribute('src');
    if (typeof sound.load === 'function') sound.load();
  }

  private emit(state: NarrationState): void {
    this.listeners.forEach((listener) => listener(state));
  }
}
