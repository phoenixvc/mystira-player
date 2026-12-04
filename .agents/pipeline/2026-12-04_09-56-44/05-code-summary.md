# Code summary: staged-scenes 3.1, `media.shots`

## Implemented
- All plan items 1-9 done. Item 7 (tests) was written after the user approved the test plan, with two additions (Property 6 and focus on load).
- `src/schema/node-base.ts`: exported `NodeCharacterSchema`, `OverlaySchema`; added strict `StepShotSchema`, `StepShot`, `media.shots` (`min(1)`), `isForbiddenMediaScheme`.
- `src/schema/node.ts`: shared `castIssues`; `addShotInvariants` (video with shots, duplicate id, cast limits, `fromLine` rules, `data:`/`blob:` URLs).
- `src/schema/step.ts`: `media.shots` implies `stage.shots@1`; `PLAYER_CAPABILITIES` unchanged (comment updated).
- `src/player/shots.ts` (new): `ShotState`, `reconcileShots`, `advanceByLine`, `resolveShot`, `holdsHotspots`.
- `src/engine/local/compiler.ts`, `LocalEngine.ts`: `SceneStaging.shots`; Step gets `presentation.requires: ['stage.shots@1']` when the node has shots.
- `src/player/Player.tsx`: shot state, cut/re-arm/ref/focus effects, answer guard in `answer()` and `choose()`, shot picture/layers/cast/overlays with shot-scoped keys, failure handling, hotspot hold, `answerable` gating, "Next picture" / "Volgende prent" button, shot announcer, focus attributes.
- `src/schema/fixtures/staged-shots.fixture.ts` (new): invented Step and `shotsStaging(sceneId)`.
- `.kiro/specs/staged-scenes/tasks.md`: 3.1 ticked, S1 bullet rewritten. `docs/kiro-writeup.md`: one paragraph.

## Deviations from the design
- The shot announcer (`data-shot-announcer`) is rendered only when the node has shots (`staged &&`). Reason: existing tests (`Player.readToMe.acceptance`, `ReadalongText.seek`, and one asserting exactly one `[aria-live]`) require unchanged output for nodes without shots, and the design's own rule is that nothing changes without shots. It is placed after the line announcer for the same reason.
- `tapLayerPendingRef` also excludes `hotspotAsChoices` nodes (no tap layer is ever drawn there, so focus need not wait for the picture load).
- "Next picture" sets the focus flag only when the press reaches the last shot (the button stays mounted otherwise).
- Fallback aria-label on a shot node with a failed picture and no poster is the shot's `alt` (design F17).

## Evidence report (plan item 9)
- Capability not reported: `PLAYER_CAPABILITIES` unchanged; a Step with shots is `unsupported` in the Player until S4 and acceptance 5.1. Not re-checked against the full S4 text and tasks 2.x/4/5.1 beyond the design's own reading.
- Additions beyond spec: shots with video invalid, shot `alt` min 1, `.strict()` shots, `data:`/`blob:` rule.
- Acceptance 12: the code follows the design's reading (no tap layer or target before the last shot's picture loads; the labelled list is available meanwhile). equirements.md is not changed in this PR, so the amendment itself is not claimed here.
- Not proved: Host projection, device acceptance 5.2, any shot behaviour in a real browser (custom element, shadow root, axe, tap layer over a real picture); shots are tested under jsdom only. Complete task 5.1 before advertising stage.shots@1.
- Element bundle `dist/mystira-player.js`: 135,989 bytes gzipped (budget 140 kB).
- No protected file changed (`package.json`, `tsconfig*`, vite configs, schema JSON, steering, hooks, README).

## Tests Run
- `pnpm typecheck` -> `$ tsc --noEmit`, exit 0.
- `pnpm test src/schema` (after items 1-2) -> 4 files, 98 passed.
- `pnpm test` first full run -> 2 failed (`Player.readToMe.acceptance`, `ReadalongText.seek`): the new announcer came first among `aria-live` elements. Moved it after the line announcer.
- `pnpm test` second run -> 1 failed (a test expecting exactly one `[aria-live]`). Rendered the announcer only for shot nodes.
- `pnpm test` final -> `Test Files 55 passed (55)`, `Tests 594 passed (594)`.
- `pnpm build` -> succeeded; element `dist/mystira-player.js 587.09 kB, gzip 135.99 kB`.
- `node -e` gzip of `dist/mystira-player.js` -> `135989`.
- `pnpm e2e` -> `57 passed (28.4s)`.

