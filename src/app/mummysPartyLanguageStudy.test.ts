import { describe, expect, it } from 'vitest';
import english from './mummysPartyVoiceManifest.json';
import afrikaans from './mummysPartyVoiceManifest.af.json';
import storyRaw from '../../content/manor/fire-door.story.yaml?raw';
import { parse } from 'yaml';
import { createMummysPartyLanguagePair } from './mummysPartyLanguageStudy';

const mummysPartyLanguagePair = createMummysPartyLanguagePair(parse(storyRaw));

describe('Mummy’s Party language study', () => {
  it('pairs every recorded first-lesson line in both languages without using a stale text match', () => {
    const englishDialogue = english.lines.filter((line) => line.lineIndex >= -1);
    const afrikaansDialogue = afrikaans.lines.filter((line) => line.lineIndex >= -1);
    expect(englishDialogue).toHaveLength(20);
    expect(afrikaansDialogue).toHaveLength(20);
    for (const line of englishDialogue) {
      const displayedIndex = line.lineIndex === -1 ? 0 : line.lineIndex;
      const pair = mummysPartyLanguagePair(line.sceneId, displayedIndex, line.text, `/mummys-party/audio/en/${line.file}`);
      expect(pair?.en.text).toBe(line.text);
      expect(pair?.en.audioUrl).toContain(`/audio/en/${line.file}`);
      expect(pair?.af.audioUrl).toMatch(/\/audio\/af\/(ghost|mummy)-[a-f0-9]+\.mp3$/);
      expect(mummysPartyLanguagePair(line.sceneId, displayedIndex, pair!.af.text, pair!.af.audioUrl)?.en.text).toBe(line.text);
      expect(mummysPartyLanguagePair(line.sceneId, displayedIndex, `${line.text} changed`, pair!.en.audioUrl)).toBeUndefined();
      expect(mummysPartyLanguagePair(line.sceneId, displayedIndex, line.text, '/mummys-party/audio/en/stale.mp3')).toBeUndefined();
      expect(mummysPartyLanguagePair(line.sceneId, displayedIndex, line.text, undefined)).toBeUndefined();
    }
    expect(mummysPartyLanguagePair('opening_video', 0, 'caption', '/mummys-party/videos/opening_video.mp4')).toBeUndefined();
  });

  it('offers curated meaning links in both child paths', () => {
    const after = english.lines.find((line) => line.sceneId === 'spot_table_after' && line.lineIndex === 0)!;
    expect(mummysPartyLanguagePair(after.sceneId, 0, after.text, `/mummys-party/audio/en/${after.file}`)?.links.map((link) => link.af)).toContain('geen vlam nie');
    const max = english.lines.find((line) => line.sceneId === 'max_s1_01' && line.lineIndex === 0)!;
    expect(mummysPartyLanguagePair(max.sceneId, 0, max.text, `/mummys-party/audio/en/${max.file}`)?.links.some((link) => link.en === 'fire hazards')).toBe(true);
    expect(mummysPartyLanguagePair(max.sceneId, 0, max.text, `/mummys-party/audio/en/${max.file}`)?.af.words?.length).toBeGreaterThan(0);
    const table = english.lines.find((line) => line.sceneId === 'spot_table' && line.lineIndex === 0)!;
    expect(mummysPartyLanguagePair(table.sceneId, 0, table.text, `/mummys-party/audio/en/${table.file}`)?.en.words?.length).toBeGreaterThan(0);
  });
});
