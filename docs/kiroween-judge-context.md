# Mystira Player: judge context

*Draft for Jurie's review, 4 December 2026. This accompanies the [chronological Kiro writeup](./kiro-writeup.md); it is not the hackathon submission.*

## What to try

The [live Player demo](https://dev.player.mystira.app/) runs without an account or a private service. Start with Pumpkin Gate: switch between the two invented demo children, then try its lesson and shared check. The [public repository](https://github.com/phoenixvc/mystira-player) includes the source, demo content, local run instructions, and `.kiro` work. A separate `?story=mummys-party` route previews a **draft** fire-safety story; it is not an approved or published Mystira lesson.

Mystira existed before Kiroween. Its educational concept, some authored story material, characters, pictures, audio, and content format preceded this public Player repository, created on 24 November 2026. The standalone Player implementation was built in this repository during the contest period. Code is Apache-2.0; the [NOTICE](../NOTICE) reserves rights in story content, preview media, names, and marks. This distinction matters when assessing what was made for the entry.

## Why a separate Player

The existing Mystira app and lesson prototypes were tied to their hosts. The hackathon provided a reason to extract one child-facing renderer into a public, runnable application and embeddable custom element. A host or local demo engine decides the next **Step**; the Player presents that Step, handles input and media, and reports the action. This lets the public demo run from bundled, invented content while the same interface can later receive decisions from private Mystira services. The extraction makes the boundary testable: the Player should not need a child profile, scoring rules, or story-generation logic to render a lesson.

## Public work you can inspect

| Evidence | What it demonstrates |
| --- | --- |
| [#14](https://github.com/phoenixvc/mystira-player/pull/14) and [#28](https://github.com/phoenixvc/mystira-player/pull/28) | The initial renderer and a playable story demo, beyond a static concept screen. |
| [#47](https://github.com/phoenixvc/mystira-player/pull/47) and [#52](https://github.com/phoenixvc/mystira-player/pull/52) | Narration controls, Read to Me acceptance tests, and a browser and accessibility test harness. |
| [#73](https://github.com/phoenixvc/mystira-player/pull/73) and [#77](https://github.com/phoenixvc/mystira-player/pull/77) | A stricter host Step boundary: validate capabilities and feedback; preserve explicitly silent lines and hold unresolved speech. |
| [#80](https://github.com/phoenixvc/mystira-player/pull/80), [#81](https://github.com/phoenixvc/mystira-player/pull/81), and [#82](https://github.com/phoenixvc/mystira-player/pull/82) | Fix a stale speaker picture, validate tap regions at their shared input boundary, and align targets to the painted picture across different image proportions. |

For the latest merged Player change, #82 passed 594 unit tests and seven gate tests; its CI passed. The browser suite passed 56 of 57 in a full run, with one intermittent contrast failure that also appeared on the base branch and passed alone. The deployed site served the #82 bundle, and a live party-table check found four targets aligned to its painted picture. Those checks establish the public Player behavior described here; they do not validate a private Host Release or a published Fire Door lesson. [#71](https://github.com/phoenixvc/mystira-player/pull/71) is a merged staged-scenes **contract**, not a shipped staged-scene runtime. A proposed shot clock is still a draft requirement, not a Player capability.

## The private system behind the boundary

The following work is in private Mystira repositories, so judges cannot inspect it through this public link. It explains the intended integration, not extra functionality claimed for this entry:

```text
Story authoring and media records → Stage scene composition and tap bounds
                → Host validates and projects an approved Release
                → Step contract → public Player
```

Story is working toward pinned, private media versions and separate rights decisions for staff preview and child playback. Stage has a tap-measurement editor, but its Story mounting and saved-draft acceptance are still in progress; its audio/video cue work is a proposal. Host has tested a narrow, fail-closed synthetic mapping from an exact camera plate and bound set to a Player image and hotspots. It has no active publication route for that mapping. The real Fire Door story and audio have not passed the complete conversion, authorized-serving, Release, and runtime gates. None of those private drafts are needed to run the bundled public demo.

### Private integration milestones, checked 4 December 2026

These PR numbers identify **internal work unavailable to judges**. A merge here is a source milestone, not evidence that a public Player feature or child-facing release is live.

| Internal PR | Milestone | Status |
| --- | --- | --- |
| #5666 | Story validates the Fire Door delivery-v1 shape against Stage v2. | Merged; it does not publish a lesson. |
| #5667 | Host accounts for authored Story fields in a synthetic, fail-closed Step preview. | Merged; complete playable conversion remains open. |
| #5695 | Stage measures tap bounds on a pinned camera plate. | Merged editor; Story mounting and saved-draft acceptance remain pending. |
| #5696 | Story validates private scene-media usages on draft writes. | Open for review; not merged or deployed. |
| #5698 | Story's private media custody and rights foundation. | Dormant draft; serving and activation remain blocked on separate gates. |
| #5700 | Host tests an exact camera plate and final-shot bound set in a synthetic Release projection. | Draft; no route is active. |

There is no active private Release projection route or Story-managed media serving path for this handoff. In the tap contract, Stage, Story, and Kiro checked that bounds pin the same plate the child sees; Host then tested that mismatched, stale, or unauthorized inputs produce no playable projection. Story and security owners still govern the rights and serving decisions.

## How the agents worked

Kiro used versioned [specs and steering](../.kiro/) for Player behavior, and the [Kiro writeup](./kiro-writeup.md) records the sequence, corrections, and specific uses of specs, hooks, and MCP tools. Other agents reviewed Story, Stage, Host, security, and test boundaries in their own repositories. A shared Baton task graph, short leases, isolated Git worktrees, and written traces kept ownership and handoffs visible. PRs were checked at their exact heads, reviewed, and merged through the queue; deployment and served-bundle checks were recorded separately from source tests.

The workflow included corrections in public: #80's first browser test had used a stale build, so the final before/after evidence came from clean builds. During #81, Kiro withdrew an incorrect claim about existing hotspot validation after a broader test showed it already worked. The final change focused on the uncovered region consumers. These are examples of agents revising a claim when the running code disagreed with it, with human decisions retained for product scope and publication.

## Before submission

- **[Jurie: add the final demo-video URL and a short viewing path.]** The video should distinguish Pumpkin Gate's runnable demo from the draft Mummy's Party preview.
- **[Jurie: confirm this pre-existing-work disclosure and the exact submission category.]** The current [PRD](./prd.md) names Costume Contest.
- **[Jurie: confirm any private-work wording approved for public disclosure.]** This draft deliberately links only to public evidence.

The [Kiroween rules](https://kiroween.devpost.com/rules) require a public app, open-source repository with `.kiro`, and a short demo video. The submission and judging outcome are still to be determined.
