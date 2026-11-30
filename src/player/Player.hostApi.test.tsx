import { createRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { Player, type NarrationEventDetail, type PlayerHandle } from './Player';
import type { Engine, Step } from '../engine/types';

class FakeAudio {
  static all: FakeAudio[] = [];
  currentTime = 0;
  duration = Number.NaN;
  paused = true;
  onplay?: () => void;
  onpause?: () => void;
  onended?: () => void;
  onerror?: () => void;
  ontimeupdate?: () => void;
  play = vi.fn(() => { this.paused = false; return Promise.resolve(); });
  pause = vi.fn(() => { this.paused = true; });
  constructor(public src: string) { FakeAudio.all.push(this); }
}

const step: Step = {
  sessionId: 'session-1', version: '1', ageGroupId: '6-9', players: [],
  node: {
    type: 'scene', id: 'door', title: 'The door', media: {}, characters: [], speakers: [],
    lines: [{ speakerId: 'ghost', text: 'Fire, fire!', audioUrl: '/clips/en.mp3' }],
    overlays: [], interaction: { type: 'continue' },
  },
};
let engine: Engine;

beforeEach(() => {
  FakeAudio.all = [];
  engine = { startSession: vi.fn().mockResolvedValue(step), resumeSession: vi.fn(), respond: vi.fn() };
  vi.stubGlobal('Audio', FakeAudio);
  vi.stubGlobal('requestAnimationFrame', () => 1);
  vi.stubGlobal('cancelAnimationFrame', () => {});
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('Player host API (React export)', () => {
  it('pauseNarration on the ref handle pauses the playing clip, keeps its position and offers Resume', async () => {
    const ref = createRef<PlayerHandle>();
    render(<Player ref={ref} engine={engine} startRequest={{ activityId: 'story', players: [] }} initialGesture />);
    await waitFor(() => expect(FakeAudio.all).toHaveLength(1));
    const clip = FakeAudio.all[0]!;
    clip.currentTime = 1.5;
    act(() => { ref.current!.pauseNarration(); });
    expect(FakeAudio.all).toHaveLength(1);
    expect(clip.paused).toBe(true);
    expect(clip.currentTime).toBe(1.5);
    expect(screen.getByRole('button', { name: 'Resume' })).toBeDefined();
  });

  it('pauseNarration stops a playing task guide clip and starts no line clip; Replay line still works', async () => {
    const guided: Step = { ...step, node: { type: 'scene', id: 'door', title: 'The door', media: {}, characters: [], speakers: [], lines: [{ speakerId: 'ghost', text: 'Fire, fire!', audioUrl: '/clips/en.mp3' }], overlays: [], interaction: { type: 'continue' }, task: { text: 'Listen.', audioUrl: '/clips/guide.mp3' } } };
    engine = { startSession: vi.fn().mockResolvedValue(guided), resumeSession: vi.fn(), respond: vi.fn() };
    const ref = createRef<PlayerHandle>();
    render(<Player ref={ref} engine={engine} startRequest={{ activityId: 'story', players: [] }} initialGesture />);
    await waitFor(() => expect(FakeAudio.all).toHaveLength(1));
    const guide = FakeAudio.all[0]!;
    expect(guide.src).toBe('/clips/guide.mp3');
    act(() => { ref.current!.pauseNarration(); });
    expect(guide.paused).toBe(true);
    // The browser would fire ended or reject the aborted play; neither may start the first line.
    act(() => { guide.onended?.(); guide.onerror?.(); });
    await act(async () => { await Promise.resolve(); });
    expect(FakeAudio.all).toHaveLength(1);
    act(() => { screen.getByRole('button', { name: 'Replay line' }).click(); });
    await waitFor(() => expect(FakeAudio.all).toHaveLength(2));
    expect(FakeAudio.all[1]!.src).toBe('/clips/guide.mp3');
  });

  it('onNarration receives the same state-only detail shape as the element event', async () => {
    const onNarration = vi.fn<(detail: NarrationEventDetail) => void>();
    const ref = createRef<PlayerHandle>();
    render(<Player ref={ref} engine={engine} startRequest={{ activityId: 'story', players: [] }} initialGesture onNarration={onNarration} />);
    await waitFor(() => expect(FakeAudio.all).toHaveLength(1));
    act(() => { ref.current!.pauseNarration(); });
    expect(onNarration.mock.calls.map(([detail]) => detail.state)).toEqual(['started', 'paused']);
    for (const [detail] of onNarration.mock.calls) {
      expect(Object.keys(detail).sort()).toEqual(['nodeId', 'sessionId', 'state']);
      expect(detail).toMatchObject({ sessionId: 'session-1', nodeId: 'door' });
      for (const value of Object.values(detail)) {
        expect(value).not.toContain('Fire, fire!');
        expect(value).not.toContain('/clips/en.mp3');
      }
    }
  });
});
