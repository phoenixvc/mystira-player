# Requirements Document

## Introduction

This spec adds a shot clock to the Player: a way for a staged scene to cut between its shots on time, and to tell the Host when timed cues fall due. Until now the Player has had no notion of time within a scene. Shots were to change only when the displayed line changed or the child pressed Next shot (staged-scenes requirement 4.4, Open decision S1), and a `Step` carries no cue timing at all (staged-scenes requirement 9).

The clock is for presentation only. It never puts the child under time pressure. It runs only across non-interactive shots, stops at any decision and waits there indefinitely, and the child can always pause it and replay what it showed. It follows the narration when a recorded clip governs the sequence, so pictures never run ahead of speech. The Host keeps owning effects and music; the clock tells it when a cue falls due and the Player plays nothing new.

**Status: draft requirements for review. The [draft design](./design.md) answers C1 to C3 and C5, records the owners' answers to C4, C6 and C8, and lists the amendments it proposes to these requirements. Only the Silent_Sequence narrowing is applied so far; the rest are not applied yet.** Changing S1 and adding the `stage.clock@1` Capability are **PROPOSALS** until the Story owner and the product owner accept them. Until then the Player keeps the line-bound and Next-shot behaviour of staged-scenes requirement 4.4, and nothing here changes what ships.

### Sources and status labels

