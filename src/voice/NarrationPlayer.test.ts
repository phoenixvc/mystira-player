import fc from 'fast-check';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NarrationPlayer, type NarrationLine } from './NarrationPlayer';
import type { SpeechClip } from './SpeechVoice';
import type { Voice, VoiceEvents } from './Voice';

class FakeAudio {
  static all: FakeAudio[] = [];
  onplay: (() => void) | null = null;
  ontimeupdate: (() => void) | null = null;
  onpause: (() => void) | null = null;
  onended: (() => void) | null = null;
  onerror: (() => void) | null = null;
  currentTime = 0;
  duration = Number.NaN;
  paused = true;
  play = vi.fn(() => { this.paused = false; return Promise.resolve(); });
  pause = vi.fn(() => { this.paused = true; });
  removeAttribute = vi.fn();
  load = vi.fn();
  constructor(public src: string) { FakeAudio.all.push(this); }
}

class FakeSpeech implements Voice<SpeechClip> {
  loads: { clip: SpeechClip; events: VoiceEvents }[] = [];
  play = vi.fn(() => Promise.resolve());
  stop = vi.fn();
  load(clip: SpeechClip, events: VoiceEvents) { this.loads.push({ clip, events }); }
  pause() {}
  resume() { return Promise.resolve(); }
  seek() {}
  positionMs = undefined;
  durationMs = undefined;
  paused = false;
}

const flush = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
const line = (key: string, extra: Partial<NarrationLine> = {}): NarrationLine => ({ key, text: `text ${key}`, locale: 'en', audioUrl: `/${key}.mp3`, ...extra });
const current = () => FakeAudio.all[FakeAudio.all.length - 1]!;

