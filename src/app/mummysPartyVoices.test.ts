import { describe, expect, it } from 'vitest';
import { attachMummysPartyVoices } from './mummysPartyVoices';

describe('Mummy’s Party voice manifest', () => {
  it('attaches only audio that matches the scene, speaker and current text', () => {
    const story = { scenes: [{ id: 'first', lines: [
      { speaker: 'ghost', text: 'Stay outside.' },
      { speaker: 'mummy', text: 'What now?', audio: 'authored.mp3' },
    ] }] };
    attachMummysPartyVoices(story, 'en', [
      { sceneId: 'first', lineIndex: 0, speaker: 'ghost', text: 'Stay outside.', file: 'ghost-good.mp3' },
      { sceneId: 'first', lineIndex: 0, speaker: 'ghost', text: 'Old wording.', file: 'ghost-stale.mp3' },
      { sceneId: 'first', lineIndex: 1, speaker: 'mummy', text: 'What now?', file: 'mummy.mp3' },
    ]);
    expect(story.scenes[0]?.lines[0]?.audio).toBe('assets/audio/en/ghost-good.mp3');
    expect(story.scenes[0]?.lines[1]?.audio).toBe('authored.mp3');
  });
  it('keeps video dialogue as captions and leaves its audio to the video', () => {
    const story = { scenes: [{ id: 'opening_video', media: { video: 'assets/opening_video.mp4' }, lines: [{ speaker: 'ghost', text: 'Can you make it safe?' }] }] };
    attachMummysPartyVoices(story, 'en', [{ sceneId: 'opening_video', lineIndex: 0, speaker: 'ghost', text: 'Can you make it safe?', file: 'unused.mp3' }]);
    expect(story.scenes[0]?.lines[0]).toEqual({ speaker: 'ghost', text: 'Can you make it safe?' });
  });
  it('attaches narration to a scene whose authored dialogue is empty', () => {
    const story = { scenes: [{ id: 'spot_corner', active_character: 'ghost', description: 'Die hoek met die lamp', media: { video: null, audio: null }, lines: [] }] };
    attachMummysPartyVoices(story, 'af', [{ sceneId: 'spot_corner', lineIndex: -1, speaker: 'ghost', text: 'Die hoek met die lamp', file: 'ghost-corner.mp3' }]);
    expect(story.scenes[0]?.media.audio).toBe('assets/audio/af/ghost-corner.mp3');
  });
  it('binds reveal and question clips only to their exact object, speaker and text', () => {
    const story = { scenes: [
      { id: 'spot_table', active_character: 'ghost', objects: [
        { id: 'lantern', reveal: { text: 'A real candle!', audio: undefined as string | undefined } },
        { id: 'socket', reveal: { text: 'A real candle!', audio: undefined as string | undefined } },
      ] },
      { id: 'q1', assessment: { question: { speaker: 'ghost', text: 'Which one is a fire hazard?', audio: undefined as string | undefined } } },
    ] };
    attachMummysPartyVoices(story, 'en', [
      { sceneId: 'spot_table', lineIndex: -3, objectId: 'socket', speaker: 'witch', text: 'A real candle!', file: 'wrong-speaker.mp3' },
      { sceneId: 'spot_table', lineIndex: -3, objectId: 'lantern', speaker: 'ghost', text: 'Old text', file: 'stale.mp3' },
      { sceneId: 'spot_table', lineIndex: -3, objectId: 'lantern', speaker: 'ghost', text: 'A real candle!', file: 'reveal.mp3' },
      { sceneId: 'q1', lineIndex: -4, speaker: 'witch', text: 'Which one is a fire hazard?', file: 'wrong-question.mp3' },
      { sceneId: 'q1', lineIndex: -4, speaker: 'ghost', text: 'Which one is a fire hazard?', file: 'question.mp3' },
    ]);
    expect(story.scenes[0]?.objects?.[0]?.reveal.audio).toBe('assets/audio/en/reveal.mp3');
    expect(story.scenes[0]?.objects?.[1]?.reveal.audio).toBeUndefined();
    expect(story.scenes[1]?.assessment?.question.audio).toBe('assets/audio/en/question.mp3');
  });
});
