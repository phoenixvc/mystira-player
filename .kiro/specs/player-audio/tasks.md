# Implementation Plan: Player audio
## Overview
A future plan for the Player side of audio coordination, in order: plan the audio of a scene as a pure function, arbitrate the foreground, apply both in the Player, expose a small Host interface, accept a video classification when one exists, then run the acceptance cases. Every task below is unchecked. No task starts until Jurie approves this spec, and the tasks marked as blocked in the Notes also wait for the named decision. Tests are written as a separate step after each implementation task, and a test plan is shown for approval before test files are written (workspace testing rule). Host integration, the Mystira Story schema change and approval of audio assets are not tasks here; see Notes.
## Tasks
- [ ] 1. Plan scene audio as a pure function
  - [ ] 1.1 Add `planSceneAudio` in `src/voice/audioPlan.ts`
    - Implement the rules in the design: narration allowed only with no video or a video classified `silent`; one voice per line; browser speech only where permitted
    - Treat an absent classification as unclassified
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 3.4, 3.5, 3.6, 4.7_
  - [ ]* 1.2 Write unit and property tests for the plan
    - **Property 3: One voice per displayed line**
    - **Property 4: Classification decides whether narration may start**
    - Use `fast-check`, already a dev dependency since PR #45
    - **Validates: Requirements 2.1 to 2.5, 2.7, 3.4, 3.5, 3.6, 4.7, 10.3**
- [ ] 2. Arbitrate the foreground
  - [ ] 2.1 Add `ForegroundArbiter` in `src/voice/foregroundAudio.ts`
    - Rank video, clip, scene clip and speech; grant one at a time; a grant stops lower ranks without resuming them
    - `pauseAll`, `stopAll`, and refusal of every request while muted
    - Build on `NarrationPlayer` from Player PR #47 only after that PR merges; until then keep the arbiter free of it
    - _Requirements: 3.1, 3.2, 3.3, 3.7, 7.7, 7.8_
  - [ ]* 2.2 Write unit and property tests for the arbiter
    - **Property 1: At most one foreground source plays**
    - **Property 2: Higher rank preempts and lower rank is refused**
    - **Property 5: pauseForegroundAudio leaves nothing playing**
    - **Property 8: Mute is absorbing until unmute**
    - **Validates: Requirements 3.1, 3.2, 3.3, 3.7, 5.4, 7.7, 7.8, 7.9, 12.1**
- [ ] 3. Apply the plan in the Player
  - [ ] 3.1 Route video and clip sources through the arbiter in `Player.tsx`
    - Apply the plan to each scene; keep no line narration or browser speech while a video may carry sound
    - Start no source without a user gesture for any age group
    - Silent video with narration: muted video, shared pause and resume, Scene_Clip replay restarts the video
    - Language change stops narration and leaves a playing video alone
    - _Requirements: 3.4, 3.6, 4.1, 4.2, 4.3, 4.5, 4.6, 7.1, 7.2, 7.3, 7.4, 7.5, 8.1_
  - [ ] 3.2 Add failure, blocked-start and retry handling for video and clips
    - Readable video notice with a Retry control and the skip action; `NotAllowedError` shows Play and is not `failed`; no automatic retry
    - Release element sources on stop and on unmount; `preload="metadata"` for video
    - Use one lazily created, gesture-resumed `AudioContext` for Interaction_Tones
    - _Requirements: 1.4, 7.6, 7.7, 7.8, 8.2, 8.3, 8.4, 8.5, 8.6, 8.7, 9.1, 9.2, 9.3, 9.4, 9.6_
  - [ ]* 3.3 Write component tests for the Player audio behaviour
    - **Property 7: A scene boundary leaves no source from the old scene** (model test over the arbiter plus component examples)
    - **Validates: Requirements 6.1, 7.4, 7.6, 12.8**
- [ ] 4. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.
- [ ] 5. Host interface
  - [ ] 5.1 Add `mp-foreground-audio` and `pauseForegroundAudio()` to the Element
    - Detail `{ sessionId, nodeId, source, state }` only, through the existing `emit` helper in `src/element/mystira-player.tsx`
    - `music="self"` creates no source; `music="host"` creates none either
    - Requires read-to-me-pilot task 7.1 to be merged first, and Open decision O11 to be settled
    - _Requirements: 1.2, 1.3, 1.5, 3.7, 5.1, 5.2, 5.3, 5.4_
  - [ ] 5.2 Add the React handle and callback
    - `PlayerHandle.pauseForegroundAudio()` and an `onForegroundAudio` prop
    - _Requirements: 5.2, 5.4_
  - [ ] 5.3 Update `docs/element-host.md`
    - Document the event, the method, the ownership of music and effects, the ducking and restore recommendations (labelled as recommendations), the Host duty to track narration and video separately, and the bilingual video note
    - _Requirements: 1.1, 1.2, 1.3, 1.5, 5.5, 5.6, 5.7, 5.8, 5.9, 10.1_
  - [ ]* 5.4 Write tests for the Element interface
    - **Property 6: Event detail carries only the allowed keys and values**
    - **Validates: Requirements 5.2, 5.3, 11.3**
