# Design Document: Read to Me Pilot (Player side)

## Overview

This design covers the Player's part of the Read to Me pilot defined in `mystira-workspace` (PRD `apps/app/docs/prd/features/read-to-me-story-narration.md`, technical spec `apps/app/docs/architecture/read-to-me-technical-spec.md`, PR #5515 at c3c317ef0). It adds four things to the existing `ReadalongText` highlight: compilation of scene timing into Steps, a clock that follows the audio element, tap and keyboard seek, and pause, resume and interruption handling with a small host API. It also closes the auto-advance gap in `Player.tsx` `playLines`.

Starting point (Player `dev` at 9304b8f): the Compiler drops `narration_timestamps` and `media.timestamps`. `ReadalongText.tsx` highlights from `wordTimings` using `wordsFromLineTimings` and `timingFitsClip`, with a clock updated about every 250 ms. There is no seek and no pause control. Speech completion can trigger `autoAdvance`. Nothing here changes the Story YAML schema; per-line timing (granularity B) needs a Mystira schema change and is out of scope.

The Player makes no approval decision. It re-validates timing at render and shows no highlight that fails validation.

### Design decisions

| Decision | Choice | Reason |
|---|---|---|
| Granularity | A only: scene clip, one timing list | B is open in #5515 and needs a schema change owned by Mystira. |
| Conflicting timing sources | Emit no timing | Picking one would risk a false highlight. |
| Clock | `requestAnimationFrame` reading `currentTime`; `timeupdate` fallback | The current 250 ms update lags short words. |
| Auto-advance trigger | Recorded clip `ended` only | Removes the speech-driven advance. |
| Browser speech fallback in an embedded Host | Not decided here | Needs Host and Guardian review per the workspace technical spec. |
| Host event | `mp-narration` with state only | Follows the event privacy rule in tech-spec section 12. |

## Architecture

```mermaid
flowchart LR
  B[Approved bundle<br/>audio + timing] --> H[Host adapter or LocalEngine Compiler]
  H -->|validated Step<br/>line.wordTimings| P[Player]
  P --> N[NarrationController<br/>one audio element per line]
  N -->|currentTime on animation frames| R[ReadalongText]
  R -->|active word highlight| U[Child]
  U -->|tap or key on word| R
  R -->|seek request| N
  N -->|mp-narration state| E[Element]
  E -->|event| HC[Host chrome]
  HC -->|pauseNarration| E
```

Data flow: an approved bundle reaches the Compiler (LocalEngine) or a Host_Adapter. Either produces a Step whose narrator line carries `wordTimings` only when the rules in requirement 1 hold. The Player renders the line through `ReadalongText`. The Narration_Controller owns the audio element, and `ReadalongText` reads its `currentTime` through a clock value. Seek goes back to the controller. State changes surface as `mp-narration` events. The Host calls `pauseNarration()` when its own speech starts.

### Coordination item for Baton 9cca1e9d

This spec proposes the following interface for the Spec 5 host integration. The Player does not implement any of it.

1. Host adapter mapping: map approved `AudioUrl`, `Media.Audio` and the timing list into the Step's narrator line, applying requirement 1.9 (same rules as the Compiler, including placeholder resolution before timing).
2. Remove the `MediaBehavior` unsupported fallback in `LegacySceneAdapter.cs` only for scenes that meet this contract. Scenes that do not meet it keep falling back to classic Blazor.
3. Call `pauseNarration()` when the Host's own speech surface starts (Story Guide, AI player voice, push-to-talk).
4. Listen to `mp-narration` to duck and restore music when `music="host"`.
5. Keep `Player:BlazorBridgeEnabled` off until signed-in acceptance (level d) passes.

## Components and Interfaces

### Compiler function contract

New pure function in `src/engine/local/` (name proposed: `compileSceneTiming`), called by `compileScene`:

```ts
compileSceneTiming(input: {
  hasAuthoredLines: boolean;
  audioUrl: string | undefined;          // media.audio
  narrationTimestamps?: TimingItem[];    // preferred
  mediaTimestamps?: TimingItem[];
  lineText: string;                      // displayed text, placeholders already resolved
}): TimingItem[] | undefined
```

Rules, in order: return `undefined` if `hasAuthoredLines` or no `audioUrl`; if both sources exist and differ, return `undefined`; pick `narrationTimestamps` else `mediaTimestamps`; return `undefined` if `lineText` contains an unresolved `[c:...]` placeholder; return the list only if `wordsFromLineTimings(lineText, list)` accepts it (whole word, in order, monotonic, `endMs > startMs`). Otherwise `undefined`. A Host_Adapter reuses this function or an equivalent with the same tests.