## Item 7: tests (second commit)
- **Defect found by the new tests in commit `aa26e6d`:** `addShotInvariants` and `castIssues` were defined but never called from `addNodeInvariants` (a scripted replace failed on CRLF line endings without reporting it). So none of the D1 shot rules ran in that commit. Fixed in `src/schema/node.ts`; the node rules now apply to Host and LocalEngine Steps.
- New: `src/player/shots.test.ts` (22 tests: reconcile rules 1-5 and `cause`, `advanceByLine` incl. `[A, B(none), C(2)]`, `resolveShot` incl. `[]`, `holdsHotspots`).
- New: `src/player/Player.shots.test.tsx` (36 tests, D2 `vi.mock` seam): what each shot shows, line cuts vs Next picture, no timer cut (fake timers, 10 min), recorded clip end cut, announcer (en/af; absent without shots), no answer route before the last shot (tap layer, list, stage "Nothing here", choices, continue Next), auto-advance consumed, Back on any shot, terminal node, Back/Resume start on shot 1, re-delivery and Host feedback land on the last shot unannounced, stale line index on a new node does not cut and line cuts re-arm, undeclared capability rejected, failures (early shot to poster, poster also failing, layer), **Property 6** (no tap layer over another shot's loaded picture or over the poster after the last picture fails; after load the tap layer's box equals `pictureBox(stage, plate)` for an 800x400 stage and a 1600x1200 plate, and each target sits on its authored spot), **focus** (narrow: list at once; wide: first tap target after load when nothing holds focus; wide with the child on a list spot: focus follows to that same spot's tap target; wide with the child on another control: left alone; continue node: Next; line-driven cut: never moves focus).
- Additions to `src/schema/node.test.ts` (12), `src/schema/step.test.ts` (6), `src/engine/local/LocalEngine.test.ts` (4: shots carried with `presentation.requires`, no `answer`/`local`/`correctId` in the Step, no shots means no presentation, invalid staged shots give `EngineError('server')`).
- Mutation check: with list-focus tracking removed, the "keeps the child on the spot" test fails (1 of 36). The "focus outside the list" test has two guards (the `onFocusCapture` release and the deferred `activeElement` check), so it still passes with only the second guard removed.

### Further deviation (user addition 2)
- The design let focus drop to `body` when the list the child was in is replaced by the tap layer. The approved addition says focus is not taken from where the child put it. `Player.tsx` now records the spot the child focused in the placeholder list (`data-spot` on list and tap buttons, `onFocusCapture` on the player section). When the tap layer replaces the list and focus has fallen to `body`, focus moves to the tap target for that same spot. The same `onFocusCapture` cancels a deferred Next-picture focus as soon as the child focuses anything.

### Tests Run (second commit)
- `pnpm typecheck` -> `$ tsc --noEmit`, exit 0.
- `pnpm test src/player/shots.test.ts src/schema src/engine/local` first run -> 7 failed: 6 in `node.test.ts` (the unwired invariants above) and the LocalEngine test story scene had no lines for `fromLine: 2`. Fixed the wiring and gave the test scene the fixture's four lines.
- `pnpm test src/player/Player.shots.test.tsx` -> 36 passed.
- `pnpm test` -> `Test Files 57 passed (57)`, `Tests 674 passed (674)`.
- `pnpm build` -> exit 0; `dist/mystira-player.js 589.12 kB, gzip 136.53 kB`; `node -e` gzip -> `136526` (budget 140 kB).
- `pnpm e2e` was not rerun for this commit (not asked); the last run was 57 passed on `aa26e6d`.
## Review fixes (code-review.json, CHANGES_REQUESTED)
- F1: ShotState.consumedLine; Next picture records the displayed line, and econcileShots rule 5 skips line-following while that line is still shown, so one press moves one shot. New component test in Player.shots.test.tsx for shots [gate, patch(no fromLine), path(fromLine 2)].
- F2: docs/kiro-writeup.md now says tests were written after the approved test plan.
- F3: ddNodeInvariants on its own line in 
ode.ts.
- F4: task 3.2 ticked; the acceptance 12 claim reworded above.
- N1: trailing newlines added to 
ode.test.ts, step.test.ts.
- N2: isForbiddenMediaScheme stays a partial data:/lob: check; task 1.2/S5 owns the full allowlist and stage.shots@1 stays unadvertised. N4, N5: no change.
### Tests Run (review fixes)
- `pnpm typecheck` -> exit 0.
- `pnpm test` -> `Test Files 57 passed (57)`, `Tests 675 passed (675)`.
- build and e2e not rerun (no build-affecting change beyond the tested sources).

## Review loop 2 (code-review.json, CHANGES_REQUESTED: F1-F5)
- F1: `failedShots` keys are now `JSON.stringify([kind, nodeId, version, shotId, layerId?])` with kind `picture` or `layer`, so ids containing `:` cannot collide. No component regression test added (needs an approved test plan); the key shape is unambiguous by construction.
- F2: `addShotInvariants` rejects `media.shots` on the `story-end` result node (schema test added).
- F3: `isForbiddenMediaScheme` now allows only `https:` and page-relative URLs (rejects `data:`, `blob:`, `http:`, other schemes, `//`). Applied to shot picture, layers, characters and shot overlay narration `audioUrl`. The node poster and node-level media are unchanged (not shot fields; task 1.2/S5 owns the wider allowlist). Stale message assertions updated; `http:` and `//` cases added.
- F4: deferred, not done. Playwright and axe for a staged hotspot scene is acceptance task 5.1; shots stay unreported by `PLAYER_CAPABILITIES`, so no Host can deliver a shot Step to the element yet. Needs an approved test plan first.
- F5: task 3.2 unticked in `.kiro/specs/staged-scenes/tasks.md`, as the plan said. The property tests exist only as example tests (fast-check generated tests are not written).
- F6-F10 non-blocking: no change.
### Tests Run (review loop 2)
- `pnpm typecheck` -> `$ tsc --noEmit`, exit 0.
- `pnpm test` (first run) -> 1 failed (stale `data: or blob:` message assertion in `node.test.ts`); fixed.
- `pnpm test src/schema src/player/Player.shots` -> `Test Files 5 passed (5)`, `Tests 154 passed (154)`.
- `pnpm test` -> `Test Files 57 passed (57)`.
- build and e2e not rerun (no build-config change).
