import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadLocalDemo } from './localDemo';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import demoVoices from './mummysPartyDemoVoiceManifest.json';

afterEach(() => vi.unstubAllGlobals());

describe('local demo bootstrap', () => {
  it('speaks the exact Ghost alarm line without narrating BEEP at zoe_s3_07', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ mode: 'local', demo: true, interactions: { enabled: ['choices', 'hotspots', 'sequence', 'inspect'] } }) }));
    const demo = await loadLocalDemo('mummys-party');
    const step = await demo.engine.startSession({ activityId: demo.activityId, players: [{ type: 'Profile', profileId: 'demo_zoe' }], startNodeId: 'zoe_s3_07' });
    expect(step.node.id).toBe('zoe_s3_07');
    expect(step.node.lines).toEqual([{ speakerId: 'ghost', text: 'The smoke alarm! Smoke is coming from the kitchen!', audioUrl: '/mummys-party/audio/en/demo-05-05-zoe_s3_07-lines-0-ghost.mp3' }]);
    expect(step.node.lines.some((line) => /BEEP/i.test(line.text))).toBe(false);
    const bytes = readFileSync(resolve(process.cwd(), 'public/mummys-party/audio/en/demo-05-05-zoe_s3_07-lines-0-ghost.mp3'));
    expect(createHash('sha256').update(bytes).digest('hex').toUpperCase()).toBe('6A8A78BEEE11678DB5A643A8E6BC2C2D7239DF13859D1BAECCA9079F865B8A24');
  });
  it('carries only the exact three selected reveal and question recordings', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ mode: 'local', demo: true, interactions: { enabled: ['choices', 'hotspots', 'sequence', 'inspect'] } }) }));
    const demo = await loadLocalDemo('mummys-party');
    const players = [{ type: 'Profile' as const, profileId: 'demo_zoe' }];
    const table = await demo.engine.startSession({ activityId: demo.activityId, players, startNodeId: 'spot_table' });
    expect(table.node.interaction.type).toBe('hotspots');
    if (table.node.interaction.type !== 'hotspots') throw new Error('Expected table hotspots');
    expect(table.node.interaction.spots.find((spot) => spot.id === 'lantern')?.reveal).toMatchObject({ text: 'A real candle! One bump and it tips.', audioUrl: '/mummys-party/audio/en/demo-03-03-spot_table-objects-lantern-reveal-ghost.mp3' });
    expect(table.node.interaction.spots.filter((spot) => spot.id !== 'lantern').every((spot) => !spot.reveal?.audioUrl)).toBe(true);
    let check = await demo.engine.startSession({ activityId: demo.activityId, players, startNodeId: 'assessment' });
    if (check.node.id === 'assessment_intro') check = await demo.engine.respond(check.sessionId, { answerRequestId: 'voice-intro', version: check.version, nodeId: check.node.id, answer: { kind: 'continue' } });
    expect(check.node.type).toBe('check');
    if (check.node.type !== 'check') throw new Error('Expected Q1 check');
    expect(check.node.question).toMatchObject({ speakerId: 'ghost', text: 'Which one is a fire hazard?', audioUrl: '/mummys-party/audio/en/demo-23-23-q1-assessment-question-ghost.mp3' });
    const where = await demo.engine.respond(check.sessionId, { answerRequestId: 'voice-wrong', version: check.version, nodeId: check.node.id, answer: { kind: 'choice', choiceId: 'q1_b' } });
    expect(where.node.interaction.type).toBe('hotspots');
    if (where.node.interaction.type !== 'hotspots') throw new Error('Expected where hotspots');
    expect(where.node.interaction.spots.find((spot) => spot.id === 'poster')?.reveal).toMatchObject({ text: 'The fire service made this poster. They know!', audioUrl: '/mummys-party/audio/en/demo-26-26-q1_where-objects-poster-reveal-ghost.mp3' });
    expect(where.node.interaction.spots.filter((spot) => spot.id !== 'poster').every((spot) => !spot.reveal?.audioUrl)).toBe(true);
    for (const [file, hash] of [
      ['demo-03-03-spot_table-objects-lantern-reveal-ghost.mp3', '2058E7F6BC67A70BF3EDD5B2CB93F1F2CBFDE8D72801A8180A63E2CC4B214982'],
      ['demo-23-23-q1-assessment-question-ghost.mp3', 'B0D35B748D8E1C9D813582DBABB42D5CEF8EFCD150E69B7B896F0874971DB016'],
      ['demo-26-26-q1_where-objects-poster-reveal-ghost.mp3', 'DC4EA68DE875A4189568D783E34B1C0BC247510175236A175F1035461E94B20E'],
    ] as const) {
      const bytes = readFileSync(resolve(process.cwd(), 'public/mummys-party/audio/en', file));
      expect(createHash('sha256').update(bytes).digest('hex').toUpperCase()).toBe(hash);
    }
  });
  it('loads the runtime config and plays the continue-only YAML path', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ mode: 'local', demo: true, interactions: { enabled: [] } }) }));
    const { engine, activityId } = await loadLocalDemo();
    const first = await engine.startSession({ activityId, players: [] });
    expect(first.node.interaction.type).toBe('continue');
    expect(first.node.id).toBe('arrive');
    const next = await engine.respond(first.sessionId, { answerRequestId: 'continue-1', version: first.version, nodeId: first.node.id, answer: { kind: 'continue' } });
    expect(next.node.id).toBe('remember');
  });

  it('exposes assessment and follow-up only when both Spec 2 interactions are enabled', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ mode: 'local', demo: true, interactions: { enabled: ['choices', 'hotspots'] } }) }));
    const demo = await loadLocalDemo();
    expect(demo.assessment?.entries).toEqual({ practice: 'demo:practice', assessment: 'assessment', followUp: 'follow-up' });
    const first = await demo.assessment!.engine.startSession({ activityId: demo.assessment!.activityId, players: [{ type: 'Profile', profileId: demo.assessment!.profiles[0]!.profileId }], startNodeId: demo.assessment!.entries.assessment });
    expect(first.node).toMatchObject({ type: 'check', attempt: 1 });
    const followUp = await demo.assessment!.engine.startSession({ activityId: demo.assessment!.activityId, players: [{ type: 'Profile', profileId: demo.assessment!.profiles[0]!.profileId }], startNodeId: demo.assessment!.entries.followUp });
    expect(followUp.node).toMatchObject({ type: 'check', attempt: 2, scored: false });
  });

  it('exposes the sequence entry only when sequence is enabled and filters to its authored profile', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ mode: 'local', demo: true, interactions: { enabled: ['sequence'] } }) }));
    const demo = await loadLocalDemo();
    expect(demo.assessment?.entries.sequence).toBeTruthy();
    expect(demo.assessment?.entries.practice).toBeUndefined();
    expect(demo.assessment?.entries.assessment).toBeUndefined();
    expect(demo.assessment?.entries.followUp).toBeUndefined();
    expect(demo.assessment?.sequenceProfiles.map((profile) => profile.profileId)).toEqual(['demo_daan']);
    const step = await demo.assessment!.engine.startSession({ activityId: demo.assessment!.activityId, players: [{ type: 'Profile', profileId: 'demo_daan' }], startNodeId: demo.assessment!.entries.sequence });
    expect(step.node.interaction.type).toBe('sequence');
  });

  it('exposes the fictional inspect piece with inspect enabled alone', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ mode: 'local', demo: true, interactions: { enabled: ['inspect'] } }) }));
    const demo = await loadLocalDemo();
    expect(demo.assessment?.entries).toEqual({ inspect: 'demo:inspect' });
    expect(demo.assessment?.inspectProfiles.map((profile) => profile.profileId)).toEqual(['demo_lerato', 'demo_daan']);
    const first = await demo.assessment!.engine.startSession({ activityId: demo.assessment!.activityId, players: [{ type: 'Profile', profileId: 'demo_daan' }], startNodeId: demo.assessment!.entries.inspect });
    expect(first.node.interaction.type).toBe('inspect');
    if (first.node.interaction.type !== 'inspect') throw new Error('Expected inspect');
    const document = first.node.interaction.document;
    expect(document.parts.find((part) => part.role === 'link')?.text).toContain('password');
    for (const part of document.parts) {
      const domains = part.text.match(/\b[a-z][a-z0-9-]*\.[a-z][a-z0-9.-]*\b/gi) ?? [];
      expect(domains.every((domain) => domain.endsWith('.example'))).toBe(true);
    }
    const fixed = await demo.assessment!.engine.startSession({ activityId: demo.assessment!.activityId, players: [{ type: 'Profile', profileId: 'demo_lerato' }], startNodeId: demo.assessment!.entries.inspect });
    const completed = await demo.assessment!.engine.respond(fixed.sessionId, { answerRequestId: 'inspect-only', version: fixed.version, nodeId: fixed.node.id, answer: { kind: 'inspect', partIds: ['link', 'price'] } });
    expect(completed.node).toMatchObject({ type: 'result', title: 'Piece complete' });
  });

  it('opens the full Pumpkin Gate lesson when every core interaction is enabled', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ mode: 'local', demo: true, interactions: { enabled: ['choices', 'hotspots', 'sequence', 'inspect'] } }) }));
    const demo = await loadLocalDemo();
    expect(demo.fullLesson).toBe(true);
    expect(demo.activityId).toBe('pumpkin_gate');
    expect(demo.assessment?.engine).toBe(demo.engine);
    expect(demo.piecesForProfile('demo_lerato')).toEqual([]);
    expect(demo.piecesForProfile('demo_daan')).toHaveLength(5);
    const lerato = await demo.engine.startSession({ activityId: demo.activityId, players: [{ type: 'Profile', profileId: 'demo_lerato' }] });
    expect(lerato.node).toMatchObject({ id: 'who_said_it', interaction: { type: 'choices' } });
    const daanPiece = demo.piecesForProfile('demo_daan')[1]!;
    const daan = await demo.engine.startSession({ activityId: demo.activityId, players: [{ type: 'Profile', profileId: 'demo_daan' }], startNodeId: daanPiece.startSceneId });
    expect(daan.node).toMatchObject({ id: 'how_know_teach', interaction: { type: 'sequence' } });
  });

  it('offers the Mummy’s Party inspect entry only to Max, whose path contains it', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ mode: 'local', demo: true, interactions: { enabled: ['choices', 'hotspots', 'sequence', 'inspect'] } }) }));
    const demo = await loadLocalDemo('mummys-party');
    expect(demo.assessment?.entries.inspect).toBe('demo:inspect');
    expect(demo.assessment?.inspectProfiles.map((profile) => profile.profileId)).toEqual(['demo_max']);
    const step = await demo.assessment!.engine.startSession({ activityId: demo.activityId, players: [{ type: 'Profile', profileId: 'demo_max' }], startNodeId: demo.assessment!.entries.inspect });
    expect(step.node.interaction.type).toBe('inspect');
  });

  it('keeps the authored silent research scene free of description narration', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ mode: 'local', demo: true, interactions: { enabled: ['choices', 'hotspots', 'sequence', 'inspect'] } }) }));
    const demo = await loadLocalDemo('mummys-party');
    const corner = await demo.engine.startSession({ activityId: demo.activityId, players: [{ type: 'Profile', profileId: 'demo_zoe' }], startNodeId: 'spot_corner' });
    expect(corner.node.id).toBe('spot_corner');
    expect(corner.node.lines).toEqual([]);
  });

  it('serves generated Ghost audio on the first non-video Mummy’s Party scene', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ mode: 'local', demo: true, interactions: { enabled: ['choices', 'hotspots', 'sequence', 'inspect'] } }) }));
    const demo = await loadLocalDemo('mummys-party');
    const opening = await demo.engine.startSession({ activityId: demo.activityId, players: [{ type: 'Profile', profileId: 'demo_zoe' }] });
    expect(opening.node.id).toBe('opening_video');
    expect(opening.node.media.video?.url).toContain('/mummys-party/videos/opening_video.mp4');
    expect(opening.node.lines[0]?.audioUrl).toBeUndefined();
    const table = await demo.engine.respond(opening.sessionId, { answerRequestId: 'voice-opening', version: opening.version, nodeId: opening.node.id, answer: { kind: 'continue' } });
    expect(table.node.id).toBe('spot_table');
    const selected = demoVoices.lines.find((line) => line.sceneId === 'spot_table' && line.lineIndex === 0);
    expect(selected?.speaker).toBe('ghost');
    expect(table.node.lines[0]?.text).toBe(selected?.text);
    expect(table.node.lines[0]?.audioUrl).toBe(`/mummys-party/audio/en/${selected?.file}`);
  });

  it.each(['demo_zoe', 'demo_max'])('plays the complete first lesson in Afrikaans for %s', async (profileId) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ mode: 'local', demo: true, interactions: { enabled: ['choices', 'hotspots', 'sequence', 'inspect'] } }) }));
    const demo = await loadLocalDemo('mummys-party', 'af');
    let step = await demo.engine.startSession({ activityId: demo.activityId, players: [{ type: 'Profile', profileId }] });
    const visited: string[] = [];
    for (let index = 0; index < 12 && step.node.id !== 'story-end'; index++) {
      visited.push(step.node.id);
      expect(step.node.title).not.toMatch(/^The |^What changes$/);
      if (step.node.lines.length === 0) {
        expect(['opening_video', 'spot_corner', 'spot_backdoor', 'spot_lights']).toContain(step.node.id);
      } else if (step.node.id !== 'opening_video') {
        const audio = step.node.lines[0]?.audioUrl;
        expect(audio).toMatch(/\/mummys-party\/audio\/af\/(ghost|mummy)-[a-f0-9]+\.mp3$/);
      }
      if (step.node.id === 'spot_table') expect(step.node.lines[0]?.text).toMatch(/brandgevaar/i);
      if (step.node.id === 'max_s1_01') expect(step.node.lines[0]?.text).toContain('brandgevare');
      const interaction = step.node.interaction;
      const answer = interaction.type === 'hotspots' ? { kind: 'hotspot' as const, hotspotId: interaction.local!.correctId }
        : interaction.type === 'choices' ? { kind: 'choice' as const, choiceId: interaction.local!.correctId }
          : { kind: 'continue' as const };
      step = await demo.engine.respond(step.sessionId, { answerRequestId: `${profileId}-af-${index}`, version: step.version, nodeId: step.node.id, answer });
    }
    expect(visited).toHaveLength(10);
    expect(step.node.id).toBe('story-end');
    expect(visited).not.toContain(profileId === 'demo_zoe' ? 'zoe_s2_03' : 'max_s2_06');
  });

  it('keeps Mummy’s Party assessment entries on the same story with partial capabilities', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ mode: 'local', demo: true, interactions: { enabled: ['choices', 'hotspots'] } }) }));
    const demo = await loadLocalDemo('mummys-party');
    expect(demo.assessment?.engine).toBe(demo.engine);
    const step = await demo.assessment!.engine.startSession({ activityId: demo.activityId, players: [{ type: 'Profile', profileId: 'demo_zoe' }], startNodeId: demo.assessment!.entries.assessment });
    expect(step.node.id).toBe('assessment_intro');
  });
});