- Player `dev` at `8b65da06587eab477d68d52065565d0d36ee9365` (PR #82), read on 2026-12-04: `src/player/Player.tsx`, `src/voice/NarrationPlayer.ts`, `src/voice/foregroundAudio.ts`, `src/element/mystira-player.tsx`, `src/schema/step.ts` (`stage.shots@1` is not yet a supported Capability).
- The Player specs [staged scenes](../staged-scenes/requirements.md) (requirements 3, 4, 5, 9, 11 and 13), [Player audio](../player-audio/requirements.md) and [Read to Me pilot](../read-to-me-pilot/requirements.md), whose highlight follows the clip's `currentTime` "with no free-running timer".
- Product owner rulings in this session, 2026-12-04, on what "no timers" means, what the first clock drives, its time source, and where this spec lives.
- Stage's proposed audio and video cue contract, `mystira-workspace` #5699 at `57357d5ad12ba8c102294a534ab636d07dcf09e3`, Story's decision on it (comment 7401639610) and the Player's playback-semantics reply (comment 7401724850).
- Each requirement title carries a label. **Recommendation** means this draft proposes the behaviour. **Open decision** means a named owner must decide first (see the list at the end), and the criteria use WHERE clauses until then. **PROPOSAL** marks a new `Step` field, Capability or Element interface that does not exist yet.

## Glossary

- **Player**, **Host**, **Step**, **Shot**, **Cut**, **Capability**, **Unsupported_State**: as in the staged-scenes spec.
- **Shot_Clock**: The Player's position in a Sequence, in milliseconds from the Sequence's start. It is a value the Player reads from its Time_Source, never a deadline.
- **Sequence**: The run of Shots in one node that the Shot_Clock may cut between, from the node's first Shot to its Decision_Point.
- **Decision_Point**: The node's last Shot, where the child answers its interaction or, for a node with no interaction, presses Next. Interactions apply only there (staged-scenes requirement 4.5). The Shot_Clock never passes it.
- **Cut_Time**: The Shot_Clock position at which a Sequence moves to its next Shot.
- **Cue**: A Host-owned sound effect or music event, projected by the Host as an opaque cue ID and a Shot_Clock position. The Player never receives its media.
- **Time_Source**: What the Shot_Clock reads. Either the Governing_Clip or the Silent_Clock.
- **Governing_Clip**: A recorded narration clip, played through the narration layer, whose playback position drives the Shot_Clock.
- **Silent_Clock**: The Time_Source of a Silent_Sequence. Its implementation is settled in design (Open decision C1).
- **Silent_Sequence**: A Sequence played without its Governing_Clip, because narration is off, the Player is muted, or the clip failed. In the first version every Sequence names a Governing_Clip, and a Silent_Sequence is a child-started mode of that same valid, clip-bound Step, never an authored clipless Step. A Sequence authored with no recorded clip is invalid until a separate Step shape and Story contract are agreed (design rule R3; asked for in the Story, Host and Stage reviews and confirmed by Story).
- **Time_Pressure**: Anything that makes the child act within a time: an answer deadline, an automatic submission, a countdown, lost progress, or information the child needs that disappears before they can revisit it.

## Requirements

### Requirement 1: Proposal gate and default behaviour (PROPOSAL; Open decision S1)
**User Story:** As the product owner, I want the shot clock to stay off until Story and I accept it, so that nothing timed reaches a child by accident.
#### Acceptance Criteria
1. THE Player SHALL run the Shot_Clock only for a Step node that requires the Capability `stage.clock@1` (PROPOSAL) in `presentation.requires` and also carries Shots under `stage.shots@1`.
2. WHERE a Step does not require `stage.clock@1`, THE Player SHALL change Shot only as staged-scenes requirement 4.4 allows today: when the displayed line changes, or when the child presses Next shot.
3. IF a Step requires `stage.clock@1` and the Player does not support it, THEN THE Player SHALL show the Unsupported_State (staged-scenes requirement 3.2) and SHALL NOT fall back to untimed playback of that Step.
4. IF a Step requires `stage.clock@1` without `stage.shots@1`, THEN THE Player SHALL treat the Step as invalid (staged-scenes requirement 1.5).
5. THE Player SHALL NOT report `stage.clock@1` as supported until the Story owner and the product owner have accepted the S1 change and this spec's design has been reviewed.

### Requirement 2: No time pressure (Recommendation; product principle "No timers", as ruled on 2026-12-04)
**User Story:** As a child, I want to take as long as I like at every choice, so that the story never hurries me or takes anything away.
#### Acceptance Criteria
1. THE Shot_Clock SHALL NOT submit an Answer, including `continue`, and SHALL NOT advance past a Decision_Point.
2. WHEN a Sequence reaches its Decision_Point, THE Player SHALL stop advancing the Shot_Clock and SHALL wait at that Shot indefinitely until the child acts.
3. THE Player SHALL accept an answer only on the Decision_Point Shot, and only once that Shot is shown (staged-scenes requirement 4.5).
4. THE Player SHALL NOT show a countdown, a remaining-time bar or any other display of time left.
5. WHILE the Shot_Clock is paused or stopped, THE Player SHALL keep the current Shot and its text on screen with no time limit.
6. THE Player SHALL let the child see every Shot of a Sequence again with Replay (requirement 5), so that nothing the child needs disappears before they can revisit it.
7. THE Shot_Clock SHALL NOT change any session progress, and a Shot reached by the clock SHALL NOT count as an answer.

### Requirement 3: A recorded clip governs the time (Recommendation)
**User Story:** As a child, I want the pictures to change with the story as it is read to me, never ahead of the voice, so that what I see matches what I hear.
#### Acceptance Criteria
1. WHILE a Governing_Clip governs a Sequence, THE Shot_Clock SHALL be derived from that clip's playback position, and SHALL NOT come from a separate clock running alongside it.
2. WHILE the Governing_Clip is paused, buffering, stalled, blocked or failed, THE Shot_Clock SHALL NOT advance.
3. THE Player SHALL show, at every moment, the Shot whose span contains the current Shot_Clock position, so that the Shot on screen is a function of the clip's position. A seek within the clip (for example a Read to Me word tap) SHALL move to the matching Shot, backwards as well as forwards.
4. THE Shot_Clock SHALL never show a Shot whose Cut_Time the Governing_Clip has not yet reached.
5. WHERE the Governing_Clip ends before the Sequence's last Cut_Time, THE Player SHALL behave as the design decides (Open decision C2), and SHALL NOT keep cutting on a parallel clock.
6. IF the Governing_Clip is blocked (the browser refused to start it), THEN THE Player SHALL hold the current Shot and SHALL offer that clip's existing Play action, which starts the clip again under the gesture rules. WHEN the clip then plays, THE Shot_Clock SHALL follow it from its position.
7. IF the Governing_Clip fails, THEN THE Player SHALL follow the Player audio spec's failure rules for that clip (its line stays as silent text), SHALL hold the current Shot, SHALL keep Next shot available, and SHALL NOT offer the clip's Play action or any other control that requests the failed clip again.
8. WHERE the child may continue a Sequence whose Governing_Clip failed as a Silent_Sequence, THE Player SHALL offer that as a separate, explicit control with its own label, distinct from any clip Play action. Pressing it SHALL start the Silent_Clock from the current position under requirement 4, and SHALL NOT request the failed clip. The label wording is settled in design.
9. THE Player SHALL keep its one-foreground-source rule: the Shot_Clock SHALL NOT start, resume or restart a clip that the foreground arbiter refused.

### Requirement 4: Silent sequences start only on Play (Recommendation)
**User Story:** As a child with narration off, I want to start the pictures myself and stop them when I like, so that nothing moves until I ask.
#### Acceptance Criteria
1. WHERE a Sequence is a Silent_Sequence, THE Player SHALL show its first Shot and SHALL NOT advance until the child presses a Play control for that Sequence.
2. THE Player SHALL NOT start a Silent_Sequence because of any other gesture, including the gesture that unlocks audio, a tap on the picture, a key press or a click elsewhere on the page.
3. WHILE a Silent_Sequence runs, THE Player SHALL offer Pause; WHILE it is paused, THE Player SHALL offer Resume; and THE Player SHALL offer Replay whenever the Sequence has started.
4. BEFORE Play is pressed, THE Player SHALL keep offering the Next shot control of staged-scenes requirement 4.4, so the child can step through the Shots by hand instead.
5. WHEN the child turns narration on during a Silent_Sequence, THE Player SHALL NOT restart or jump the Sequence; the change takes effect as the design decides (Open decision C3).
6. THE Silent_Clock's implementation, and what it does at the end of the last Shot, SHALL be settled in the design (Open decision C1).

### Requirement 5: Pause, Resume, Replay and visibility (Recommendation)
**User Story:** As a child, I want to stop and start the pictures and see them again from the beginning, so that I can keep up.
#### Acceptance Criteria
1. WHILE the Shot_Clock runs, THE Player SHALL offer a Pause control, so that the moving presentation meets WCAG 2.2 Success Criterion 2.2.2 (Pause, Stop, Hide).
2. WHEN the child presses Pause, THE Player SHALL pause the Time_Source, and the Shot_Clock SHALL stop at its current position.
3. WHEN the child presses Resume, THE Player SHALL continue from the same position and the same Shot.
4. WHEN the child presses Replay, THE Player SHALL return to the Sequence's first Shot and position 0. With a Governing_Clip, Replay SHALL restart the clip through the foreground arbiter.
5. WHEN the document becomes hidden, THE Player SHALL pause the Shot_Clock. WHEN it becomes visible again, THE Player SHALL NOT resume by itself; the child resumes, as the narration layer does today.
6. WHEN the Host calls `pauseNarration()` (Element interface, as shipped) while a Governing_Clip governs the Sequence, the clip pauses, and so THE Shot_Clock SHALL pause with it. `pauseNarration()` SHALL keep its shipped behaviour and SHALL NOT be extended to pause, stop or start a Silent_Sequence. How a Host pauses or stops a Silent_Sequence SHALL be settled in the design with the Host owner (Open decision C8).
7. WHEN the Player is muted, THE Sequence SHALL become a Silent_Sequence from that point and SHALL pause until the child presses Play; muting SHALL NOT make the clock run on without the narration.
8. THE Pause, Resume, Play and Replay controls SHALL be reachable by keyboard, SHALL carry visible text labels in the Player's locales, and SHALL meet WCAG 2.2 AA.

### Requirement 6: Back, resume and scene changes (Recommendation)
**User Story:** As a child, I want going back or coming back later to start the scene cleanly, so that I am never dropped into the middle of something.
#### Acceptance Criteria
1. WHEN the child goes Back to a node, or a session resumes on it, THE Player SHALL show the first Shot and position 0, stopped (staged-scenes requirement 4.6), and SHALL NOT require the Host to remember a Shot or a clock position.
2. A resumed Sequence SHALL start again only under requirement 3 (narration after the audio gesture) or requirement 4 (Play).
3. WHEN the node changes, THE Player SHALL stop the Shot_Clock and emit no further Cue events for the old node.
4. WHEN the Host returns `notFound` for the session, THE Player SHALL stop the Shot_Clock with all audio, speech and video (staged-scenes requirement 11.3).

### Requirement 7: Cue events to the Host (PROPOSAL Element event; Recommendation)
**User Story:** As a Host developer, I want to know when a timed cue falls due and when the presentation pauses or stops, so that my effects and music stay in step with the pictures.
#### Acceptance Criteria
1. WHEN the Shot_Clock passes a Cue's position during forward playback, THE Element SHALL dispatch a bubbling, composed `mp-cue` event (PROPOSAL) whose detail is `{ sessionId, nodeId, cueId, atMs }`, at most once per pass.
2. WHEN the Shot_Clock starts, pauses, resumes, replays, reaches its Decision_Point, or stops, THE Element SHALL dispatch an `mp-clock` event (PROPOSAL) whose detail is `{ sessionId, nodeId, state, atMs }`, so that the Host can pause or stop its own effects and music.
3. WHEN the Shot_Clock position jumps instead of playing on (a seek within the Governing_Clip, a Replay, or a reset to position 0), THE Element SHALL dispatch `mp-clock` with state `seeked` (PROPOSAL) and detail `{ sessionId, nodeId, state: 'seeked', fromMs, atMs }`, before any Cue event at the new position.
4. WHEN the Host receives `seeked`, THE Host SHALL stop or reconcile any effect or music it started for a Cue in the current Sequence, so that nothing keeps playing for a moment the child is no longer at. The exact rule (stop, fade, or let a short one-shot finish) SHALL be agreed with the Host owner (Open decision C4).
5. THE Player SHALL NOT request, preload, schedule or play the media of any Cue, and SHALL keep the Player audio spec's ownership rules (requirements 1.2 and 1.5): effects and music stay with the Host.
6. THE Player SHALL NOT dispatch `mp-cue` before the Sequence has started, while it is paused or hidden, or for a Cue positioned after the Decision_Point.
7. Cue and clock event details SHALL carry no answer, score, child identity or media URL.
8. Whether a Cue is dispatched again after Replay or after a backward seek SHALL be settled in the design with the Host owner (Open decision C4).

### Requirement 8: Cuts and reduced motion (Recommendation)
**User Story:** As a child who is sensitive to motion, I want cuts without transitions, so that the pictures change without anything sliding or fading.
#### Acceptance Criteria
1. AT every Cut, THE Player SHALL replace the picture, Layers and cast at once, with no interpolation, as staged-scenes requirement 4.3 already requires.
2. UNDER `prefers-reduced-motion: reduce`, THE Player SHALL make every Cut an instant change with no transition animation, and SHALL keep every Cut_Time unchanged: reduced motion SHALL NOT speed up or shorten the Sequence.
3. WHERE the design announces Shot changes to assistive technology (Open decision C5), the announcement SHALL NOT interrupt narration and SHALL NOT repeat on every frame.

### Requirement 9: Timed Step fields and validation (PROPOSAL Step fields; Recommendation)
**User Story:** As a Host developer, I want the timed fields to be strict, so that a bad projection is rejected rather than played wrongly.
#### Acceptance Criteria
1. THE Step SHALL carry Cut_Times and Cues only under `stage.clock@1`, in a shape the design defines (Open decision C6).
2. IF a Cut_Time or Cue position is not a finite number, is negative, is out of order, or falls outside its Sequence, THEN THE Player SHALL treat the Step as invalid (staged-scenes requirement 1.5), and SHALL NOT clip, sort or guess.
3. IF a Step binds Cut_Times to a Governing_Clip, THEN that clip SHALL be one of the node's speaker-bound line, task or question clips (staged-scenes requirement 13.13), and the binding SHALL name it.
4. THE Step SHALL carry no timed Hotspot, no Hotspot on a Shot before the Decision_Point, no keyframe motion (staged-scenes requirements 5.1 and 8.4), and no trim, gain or loop for any clip (staged-scenes requirement 9.2).

### Requirement 10: Scope boundaries (Recommendation)
**User Story:** As a reviewer, I want the clock's limits stated, so that it is not mistaken for an animation or audio engine.
#### Acceptance Criteria
1. THE Shot_Clock SHALL drive Cuts and Cue events only. It SHALL NOT drive keyframe motion (Open decision S2), word highlighting (which keeps following the clip under the Read to Me pilot), or audio playback.
2. THE Player SHALL make no claim of frame-accurate synchronisation between the Shot_Clock, narration, video and Host audio (staged-scenes requirement 5.4).
3. A node whose media is a video SHALL NOT use the Shot_Clock in the first version; the video governs itself as it does today.
4. Nothing in this spec SHALL change the behaviour of a Step that does not require `stage.clock@1`.

### Requirement 11: Tests and evidence (Recommendation)
**User Story:** As the product owner, I want proof that the clock never hurries the child, so that I can accept it.
#### Acceptance Criteria
1. THE Player SHALL have unit tests, with a fake Time_Source, for: Cuts following a Governing_Clip's position, including a backward seek; no advance while the clip is paused, blocked or failed; a blocked clip offering its Play action while a failed clip offers no retry, and the separate silent-sequence control after a failure; `seeked` dispatched before any Cue at the new position; a stop at the Decision_Point with no Answer submitted; a Silent_Sequence that does not start on an unrelated gesture and does start on Play; Pause, Resume and Replay; a hidden document pausing the clock without resuming on return; mute; Back and resume returning to the first Shot; and the Cue and clock events.
2. THE Player SHALL have Playwright checks in the built Element, with axe on every state, for a narrated Sequence, a Silent_Sequence and reduced motion, using synthetic Shots, clips and plates only.
3. THE tests SHALL show that a Step without `stage.clock@1` behaves exactly as before.
4. Headless results SHALL be reported as Player evidence only, never as device or product acceptance.

## Open decisions

| ID | Decision | Owner | Until decided |
|---|---|---|---|
| S1 | Change staged-scenes S1 from "never timed" to "timed by the Shot_Clock under `stage.clock@1`, within this spec's limits". | Product owner with the Story owner | PROPOSAL. Line-bound or Next shot only |
| C1 | Silent_Clock implementation (for example an elapsed-time accumulator read on animation frames that pauses with the document) and its behaviour at the end of the last Shot. | Player owner, in design | No Silent_Sequence runs |
| C2 | What happens when a Governing_Clip ends before the last Cut_Time: hold the Shot with Next shot offered, or hand over to the Silent_Clock only after an explicit Play. | Player owner, in design | Hold the current Shot |
| C3 | How turning narration on or off mid-Sequence changes the Time_Source. | Player owner, in design | Pause at the current position |
| C4 | How the Host stops or reconciles an effect or music already playing when the clock jumps (`seeked`), and whether Cue events repeat after Replay or a backward seek. | Player owner with the Host owner | On `seeked`, the Host stops every effect it started for the current Sequence; Cue events repeat after Replay only, never after a seek |
| C5 | Whether, and how, Shot changes are announced to assistive technology. | Player owner, in design | No announcement beyond the Shot picture's `alt` |
| C6 | The Step shape for Cut_Times, Cues and the Governing_Clip binding, including how a Sequence that spans several lines combines their clips into one position, and how the Host projects them from Stage's cue contract (#5699). | Player owner with the Host owner and Stage | No timed fields in a Step |
| C7 | `stage.clock@1` naming and its place in the Capability list (staged-scenes S4). | Player owner with Spec 6 | Not reported as supported |
| C8 | How a Host pauses or stops a Silent_Sequence, given that `pauseNarration()` keeps its shipped behaviour and governs clips only. | Player owner with the Host owner | The Host cannot pause a Silent_Sequence; only the child's controls can |

## Proposed clarification to the product principle (for review only)

`.kiro/steering/product.md` line 38 is a protected file and is **not changed** by this spec. Proposed replacement line, for the product owner to accept or reject:

> - No timers, no failure sounds, no lost progress. "No timers" means no time pressure: no answer deadline, automatic submission or lost progress, and nothing the child needs disappears before they can revisit it; optional, pausable playback may cut between non-interactive shots.

The line covers narrated playback, which may start through enabled narration, as well as silent playback. The requirements keep the stricter rule for silent sequences: they start only on an explicit Play (requirement 4).