beforeEach(() => {
  FakeAudio.all = [];
  vi.stubGlobal('Audio', FakeAudio);
  // No animation frames: elapsed time is read on `onplay` and `ontimeupdate` only.
  vi.stubGlobal('requestAnimationFrame', undefined);
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('pause and resume', () => {
  // Feature: read-to-me-pilot, Property 7: Pause then resume reuses the audio element
  // Validates: Requirements 5.2, 5.3
  it('reuses one audio element and resumes at the position it paused at', async () => {
    await fc.assert(fc.asyncProperty(fc.array(fc.integer({ min: 0, max: 5000 }), { minLength: 1, maxLength: 6 }), async (advances) => {
      FakeAudio.all = [];
      const player = new NarrationPlayer({ speech: new FakeSpeech() });
      player.playLine(line('a'));
      const audio = current();
      audio.onplay?.();
      let position = 0;
      for (const advance of advances) {
        position += advance;
        audio.currentTime = position / 1000;
        player.pause();
        audio.onpause?.();
        const pausedAt = audio.currentTime;
        player.resume();
        await Promise.resolve();
        audio.onplay?.();
        expect(audio.currentTime).toBe(pausedAt);
        expect(player.getSnapshot().status).toBe('playing');
        expect(player.getSnapshot().elapsedMs).toBe(pausedAt * 1000);
      }
      expect(FakeAudio.all).toHaveLength(1);
      expect(audio.play).toHaveBeenCalledTimes(1 + advances.length);
      player.stop();
    }), { numRuns: 25 });
  });
});

describe('host state', () => {
  it('reports each state of a clip from start to end', async () => {
    const states: string[] = [];
    const player = new NarrationPlayer({ speech: new FakeSpeech(), onNarrationState: (state) => states.push(state) });
    player.playLine(line('a'));
    await flush();
    player.pause();
    player.resume();
    current().onended?.();
    expect(states).toEqual(['started', 'paused', 'resumed', 'ended']);
  });

  it('reports stopped when a playing clip is stopped, and nothing when stopped from idle', () => {
    const states: string[] = [];
    const player = new NarrationPlayer({ speech: new FakeSpeech(), onNarrationState: (state) => states.push(state) });
    player.stop();
    expect(states).toEqual([]);
    player.playLine(line('a'));
    player.stop();
    expect(states).toEqual(['started', 'stopped']);
  });
});

describe('rejected play', () => {
  async function playRejected(reason: unknown) {
    const states: string[] = [];
    const player = new NarrationPlayer({ speechFallback: false, onNarrationState: (state) => states.push(state) });
    vi.stubGlobal('Audio', class extends FakeAudio { constructor(src: string) { super(src); this.play = vi.fn(() => Promise.reject(reason)); } });
    player.playLine(line('a'));
    await flush();
    return { player, states };
  }

  it('blocks on NotAllowedError without reporting failed', async () => {
    const { player, states } = await playRejected(new DOMException('no', 'NotAllowedError'));
    expect(player.getSnapshot().status).toBe('blocked');
    expect(states).toEqual(['started']);
  });

  it.each([new DOMException('x', 'NotSupportedError'), new Error('x')])('fails on any other rejection (%s)', async (reason) => {
    const { player, states } = await playRejected(reason);
    expect(player.getSnapshot().status).toBe('failed');
    expect(states).toEqual(['started', 'failed']);
  });
});

describe('speech fallback', () => {
  const blockedAudio = () => vi.stubGlobal('Audio', class extends FakeAudio {
    constructor(src: string) { super(src); this.play = vi.fn(() => Promise.reject(new DOMException('no', 'NotAllowedError'))); }
  });

  it('speaks a blocked clip once', async () => {
    blockedAudio();
    const speech = new FakeSpeech();
    const player = new NarrationPlayer({ speech });
    player.playLine(line('a'));
    await flush();
    expect(speech.loads).toHaveLength(1);
    expect(speech.play).toHaveBeenCalledTimes(1);
    speech.loads[0]!.events.onEnded?.();
    expect(speech.loads).toHaveLength(1);
    expect(player.getSnapshot().status).toBe('blocked');
  });

  it('speaks a clip that fails once', () => {
    const speech = new FakeSpeech();
    const player = new NarrationPlayer({ speech });
    player.playLine(line('a'));
    current().onerror?.();
    current().onerror?.();
    expect(speech.loads).toHaveLength(1);
    expect(speech.loads[0]!.clip.text).toBe('text a');
  });

  it('does not speak a blocked or failed clip when the fallback is off', async () => {
    blockedAudio();
    const speech = new FakeSpeech();
    const player = new NarrationPlayer({ speech, speechFallback: false });
    player.playLine(line('a'));
    await flush();
    player.playLine(line('b'));
    current().onerror?.();
    expect(speech.loads).toHaveLength(0);
  });
});

describe('snapshot', () => {
  it('stays the same object between frames when nothing changed', () => {
    const player = new NarrationPlayer({ speech: new FakeSpeech() });
    player.playLine(line('a'));
    const audio = current();
    audio.currentTime = 1;
    audio.onplay?.();
    const first = player.getSnapshot();
    const listener = vi.fn();
    player.subscribe(listener);
    audio.ontimeupdate?.();
    audio.ontimeupdate?.();
    expect(player.getSnapshot()).toBe(first);
    expect(listener).not.toHaveBeenCalled();
    audio.currentTime = 2;
    audio.ontimeupdate?.();
    expect(player.getSnapshot()).not.toBe(first);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('keeps durationMs through pause and end', () => {
    const player = new NarrationPlayer({ speech: new FakeSpeech() });
    player.playLine(line('a'));
    const audio = current();
    audio.duration = 12;
    audio.onplay?.();
    expect(player.getSnapshot().durationMs).toBe(12000);
    player.pause();
    expect(player.getSnapshot()).toMatchObject({ status: 'paused', durationMs: 12000 });
    player.resume();
    audio.onended?.();
    expect(player.getSnapshot()).toMatchObject({ status: 'ended', durationMs: 12000 });
  });
});

describe('stop', () => {
  it('pauses the element, clears its handlers and releases src', () => {
    const player = new NarrationPlayer({ speech: new FakeSpeech() });
    player.playLine(line('a'));
    const audio = current();
    player.stop();
    expect(audio.pause).toHaveBeenCalled();
    expect([audio.onplay, audio.ontimeupdate, audio.onpause, audio.onended, audio.onerror]).toEqual([null, null, null, null, null]);
    expect(audio.removeAttribute).toHaveBeenCalledWith('src');
    expect(audio.load).toHaveBeenCalled();
    expect(player.getSnapshot().status).toBe('idle');
  });
});

describe('late callbacks', () => {
  it('ignores a clip callback from a previous line', () => {
    const player = new NarrationPlayer({ speech: new FakeSpeech() });
    const firstEnded = vi.fn();
    player.playLine(line('a', { onEnded: firstEnded }));
    const lateEnded = current().onended!;
    const latePause = current().onpause!;
    player.playLine(line('b'));
    lateEnded();
    latePause();
    expect(firstEnded).not.toHaveBeenCalled();
    expect(player.getSnapshot()).toMatchObject({ key: 'b', status: 'playing' });
  });

  it('ignores a speech end from a previous line', () => {
    const speech = new FakeSpeech();
    const player = new NarrationPlayer({ speech });
    const firstEnded = vi.fn();
    player.playLine(line('a', { audioUrl: undefined, onEnded: firstEnded }));
    const late = speech.loads[0]!.events;
    player.playLine(line('b', { audioUrl: undefined }));
    late.onEnded?.();
    late.onError?.();
    expect(firstEnded).not.toHaveBeenCalled();
    expect(player.getSnapshot()).toMatchObject({ key: 'b', status: 'speaking' });
  });
});
describe('review fixes', () => {
  it('keeps paused when the pending play() is aborted by the Player\'s own pause', async () => {
    const rejects: ((reason: unknown) => void)[] = [];
    vi.stubGlobal('Audio', class extends FakeAudio {
      constructor(src: string) { super(src); this.play = vi.fn(() => new Promise<void>((_, reject) => { rejects.push(reject); })); }
    });
    const states: string[] = [];
    const speech = new FakeSpeech();
    const player = new NarrationPlayer({ speech, onNarrationState: (state) => states.push(state) });
    player.playLine(line('a'));
    const audio = current();
    player.pause();
    rejects[0]!(new DOMException('interrupted', 'AbortError'));
    await flush();
    expect(player.getSnapshot().status).toBe('paused');
    expect(states).toEqual(['started', 'paused']);
    expect(speech.loads).toHaveLength(0);
    player.resume();
    expect(FakeAudio.all).toHaveLength(1);
    expect(current()).toBe(audio);
    expect(audio.play).toHaveBeenCalledTimes(2);
    expect(player.getSnapshot().status).toBe('playing');
  });
  it('still fails when the live play() rejects with NotSupportedError', async () => {
    vi.stubGlobal('Audio', class extends FakeAudio {
      constructor(src: string) { super(src); this.play = vi.fn(() => Promise.reject(new DOMException('x', 'NotSupportedError'))); }
    });
    const player = new NarrationPlayer({ speech: new FakeSpeech(), speechFallback: false });
    player.playLine(line('a'));
    await flush();
    expect(player.getSnapshot().status).toBe('failed');
  });
  it('stops speech and ignores its end when a word seeks the held clip', async () => {
    vi.stubGlobal('Audio', class extends FakeAudio {
      constructor(src: string) { super(src); this.play = vi.fn(() => Promise.reject(new DOMException('no', 'NotAllowedError'))); }
    });
    const speech = new FakeSpeech();
    const onEnded = vi.fn();
    const player = new NarrationPlayer({ speech });
    player.playLine(line('a', { onEnded }));
    await flush();
    expect(player.getSnapshot().status).toBe('speaking');
    current().play = vi.fn(() => { current().paused = false; return Promise.resolve(); });
    player.seek(500);
    expect(speech.stop).toHaveBeenCalledTimes(1);
    expect(player.getSnapshot().status).toBe('playing');
    speech.loads[0]!.events.onEnded?.();
    expect(onEnded).not.toHaveBeenCalled();
    expect(player.getSnapshot().status).toBe('playing');
  });
});