### NarrationController

A hook or small class in `src/player/` replacing the inline audio handling in `playLines` for recorded clips.

```ts
type NarrationState = 'started' | 'paused' | 'resumed' | 'ended' | 'stopped' | 'failed';
interface NarrationController {
  play(lineIndex: number): void;      // creates the line's audio element once
  pause(): void;                       // keeps position
  resume(): void;                      // same element, same position
  seek(startMs: number): void;         // sets currentTime, plays if paused
  stop(): void;                        // ends and releases the element
  readonly clockMs: number | undefined;
  onState(listener: (state: NarrationState) => void): () => void;
}
```

Behaviour:

- Owns one audio element per line. `resume` never constructs a new `Audio`.
- Reads `currentTime` on animation frames while playing. It stops the frame loop on pause, end, stop and failure. If `requestAnimationFrame` is missing it listens to `timeupdate`.
- Listens to `pause`. A `pause` the controller did not request, on an element whose `ended` is false, is an external pause: state `paused`, Resume offered, no auto-resume. The browser fires `pause` before `ended` at the natural end of a clip; that `pause` is ignored and `ended` produces state `ended`.
- Listens to `document.visibilitychange`. `hidden` pauses the same way.
- `ended` on the last line of an `autoAdvance` + `continue` scene is the only path that lets the Player submit `continue`. Speech `onend` no longer calls the auto-advance branch of `advanceLine`.
- A clip `error`, or a `play()` rejection on the current element that the controller did not cause, sets `failed`, goes to Silent_Mode for that line and does not retry. A rejection after the controller itself paused, stopped or replaced the element (typically `AbortError`) is part of that stop: the state is `stopped` or `paused` as requested, never `failed`. A `NotAllowedError` rejection (autoplay or browser policy) is not a failure: no playback, text and Next stay visible, a Play control is shown, and playback is attempted again only when the child or adult activates that control. Whether browser speech plays after a failure is left to the open Host and Guardian decision; whichever way it goes, its completion submits no Answer.

### ReadalongText with seekable words

`ReadalongText` keeps its existing validation (`wordsFromLineTimings`, `timingFitsClip`). New behaviour:

- Takes `elapsedMs` from the controller clock, and `onSeek(startMs)`.
- When timing is valid and the clip is available, each timed word renders as a button-like element. The line is one tab stop (roving tabindex); Left and Right move between timed words; Enter and Space call `onSeek`.
- Words without valid timing are plain text and not focusable.
- The line is announced once on line change through the existing line container. Word elements carry no live region.
- Highlight style uses theme tokens (`--mp-*`) and an AA contrast pair; `prefers-reduced-motion: reduce` removes transitions.
- Seek is disabled while muted or when the clip is unavailable.

### Player integration

`Player.tsx` shows a Pause or Resume button while a recorded clip is loaded. Opening a Competing_Surface calls `controller.stop()` as it does today. Node change, mute and unmount call `stop()` through `stopMedia`.

### Element host API

On `MystiraPlayerElement`:

- `pauseNarration(): void`, which calls the controller's `pause()` for the current line. It is safe to call when nothing plays.
- Event `mp-narration`, `CustomEvent<NarrationEventDetail>`, `bubbles: true, composed: true`, emitted by the existing `emit` helper. Detail has `sessionId`, `nodeId` and `state` only.
- React export: `PlayerHandle` with `pauseNarration()` through `forwardRef` and `useImperativeHandle`, and an `onNarration?: (detail: NarrationEventDetail) => void` prop.
- `docs/element-host.md` documents the method, the event, the gesture requirement, the media URL rule and the music duck rule.

## Data Models

```ts
type TimingItem = { word: string; startMs: number; endMs: number; charStart?: number; charEnd?: number };

type CompiledLine = {
  speakerId: string | 'narrator';
  text: string;
  audioUrl?: string;
  wordTimings?: { word: string; startMs: number; endMs: number }[]; // only when Valid_Timing
};

type NarrationEventDetail = {
  sessionId: string;
  nodeId: string;
  state: 'started' | 'paused' | 'resumed' | 'ended' | 'stopped' | 'failed';
};
```

`charStart` and `charEnd` are accepted on input and ignored. No Story YAML field is added.

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

The repository has no property-testing library today. A library (for example fast-check) would be added during implementation. The Compiler, validation and clock-to-word functions are pure and suit property tests. Audio, DOM and event behaviour is checked with example tests.

### Property 1: Compiled timing matches displayed text or is absent

