# Design Document: Player audio
## Overview
This design covers how the Mystira Player plays and coordinates audio: video sound, recorded and spoken narration, background music, scene sound effects and interaction tones. It is a DRAFT for Jurie's review. It extends `.kiro/specs/read-to-me-pilot`, adds no code, and changes no schema, content or config file.
The design keeps three kinds of statement apart, and each has its own section below:
- **Verified current behaviour**: what the files named here do today, with a path and line or section, read at the SHAs below.
- **Recommendations**: what this spec proposes. None of it is current fact.
- **Open decisions**: questions with a named owner (Player, Host, Story team, Guardian/Admin). The requirements use WHERE clauses until each is decided.
Sources read (all by direct reading unless marked): Player `dev` 356d6b295fc53f5db1a0dca85b707b11eadead11; Player PR #47 head 82721a5bfcaa471f918fa78eec078e7e36e97681 (open, not merged); `mystira-workspace` `origin/dev` b8dae836852aeb55ba2f4cad7944cd3f8eb43a79 (read with `git show` and `git grep`, nothing checked out). Not read in full, and so not relied on beyond the lines cited: `docs/prd.md` (searched for audio terms; the only relevant line is PR-10 at line 101), the workspace App API controllers and Cosmos persistence between the request DTO and `ScenarioContentResponse`, and `ScenarioApiClient.cs`.
## Verified current behaviour
### Player `dev` at 356d6b2
| # | Fact | Source |
|---|---|---|
| V1 | Media in a scene requires `image`, `audio` and `video`, each `string` or `null`; the object is closed (`additionalProperties: false`). `music` is an optional object (`profile` and `continuity` required) and `null` is not valid. `sound_effects` has no type constraint in the Player mirror ("Engine field. Accepted and ignored by the player"). | `schema/story-schema-2.1.json` (`properties/scenes/items/properties/media`, `.../music`, `.../sound_effects`); `src/schema/story-yaml.ts` lines 55 to 59 and 76 to 83 |
| V2 | The Compiler turns authored `lines` into node lines, each with its own `audio` as `audioUrl`. With no authored lines it makes one narrator line and attaches `media.audio` as `audioUrl`. A scene `task.audio` becomes the task `audioUrl`. | `src/engine/local/compiler.ts` lines 32 to 35 |
| V3 | `media.video` becomes `video: { url, onEnd: 'stop', skippable: true }`, with no poster. `music` becomes `{ profile }` only. `sound_effects` is not compiled. | `compiler.ts` lines 50 and 57; `src/schema/node-base.ts` lines 12 and 17 |
| V4 | The video element has `controls`, `playsInline` and `muted={muted}`. It has no `autoPlay` and no error handler. It advances the scene on end only when `onEnd` is `advance`, which the Compiler never sets. A "Skip video" button shows on a `continue` scene. | `src/player/Player.tsx` lines 515 and 527 |
| V5 | Separate line narration never starts in a scene that has a video, and the narration toggle and Replay line buttons are not shown for such a scene. The Second language selector is hidden too. | `Player.tsx` lines 264, 453, 549, 560, 561; `docs/element-host.md` ("Second language") |
| V6 | A line with `audioUrl` plays through `new Audio(url)`. On `error`, or on a `play()` rejection of any kind (including `NotAllowedError`), the Player calls browser `speechSynthesis` for that line (`lang` `af-ZA` or `en`, the speaker's pitch and rate). Speech completion calls `advanceLine`, which can submit `continue` on an `autoAdvance` scene. | `Player.tsx` lines 269 to 315 |
| V7 | A task clip plays first, then the lines start on its `ended`, `error` or a `play()` rejection. There is no speech fallback for the task text, and the Replay-instruction button swallows errors. | `Player.tsx` lines 316 to 337 |
| V8 | Narration starts on a new step for age groups `1-2` and `3-5` only after a gesture. For other age groups it starts with no gesture check. The standalone app passes `initialGesture`. | `Player.tsx` line 453; `src/app/App.tsx` (the `<Player ... initialGesture ...>` call) |
| V9 | `stopMedia` pauses the current audio, drops the reference without removing its source, cancels all browser speech and pauses the video. It runs on mute, on unmount and on each scene change (`stopMedia(false)`, so the incoming video is not paused). | `Player.tsx` lines 126 to 140, 166, 186, 189 to 191 |
| V10 | Interaction tones are generated: a new `AudioContext` and oscillator per tone, gain 0.025 falling to 0.001 over 0.12 s, context closed on end, silent when muted. | `Player.tsx` lines 149 to 164 |
| V11 | The Element observes a `music` attribute but nothing reads it. `muted` is a property. There is no volume property. `mp-node-enter` carries `music: profile` as a hint. `mp-narration` and `pauseNarration` do not exist on `dev`. | `src/element/mystira-player.tsx` lines 29, 61 to 62, 108; `grep` for `mp-narration` and `pauseNarration` in `src/` returns nothing |
| V12 | The host contract supports host-owned music only. Self-owned music is listed as later work. Video has no readalong layer. | `docs/element-host.md` (last paragraph of the opening section, and the events section); `docs/tech-spec.md` lines 449, 462, 477, 481 |
| V13 | The tech spec says "a video error shows a notice plus the interaction" and that auto-advance may follow "playable dialogue audio" including speech. The code has no video notice (V4) and the pilot spec narrows auto-advance to recorded clips. | `docs/tech-spec.md` lines 418 and 421; `.kiro/specs/read-to-me-pilot/requirements.md` requirement 7.5 |
| V14 | Content steering allows only fields in the schema, and the mirror is protected. The content format documents `music_palette` as "host only" and `music.profile` as a hint to the host. | `.kiro/steering/content.md` and `workflow.md` (rules supplied with this task); `docs/content-format.md` lines 54 and 58 |
### Player PR #47 at 82721a5 (open, not merged)
| # | Fact | Source |
|---|---|---|
| V15 | `NarrationPlayer` plays one line at a time: a recorded clip, or browser speech when the clip cannot play or is blocked (`speechFallback`, default `true`). `RecordedVoice.stop()` pauses the element, clears its handlers, removes `src` and calls `load()`. `SpeechVoice.stop()` cancels the whole browser speech queue. | `src/voice/NarrationPlayer.ts`, `RecordedVoice.ts`, `SpeechVoice.ts` |
| V16 | The state machine has `blocked` (`NotAllowedError`) and `failed` states, and maps changes to `started`, `paused`, `resumed`, `ended`, `stopped`, `failed` (`hostNarrationState`). `mediaPaused` changes no state yet ("seam for task 4.2"). Speech states are not reported to the Host. | `src/voice/narrationMachine.ts` |
| V17 | `Player.tsx` in #47 still returns early from `playLines` for a scene with a video, and still starts narration without a gesture check for ages other than `1-2` and `3-5`. No `mp-narration` event or `pauseNarration` exists in the PR. | `git show 82721a5:src/player/Player.tsx` lines 259 and 417; `git show 82721a5:src/element/mystira-player.tsx` has no match |
### Mystira workspace at b8dae83
| # | Fact | Source |
|---|---|---|
| V18 | The authoring schema matches the Player mirror for `media` (keys required, nullable strings). `music` is an object. `sound_effects` is an array of `{ track, energy, loopable }`, all required, so `null` is not valid there. `music.ducking` is `none`, `narration` or `dialogue`. | `apps/admin/ui/src/schemas/story-schema.json` lines 873 to 891, 1288 to 1350, 1352 onward; `packages/contracts/dotnet/Mystira.Contracts/Validation/ScenarioSchemaDefinitions.cs` line 1855 |
| V19 | Neither schema has a field for what a video's audio contains. `media.video` is `string` or `null`. | same files |
| V20 | ADR 0039 and 0040 (accepted) define `TrackMode` `Silent` (default) or `BakedAudio` and a `track_mode: silent` or `baked_audio` directive on an object form of `media.video`. A `git grep` over `*.cs`, `*.json`, `*.ts`, `*.tsx`, `*.razor` and `*.js` at b8dae83 finds no `TrackMode` or `track_mode`, and the schema above still types `media.video` as a string. So the directive is accepted design, not shipped schema. Neither says whether baked sound is speech, music or effects. | `docs/architecture/adr/0039-generated-scene-asset-track-model.md` lines 22 to 38; `0040-asset-generation-directives-in-story-yaml.md` lines 38 to 45; `.agents/traces/archive/2026-07/handoff-2026-07-04-s0-media-substrate-implementation.md` lines 32 and 56 |
| V21 | The PWA media display shows 3D, else the image, else the video, so an image wins when both exist. The video is `controls autoplay muted playsinline`. A `media.audio` clip has a click-to-play overlay on the image. | `apps/app/src/Mystira.App.PWA/Components/SceneMediaDisplay.razor` lines 21 to 65 |
| V22 | `SceneAudioOrchestrator` resolves music, ducks it to 0.2 when ducking is `narration` (the default), fades one-shot effects out over 1.5 s at the next scene, and keeps looping effects across a scene that lists no effects. A scene that lists effects stops loops it does not re-list. `AudioDefaults.DuckVolume` is `0.2` and `SfxCrossfadeSeconds` is `1.5`. `audioPlayer.js` unlocks audio on `pointerdown`, `click` and `touchend`. | `apps/app/src/Mystira.App.PWA/Services/Music/SceneAudioOrchestrator.cs` lines 64 to 75, 181 to 216; `AudioDefaults.cs` lines 41 and 49; `wwwroot/js/audioPlayer.js` lines 46, 315, 585 to 600 |
| V23 | In the PWA a scene with `SoundEffects`, any audio or video URL, or timings is marked `MediaBehavior`, which the new Player adapter does not support. | `apps/app/src/Mystira.App.PWA/Services/LegacySceneAdapter.cs` lines 35 to 43 |
| V24 | Import path for authored music and effects: YAML `SceneParser` reads `music`, `music_url` and `sound_effects`; `ScenarioParser` copies `Music`, `MusicUrl`, `SoundEffects`, `MusicPalette`, the `default_music_*` values and `NarrationTimestamps` into the request DTO; `ScenarioContentMapper` maps them into `ScenarioContentResponse`; the PWA `Scenario`/`Scene` model carries `Music`, `SoundEffects` and `NarrationTimestamps`. | `packages/core/Mystira.Core/Parsers/SceneParser.cs` lines 119 to 145; `ScenarioParser.cs` lines 79 to 95 and 696 to 734; `packages/core/Mystira.Core/Mappers/ScenarioContentMapper.cs` lines 41 to 45 and 113 to 123; `.../ScenarioContentResponse.cs` lines 115 to 122; `apps/app/src/Mystira.App.PWA/Models/Scenario.cs` lines 46 to 63 and 192 to 194 |
| V25 | The Story Generator `ScenarioFactory` maps `media.image`, `audio`, `video` and 3D, and a search of the file for `music`, `sound` and timestamps finds only echo-log timestamps. `YamlScenario.ToDomainModel()` returns an `AuthoringScene` without `Music` or `SoundEffects` (the file's own comment says so). | `apps/story-generator/src/Mystira.StoryGenerator.Application/Scenarios/ScenarioFactory.cs` lines 1186 to 1210; `packages/authoring/Mystira.Authoring/Yaml/YamlScenario.cs` lines 193 to 218 |
| V26 | `lines`, `task` and `auto_advance` (Player 2.1 additions) appear in the Player view snapshot but in no parser, mapper, contract or authoring file searched, and not in the admin authoring schema. So per-line audio has no verified import path. | `git grep` over `packages/core/.../Parsers`, `.../Mappers`, `packages/contracts/dotnet/Mystira.Contracts/App` and `packages/authoring` returns nothing; `apps/admin/ui/src/schemas/story-schema.json` has `narration_timestamps` only; `PlayerStorySchema21.snapshot.json` lines 805 and 831 |
| V27 | Read to Me product rules: music and effects are separate, sparing layers, narration stays intelligible, and a missing audio asset must not make a story look stuck. Browser speech cannot make a story qualify for the approved recorded marker, and any production use needs its own parent-facing behaviour and Guardian review. | `apps/app/docs/prd/features/read-to-me-story-narration.md` lines 15 and 43; `apps/app/docs/architecture/read-to-me-technical-spec.md` lines 33, 40, 48 |
| V28 | ADR 0041 forbids runtime audio generation and any per-child audio selection data in telemetry; all audio a child hears needs human approval first. This spec relies on it and copies none of it. | `docs/architecture/adr/0041-adaptive-audio-track-generation.md` (Decision and COPPA guardrails) |
### Fire Door (`content/manor/fire-door.story.yaml`)
| # | Fact | Source |
|---|---|---|
| V29 | `schema_version: '2.1'`. All 77 scene `media` blocks have `audio: null`. The file has no non-null `audio:` anywhere, no `music`, no `music_palette` and no `sound_effects`. Two scenes have a video: `opening_video` (`assets/opening_video.mp4`, line 197) and the closing scene (`assets/end_video.mp4`, line 2235). | `content/manor/fire-door.story.yaml` (searched with `Select-String`) |
| V30 | Recorded English and Afrikaans clips come from two Player-side manifests, 28 lines each, not from the YAML: `src/app/mummysPartyVoiceManifest.json` and `.af.json`, attached by `src/app/mummysPartyVoices.ts`. That function skips every scene that has a video (line 11). Neither manifest contains the text "BEEP". | the three files named |
| V31 | The alarm is a narrator line "BEEP! BEEP! BEEP!" in three scenes (lines 946, 1880, 2862). With no clip it is read by browser speech (V6). The authoring notes say a player that can play a sound effect should play one. | `fire-door.story.yaml`; `content/manor/fire-door-notes.md` line 86 |
| V32 | Both videos contain an audio track, found by walking the MP4 boxes of `public/mummys-party/videos/opening_video.mp4` and `end_video.mp4`: one `vide` track, one `soun` track coded `mp4a`, and a timecode track. The audio averages about 320 kbit/s over 12.46 s in each file. Sizes are 24,033,554 and 22,751,755 bytes. What the sound contains (speech, music, effects or near silence) was not decoded, so it stays unclassified. Both files report 12.46 s, while `creative_instruction` and the notes describe the closing video as about 16 s. | the two files, parsed with a short script (no `ffprobe` on this machine); `fire-door.story.yaml` (the closing scene's `creative_instruction`, just below line 2235); `fire-door-notes.md` line 103 |
| V33 | The bilingual PRD says the opening video keeps its English audio with an Afrikaans caption. The standalone welcome text says so in Afrikaans. | `docs/prd-08-bilingual-learning.md` line 16; `src/app/App.tsx` line 66 |
### Investigation claims
| Claim | Verdict | Citation |
|---|---|---|
| 1. Media needs `image`, `audio`, `video`, each nullable. `music` and `sound_effects` may be omitted, and explicit `null` is not valid. | **Verified for media and `music`. Corrected for `sound_effects`**: `null` is invalid in the Mystira authoring schema (array) but valid in the Player mirror (no type). | V1, V18 |
| 2. A video may be silent or have sound; an audio track alone does not say speech, music or effects; no classification exists. | **Verified.** Corrected by V20: Mystira has an accepted `TrackMode` design that is not in code or schema at b8dae83, and it does not classify content either. | V19, V20 |
| 3. `media.audio` is a separate scene recording, mapped to narration only with no authored lines; line and task clips have own URLs with speech fallback. | **Verified, with a correction**: lines fall back to browser speech; the task clip does not. | V2, V6, V7 |
| 4. The Player suppresses line narration while video shows; the PWA starts video muted and prefers the image. | **Verified.** Added: the Player video is not muted by default and does not autoplay; the PWA video is muted and autoplays. | V4, V5, V21 |
| 5. Mystira has `music_palette`, music intent and `sound_effects[]`, the PWA plays them, the Player carries only a music hint, and loops can continue when a later scene omits effects. | **Verified.** Added: the PWA also fades one-shots out over 1.5 s and ducks to 0.2; `music="self"` is observed by the Element but unimplemented. | V3, V11, V22 |
| 6. Fire Door: `media.audio` null throughout; recorded lines outside YAML; both videos have audio tracks of unclassified content; the opening video keeps English audio; the alarm is a spoken placeholder. | **Verified.** Audio-stream presence is verified by reading the MP4 boxes. Content of the tracks is unverified. | V29 to V33 |
| 7. `ScenarioFactory` does not carry music, effects or timings; verify the import and API path before treating YAML fields as available at runtime. | **Verified for `ScenarioFactory` and `YamlScenario`. The Core path does carry music, effects and timing** to the response and PWA model. **Not verified**: the API endpoint and persistence layer between DTO and response, and any path for `lines`, `task` or `auto_advance`, which none of the files searched carry. | V24 to V26 |
## YAML/media to Player behaviour
Existing behaviour is cited from the facts above. Proposed behaviour is a Recommendation unless the last column says otherwise.
| Case | Existing behaviour | Proposed behaviour | Host responsibility | Story authoring requirement |
|---|---|---|---|---|
| Silent video | Player: video with controls, not muted by default, no autoplay; line narration suppressed, so the scene is silent text (V4, V5). PWA: muted autoplay; image wins if both exist (V21). | If classified `silent` and narration exists: video muted, narration after one gesture, pause and resume together, no frame-accurate claim (requirement 4). With no narration: muted video, text visible, skip action usable. | None beyond music. | Classify the video `silent` (PROPOSAL, needs schema). Supply narration (`media.audio` or line clips) if the scene should be read. |
| Video with baked-in speech | Player: audible if the child presses play and not muted; no narration, no caption layer, no readalong (V4, V5, V12). PWA: muted by default, so the speech is not heard unless unmuted (V21). `BakedAudio` is designed, not built (V20). | Video owns the foreground: no other speech starts; music pauses or ducks through `mp-foreground-audio`; captions show as text; speech language noted when it differs from the text (requirements 2, 3, 5, 10). | Duck or pause music on `started` and `resumed`; restore when no source is active. | Classify `baked` with `speech` and its language (PROPOSAL). Supply caption text per language. Do not rely on UI language to change the video's sound. |
| Video with baked-in music | Player: plays through the video element, nothing signals the Host (V4, V11). | Video owns the foreground; Host music pauses while it plays; no separate narration over it. | Pause (not duck) its own music while the event is active, to avoid two music beds. | Classify `baked` with `music` (PROPOSAL). |
| Image with recorded line and background music | Player: the line plays by `new Audio`, speech fallback on failure (V6); music is a hint only (V3, V11). PWA: music ducks to 0.2 while narration plays (V22). On `dev` no event tells the Host narration started (V11). | Player reports `mp-narration` (pilot contract); Host ducks to the Duck_Target and restores (requirement 5). | Own and duck the music; restore on the last end. | Supply approved clips; state the music intent (`music.profile`, `continuity`, `ducking`) as today. |
| One-shot alarm during speech | Player: the alarm is a narrator line, read by browser speech because no clip exists (V31). Lines play one after another, so nothing overlaps. PWA: a one-shot `sound_effects` entry plays on scene entry with no coordination with narration shown in the files read (V22). | Alarm as a line with a recorded clip plays in sequence like any line clip (requirement 6.6). As a Host-owned effect it stays at or below 0.5 gain while speech plays, or is sequenced before the speech. The text-only placeholder must not be read aloud by browser speech (Open decision O6). | Play and fade Scene_Effects; keep them under speech. | Supply an alarm audio asset. Decide how a line is marked as a sound cue (O6). |
| Looping effect across scenes | Player: ignores `sound_effects` (V3). PWA: a loop continues through scenes that list no effects and stops when a later scene lists effects without it (V22). An empty list does not stop a loop, and no other stop is authorable. | Host owns loops. They stop on exit, unmount, session end and mute. The scene-boundary rule is an Open decision (O5). | Implement the stop list; follow O5. | List loops explicitly in each scene that needs a change; request an explicit stop (O5). |
| Scene with no intended audio | Player: lines with no clip are read by browser speech when narration is on (V6, V8). There is no flag meaning "silent on purpose". PWA: music may still resolve, because `MusicResolver` substitutes a default palette when a story has none (`MusicResolver.cs` lines 15 to 21); `force_silence` and the `none` profile exist in the schema (V18), and how the resolver treats them was not read. | Unchanged for text lines until O3 and O6 are decided. Under `music="host"` the Player makes no music. A scene meant to be silent needs an authorable signal (O6). | Honour `force_silence` and `none` profiles. | Say, outside the YAML for now, which scenes are intentionally silent. |
## Recommendations
These are proposals. Each maps to a requirement.
- **R-A. Layer ownership (requirement 1).** The Player owns foreground speech. The Host owns music in `music="host"` mode and its own speech. In the first slice the Host also owns scene effects, because the Mystira adapter already flags effects as unsupported in the Player (V23) and the Player has no track resolution (V3).
- **R-B. Conservative default for unclassified video (requirement 2).** Until a classification exists, treat video sound as possible speech: nothing else starts, music is paused or ducked, text shows. This is today's Player behaviour plus the Host signal. It risks silencing narration that would have been safe, which is the lesser harm.
- **R-C. One arbiter (requirement 3).** One `ForegroundArbiter` ranks video sound, recorded clips, scene clips and browser speech, and grants one at a time. A line gets one voice.
- **R-D. Silent video plus narration (requirement 4).** Allowed only for a video classified `silent`. Start together on one gesture, pause together. No lip-sync claim, so no video is authored to need it.
- **R-E. Host signals (requirement 5).** Keep `mp-narration` and `pauseNarration()` as the pilot defines them. Add `mp-foreground-audio` with `{ sessionId, nodeId, source: 'video' | 'effect', state }` and `pauseForegroundAudio()`. Both are new names and need Host review. Ducking target 0.2 matches the PWA's `DuckVolume` (V22), reached within 300 ms and restored within 1000 ms. These numbers are recommendations until a person has listened to approved assets.
- **R-F. Interaction tones stay generated (requirement 1.4).** `sound_effects` are authored story assets; tones are UI feedback. They never share a source. The tone code should reuse one lazily created `AudioContext` instead of one per tone (V10), resumed from a gesture.
- **R-G. Failure and retry (requirement 8).** Never auto-retry; give a user-activated Retry for clips and video; give a readable notice for video, as the tech spec already says (V13).
- **R-H. Release on stop (requirement 9).** Release element sources on stop, as #47's `RecordedVoice` does (V15), and do the same for the video element on unmount.
- **R-I. Bilingual video (requirement 10).** Show a short note when a video's speech language differs from the text. Never route a UI language switch to video audio. Hide Compare and the second-language selector for video scenes, as now.
- **R-J. Classification field (PROPOSAL, requirement 2).** See "Data Models". Reuse the `silent` and `baked` words from ADR 0039 and 0040 so one vocabulary spans generation and playback.
## Open decisions
| # | Decision | Owner | Options and note |
|---|---|---|---|
| O1 | Where and how to classify video sound in the Story schema | Story team (via Jurie) | (a) a new optional sibling object `media.video_audio` (recommended: additive, keeps `media.video` a string); (b) the ADR 0040 object form of `media.video` with `track_mode` (breaks string consumers, and ADR 0040 calls the string form the canonical output); (c) a story-level sidecar. Needs Mystira Story, Admin and Player mirror changes. |
| O2 | How the Player learns the content language of a Step | Player and Host | A Step field, or `locale` as a proxy (chrome only per tech spec section 12). Needed for the speech-language note. |
| O3 | Whether browser speech is offered in an embedded Host | Host and Guardian/Admin | Carried from read-to-me-pilot 7.6. Browser speech may use an online voice (V27). |
| O4 | Whether `music="self"` is built | Player and Host | Needs track URLs on the Step (today only `profile`, V3) and a mixing graph. Recommendation: not in the first slice. |
| O5 | Loop rule at a scene boundary, and a way to stop a loop | Story team and Host | Keep the PWA rule (a scene with no effects sustains loops, V22) for parity with Spec 5, or require an explicit stop. An authorable stop does not exist. Reading the code suggests a list holding one empty-track entry would stop loops and play nothing; this was not run. |
| O6 | A way to mark a line as a sound cue, and a scene as silent on purpose | Story team and Player | Today a text-only "BEEP!" line is read by speech (V31). Any field needs a schema change. |
| O7 | Duck target, restore time and effect level | Host and Story team, with audible review | Starting values 0.2, 300 ms, 1000 ms, 0.5. Guardian/Admin approve the audio assets a child hears (V28). |
| O8 | Size limit and encoding for scene video | Story team and Guardian/Admin | The two Fire Door videos are 22.7 MB and 24.0 MB for 12.46 s each (V32). |
| O9 | Player `volume` property | Host | Recommendation: none; the Host sets volume on its layers. |
| O10 | User-activated Retry control | Player | Extends read-to-me-pilot 8.3 (no retry attempt). |
| O11 | Names `mp-foreground-audio` and `pauseForegroundAudio()` | Player and Host | Alternative: widen `mp-narration`, which changes the pilot contract. |
| O12 | Whether scene lines narrate after a video ends | Player and Story team | Today they never do (V5). |
| O13 | Silent video: autoplay muted, or controls only | Player and Story team | Today controls only (V4). |
| O14 | Closing video length (12.46 s measured, "about 16 s" written) and approval of the media | Story team and Guardian/Admin | Media production does not imply approval. |
| O15 | Locale-specific video variants | Story team, Host and Engine | The Player plays the URL it is given. |
## Relationship to other specs
This spec extends `read-to-me-pilot`; it does not change its Narration_State set, `mp-narration`, `pauseNarration()` or its failure rules. Conflicts and tensions, stated plainly:
- **Pilot 8.1 versus `dev`.** The pilot says recorded narration starts only after a user gesture. `dev` skips the check for ages other than `1-2` and `3-5` (V8), and #47 keeps that (V17). Requirement 8.1 here applies the pilot rule to every age group. The Fire Door audience is 6 to 9, so this matters. Decision for the pilot owner.
- **Pilot 8.3 versus requirement 8.4.** The pilot says no retry attempt after a failure. This spec adds a user-activated Retry only. Marked O10.
- **Pilot 6.4 versus requirement 3.7.** `pauseNarration()` pauses narration only. A second method is proposed for video and effects rather than widening the first. Marked O11.
- **Pilot 7.6 and requirement 3.5.** Both leave browser speech to the Host and Guardian review (O3).
- **player-core and the tech spec on auto-advance.** `docs/tech-spec.md` line 418 and player-core requirement 21 allow speech completion to advance. The pilot narrows this to recorded clips. This spec follows the pilot and does not edit player-core.
- **Spec 5 (legacy-story-compatibility) audio ownership.** `.kiro/specs/legacy-story-compatibility/design.md` lines 30 to 32 say the Host audio bridge owns narration, music, cues and ducking while the legacy audio path is active, and that player-owned narration disables host narration for that scene. This spec fits that rule: one owner per channel, and the Player owns narration only where it is selected. The Host adapter still marks scenes with effects or audio as unsupported (V23); lifting that is Baton 9cca1e9d work, not this spec.
- **bilingual-learning.** Requirement 3.4 there admits video to readalong only after a separate caption and audio timing contract. This spec adds no video readalong.
- **Tech steering on interaction sounds.** "Generated Web Audio tones, no audio files for interaction sounds" holds. Scene effects are story assets, a different layer, so no conflict arises once they stay separate (requirement 1.4).
## Architecture
```mermaid
flowchart LR
  Y[Story YAML or Host Step<br/>video, audio, lines, music, effects] --> C[Compiler or Host adapter]
  C -->|Step: video + class, line clips, scene clip| P[Player]
  P --> PL[planSceneAudio<br/>pure]
  PL --> FA[ForegroundArbiter]
  FA --> V[Video sound]
  FA --> N[NarrationPlayer<br/>PR #47, not merged]
  P --> T[Interaction tones<br/>Web Audio]
  N -->|mp-narration| E[Element]
  V -->|mp-foreground-audio| E
  E --> H[Host]
  H --> M[Music layer<br/>music=host]
  H --> X[Scene effects<br/>Host-owned in first slice]
  H -->|pauseNarration / pauseForegroundAudio| E
```
Data flow: the Compiler or a Host adapter produces a Step. `planSceneAudio` reads Step facts and returns which sources may play and in what order. The arbiter grants one foreground source at a time. State changes reach the Host as `mp-narration` (narration) and `mp-foreground-audio` (video). The Host owns music and effects and ducks on the events. The Host calls a pause method when its own speech starts.
## Components and Interfaces
### `planSceneAudio` (new, pure)
```ts
type VideoAudio = { track: 'silent' } | { track: 'baked'; contains: Array<'speech' | 'music' | 'effects'>; speechLanguage?: string } | undefined;
planSceneAudio(input: {
  video: { audio: VideoAudio } | undefined;
  lines: Array<{ hasClip: boolean }>;
  sceneClip: boolean;
  speechPermitted: boolean;
}): { videoSound: 'none' | 'foreground'; narration: 'allowed' | 'suppressed'; perLine: Array<'clip' | 'speech' | 'none'> }
```
Rules: no video, or video `silent` → narration `allowed`. A video that is unclassified, or `baked` with any `contains` → narration `suppressed` and `videoSound: 'foreground'`. Each line gets `clip` when it has one, else `speech` only if `speechPermitted`, else `none`. Never both.
### `ForegroundArbiter` (new, small state machine, in `src/voice/`)
Sources: `video`, `clip` (line or task), `sceneClip`, `speech`. Rank in that order. `request(source)` returns granted or refused. A grant stops every lower rank. `pauseAll()` pauses and does not resume. `stopAll()` releases. While Master_Mute is on every request is refused. It reuses #47's `NarrationPlayer` for `clip`, `sceneClip` and `speech` once that PR merges, and adds only the `video` source and the ranking.
### Video element handling in `Player.tsx`
Adds an `onError` notice with Retry, a release of `src` on unmount (`removeAttribute('src')`, `load()`), `preload="metadata"`, and the `video` source requests through the arbiter. It keeps `controls` and the skip button.
### Element API (PROPOSAL, builds on read-to-me-pilot requirements 8.6 to 8.9)
- `mp-narration`: unchanged.
- `mp-foreground-audio`: `CustomEvent<{ sessionId: string; nodeId: string; source: 'video' | 'effect'; state: ForegroundState }>`, `bubbles: true`, `composed: true`, through the existing `emit`. No text, URL, timing, language or classification. `source: 'effect'` is reserved for a later Element-owned effects slice and is never sent in the first slice.
- `pauseForegroundAudio(): void`: pauses narration, video sound and any Element-owned effect. Safe when nothing plays.
- React export: `PlayerHandle.pauseForegroundAudio()` and an `onForegroundAudio` callback.
- `music`: `host` is the only working value. `self` creates no source and is documented as unavailable until O4.
### Reference Host fixture (test support)
A small page, or a script added to the Playwright harness, with a stub music element whose gain is set from the events as requirement 5 states. It exists so ducking, restore and "two music systems" can be tested without the Mystira Blazor Host.
## Data Models
```ts
type ForegroundState = 'started' | 'paused' | 'resumed' | 'ended' | 'stopped' | 'failed';
type ForegroundAudioEventDetail = { sessionId: string; nodeId: string; source: 'video' | 'effect'; state: ForegroundState };
type VideoAudio =
  | { track: 'silent' }
  | { track: 'baked'; contains: Array<'speech' | 'music' | 'effects'>; speechLanguage?: string };  // undefined means unclassified
```
### PROPOSAL: Story YAML shape (needs a Mystira Story schema change; the Player mirror is not edited by this spec)
```yaml
media:
  image: assets/backgrounds/party-room-full.jpg
  audio: null
  video: assets/opening_video.mp4
  video_audio:               # optional; absent means unclassified
    track: baked             # silent | baked   (words follow ADR 0039/0040)
    contains: [speech]       # required and non-empty when track is baked; speech | music | effects
    speech_language: en      # required when contains has speech; a language tag such as en, af, de
```
- **Default for older stories:** field absent, so every existing video is Unclassified_Video and gets the conservative rule. No migration is needed for existing files to keep playing.
- **Validation:** `video_audio` is allowed only when `media.video` is not `null`; `track: silent` forbids `contains` and `speech_language`; `contains` has unique values from the enum; `speech_language` is required exactly when `speech` is present; unknown keys are rejected (the media object is closed today).
- **Migration path:** Story adds the field to its authoring schema, Admin, the contracts snapshot and all schema copies (ADR 0040 notes three copies); the Player mirror is synced when the user asks; Story tooling classifies existing videos (Fire Door first); the Player then maps it into `node.media.video.audio`. A Host adapter may supply the same Step field before the YAML change lands.
- **Mapping to ADR 0039:** `silent` is `TrackMode.Silent`; `baked` is `TrackMode.BakedAudio` plus the content set the ADR lacks.
Not proposed here: any change to `sound_effects`, `music` or `lines`. The loop-stop and sound-cue gaps (O5, O6) are described in `story-authoring-change-request.md` as questions, not as fields.
## Correctness Properties
*A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*
`fast-check` is a dev dependency since PR #45 (merged into `dev` before 356d6b2). The planner, the arbiter, the classification normaliser and the event mapper are pure and suit property tests. Audio, DOM and Host behaviour use example tests.
### Property 1: At most one foreground source plays
For any sequence of request, pause, resume, stop and failure operations over the four source kinds, at most one source is in the playing state after each operation.
**Validates: Requirements 3.1, 3.3, 12.1**
### Property 2: Higher rank preempts and lower rank is refused
For any two sources where one outranks the other, requesting the higher while the lower plays leaves the lower stopped and not resumed, and requesting the lower while the higher plays is refused.
**Validates: Requirements 3.2, 3.3**
### Property 3: One voice per displayed line
For any scene facts (video class, per-line clip presence, scene clip presence, speech permission), the plan assigns each displayed line at most one voice, and never both a clip and browser speech.
**Validates: Requirements 3.4, 3.5, 3.6, 12.2**
### Property 4: Classification decides whether narration may start
For any input to the normaliser, the result is a valid `VideoAudio` or unclassified and never throws; normalising a result gives the same result; and for any plan, narration is allowed only when the video is absent or classified `silent`.
**Validates: Requirements 2.1, 2.2, 2.3, 2.4, 2.5, 2.7, 4.7, 10.3**
### Property 5: pauseForegroundAudio leaves nothing playing
For any state of the arbiter, after `pauseAll`, no source is playing, and no source plays again until a new request is granted.
**Validates: Requirements 3.7, 5.4**
### Property 6: Event detail carries only the allowed keys and values
For any sequence of source events, every `mp-foreground-audio` detail has exactly the keys `sessionId`, `nodeId`, `source` and `state`, with `source` and `state` from their enumerations, and no key or value from a text, URL, timing or classification.
**Validates: Requirements 5.2, 5.3, 11.3**
### Property 7: A scene boundary leaves no source from the old scene
For any sequence of operations ending in a scene boundary, unmount or exit, no source from before the boundary is playing or holds a media element afterwards.
**Validates: Requirements 6.1, 7.4, 7.6, 12.8**
### Property 8: Mute is absorbing until unmute
For any sequence of requests made while Master_Mute is on, no source reaches the playing state and no tone starts; turning mute off starts no source.
**Validates: Requirements 7.7, 7.8, 7.9, 12.8**
## Error Handling
| Condition | Behaviour |
|---|---|
| Video fails to load or play | Readable notice, scene text and skip stay usable, Retry on activation, state `failed`, no automatic retry. |
| Clip fails | `failed` for that source; browser speech only where permitted and granted; no higher-ranked source starts in its place. |
| `NotAllowedError` on a start | Not `failed`; text and Next stay visible; a Play control starts the source. |
| Autoplay with no gesture | No source starts for any age group. |
| Invalid or missing video classification | Treated as unclassified; scene continues. |
| Video speech language differs from the text | Note naming the speech language; no separate narration over the video. |
| Host speech starts | Host calls `pauseForegroundAudio()`; nothing resumes on its own. |
| Mute on | Narration and speech stop, video pauses, no start until the child acts. |
| Scene boundary, exit or unmount | All Player sources stop and release their media. |
| Host ignores events | The Player cannot detect it. Two layers may overlap; the Host fixture and Host acceptance test this, not the Player. |
| `music="self"` set before it exists | No music source; documented as unavailable. |
## Testing Strategy
Property-based testing applies to the pure units: planner, arbiter, normaliser and event mapper (Properties 1 to 6, and 7 and 8 as model tests over the arbiter). It does not apply to media elements, Host ducking, the PWA, or content review, which use examples and a person's listening.
- Library: none installed. Implementation would add one, at least 100 iterations per property, tagged `Feature: player-audio, Property N: <text>`. Without it, the planner and arbiter are covered by example tables.
- Component tests with a mocked `HTMLMediaElement`: pause and resume use one element; replay uses one element; blocked start shows Play and is not `failed`; clip and video failure show text, Retry and no automatic retry; mute stops narration and pauses video; scene change and unmount release sources; language change stops narration and leaves a playing video alone; a classified `silent` video plus narration plays and pauses together; an unclassified video suppresses narration and browser speech.
- Element tests: `mp-foreground-audio` sequence and detail keys; `pauseForegroundAudio()` safe when idle; `music="self"` creates no source.
- Reference Host fixture (Playwright): music gain at or below 0.2 from 300 ms after `started`, restored to at least 0.9 within 1000 ms, restored only when narration and video are both inactive; Host speech calls `pauseForegroundAudio()` first. These check the recommended numbers only; intelligibility needs a person to listen to approved assets.
- Fire Door acceptance (manual and Playwright): opening video with Afrikaans text shows the speech-language note and no separate Afrikaans narration; the closing video behaves as unclassified until classified.
- Accessibility: axe on notice, Retry and Play controls; text always visible.
- Size: CI bundle check against 140 kB gzipped for the element build.
Host integration (Baton 9cca1e9d), the Mystira Story schema change, and approval of audio assets are outside this repository and are not tested here.