- [ ] 6. Accept a video classification
  - [ ] 6.1 Add the Step field and the normaliser
    - Add an optional `audio` classification to `node.media.video` in `src/schema/node-base.ts` and a pure `normaliseVideoAudio` that returns a valid class or unclassified
    - Show the speech-language note when a Step supplies both languages
    - _Requirements: 2.1, 2.5, 2.7, 10.2, 10.5, 10.7_
  - [ ] 6.2 Map the YAML field in the Compiler
    - Blocked until the Mystira Story schema has the field and the user asks for the mirror to be synced; do not edit `schema/story-schema-2.1.json` otherwise
    - Map only a field present in the synced mirror; add no field of the Player's own
    - _Requirements: 2.6, 11.4_
  - [ ]* 6.3 Write tests for the normaliser and the note
    - **Property 4: Classification decides whether narration may start** (normaliser part)
    - **Validates: Requirements 2.1, 2.5, 2.7, 10.2**
- [ ] 7. Acceptance
  - [ ] 7.1 Add the reference Host fixture to the Playwright harness
    - A stub music element whose gain follows the events as requirement 5 states, and a stub Host speech surface that calls `pauseForegroundAudio()`
    - _Requirements: 5.5, 5.6, 5.7, 5.8, 12.3_
  - [ ] 7.2 Write the focused acceptance tests
    - No duplicate speech; ducking numbers in the fixture; language and timing; pause, resume and replay; blocked autoplay; failed clip and video; master mute; stopping old audio at transitions; Fire Door opening video with Afrikaans text
    - Show a test plan for approval before writing any test file
    - _Requirements: 3.4, 4.7, 5.5, 5.6, 7.1, 7.2, 7.3, 7.4, 7.7, 7.8, 8.2, 8.3, 8.4, 10.2, 10.3, 12.1, 12.2, 12.3, 12.4, 12.5, 12.6, 12.7, 12.8_
- [ ] 8. Final checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.
## Notes
- No task starts until Jurie approves the spec. Approval of the spec is level (a) of read-to-me-pilot requirement 9; finishing these tasks reaches level (b) only.
- Tasks marked with `*` are optional in the Kiro sense. Task 7.2, the focused acceptance tests, is required. The workspace testing rule applies to every test task: show a test plan and wait for approval before writing any test file.
- Property-based tests need a library that is not installed. Adding one changes `package.json`, which is protected, so it needs the user's agreement; without it, Properties 1 to 8 are covered by example tables in task 7.2.
- Blocked on the Story team: task 6.2 waits for the Mystira Story schema change in `story-authoring-change-request.md` (Open decision O1).
- Blocked on read-to-me-pilot: task 5.1 waits for that spec's task 7.1 (`mp-narration`, `pauseNarration`). Task 2.1 builds on Player PR #47 (open, not merged) after it merges.
- Open decisions that can change tasks: O2 (content language), O3 (browser speech), O4 (`music="self"`), O5 and O6 (loop stop and sound cues), O7 (ducking numbers), O9 (volume), O10 (Retry), O11 (event names), O12, O13. They are listed with owners in `design.md`.
- Dependency, not a task here: Baton 9cca1e9d (Spec 5 host integration) lifts the `MediaBehavior` fallback for scenes with audio, video or effects, calls the pause methods, and runs the duck and restore rules in the Host.
- Dependency, not a task here: Story, Admin and Guardian approval of audio and video assets, size limits and the closing video length (O8, O14).
- Product rules (authoring, approval, voice rights, age eligibility, adaptive audio generation under ADR 0041) stay in `mystira-workspace` and are not copied here.
- This draft adds no code, test, schema, content or config change. The README, the specs README and `docs/kiro-writeup.md` are updated by the orchestrator when the spec is accepted for merge.
## Task Dependency Graph
```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "2.1"] },
    { "id": 1, "tasks": ["1.2", "2.2", "3.1"] },
    { "id": 2, "tasks": ["3.2"] },
    { "id": 3, "tasks": ["3.3"] },
    { "id": 4, "tasks": ["4"] },
    { "id": 5, "tasks": ["5.1", "6.1"] },
    { "id": 6, "tasks": ["5.2", "5.3", "6.2"] },
    { "id": 7, "tasks": ["5.4", "6.3", "7.1"] },
    { "id": 8, "tasks": ["7.2"] },
    { "id": 9, "tasks": ["8"] }
  ]
}
```