For any scene, any Timing_Source lists and any displayed line text, the compiled line either has no `wordTimings` or has `wordTimings` where every word matches the line text as a whole word in order, times are non-decreasing, and `endMs` is greater than `startMs`.

**Validates: Requirements 1.5, 1.6, 1.7, 2.2, 2.3**

### Property 2: Source preference and conflict

For any scene with no authored lines and with `media.audio`: if both Timing_Sources are present and equal, the output uses that list only when it is Valid_Timing for the displayed text and the text has no unresolved placeholder, and otherwise has no `wordTimings`; if they differ, the output has no `wordTimings`; if only one is present, the output uses it under the same validity condition.

**Validates: Requirements 1.1, 1.2, 1.3**

### Property 3: Authored lines receive no scene timing

For any scene with authored `lines` and any Timing_Sources, no compiled line has `wordTimings`.

**Validates: Requirements 1.4**

### Property 4: Active word is a function of currentTime

For any valid timing list and any `currentTime`, the Active_Word is the item whose range contains `currentTime`, or none, and equal inputs give equal outputs regardless of elapsed wall-clock time.

**Validates: Requirements 3.1, 3.3**

### Property 5: Seek never produces an Answer

For any sequence of word activations and key presses on a timed line, the Engine `respond` call count stays unchanged and the line index, node and interaction state stay unchanged.

**Validates: Requirements 4.1, 4.3**

### Property 6: Speech completion never submits an Answer

For any scene with `autoAdvance`, any combination of missing audio, failed audio, mute and narration off, and any speech completion event, no Answer is submitted.

**Validates: Requirements 7.2, 7.3, 7.4**

### Property 7: Pause then resume reuses the audio element

For any pause and resume sequence on a line, the number of audio elements created for that line is one and the playback position after resume equals the position at pause.

**Validates: Requirements 5.2, 5.3**

### Property 8: Mount cycles leave no playing audio

For any sequence of mount, start, unmount and remount actions, no audio element from an earlier mount is playing after unmount.

**Validates: Requirements 6.5, 8.11**

## Error Handling

| Condition | Behaviour |
|---|---|
| Timing missing | Clip plays, text readable, no highlight, no seek. |
| Timing invalid or mismatched | `wordTimings` dropped for that line only; clip still plays. |
| Sources differ | No timing emitted. |
| Unresolved placeholder | Treated as mismatch; timing dropped. |
| Clip `error`, or `play()` rejected for another reason the controller did not cause (for example `NotSupportedError` or a network or authorization failure) | State `failed`, Silent_Mode for that line, no retry loop, Next or choice stays visible. |
| No user gesture yet | No playback; text and Next stay visible; a Play control starts playback when activated. |
| `play()` rejected with `NotAllowedError` (autoplay or browser policy, possible even after a gesture) | Not a failure. No playback; text and Next stay visible; a Play control is shown and playback is attempted again only when that control is activated. |
| `play()` rejected with `AbortError` after the controller paused, stopped or replaced the element | Part of that stop; state `stopped` or `paused` as requested, never `failed`. |
| Natural end of a clip (`pause` fires before `ended`) | Not an external pause; state `ended`. |
| External pause, hidden tab, `pauseNarration()` | State `paused`, Resume offered, no auto-resume. |
| Timing does not fit the clip | No highlight (`timingFitsClip`). |
| Muted | No playback and no seek. |
| `pauseNarration()` with nothing playing | No effect. |

## Testing Strategy

Property-based testing applies to the pure functions (Properties 1 to 4). It does not apply to audio, DOM or event wiring, which use example tests. Properties 5 to 8 are checked with example-based component tests that cover representative sequences, unless a sequence generator proves cheap to write once a library exists.

- Library: none installed. Implementation would add a property library, at least 100 iterations per property, each test tagged `Feature: read-to-me-pilot, Property N: <text>`.
- Compiler unit tests: source preference, conflict, mismatch, unresolved placeholder, lines-scene not mapped.
- Component tests with a mocked `HTMLAudioElement`: clock follows `currentTime` and does not move when only time passes; seek sets `currentTime` with no `respond` call; pause and resume use the same element with no new `Audio`; visibility and external pause; `pauseNarration`; Competing_Surface stops narration.
- Auto-advance negative tests: no audio, failed audio with speech available, muted. Each has no `respond` call.
- Element tests: event sequence, with no values in detail; unmount stops audio.
- Accessibility: axe, keyboard roving, reduced motion.
- Playwright element harness: one check with a short real audio fixture and timings.

Host integration (Baton 9cca1e9d) and signed-in pilot acceptance are outside this repository and are not tested here.
