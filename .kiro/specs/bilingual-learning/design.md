# Spec 8: Design

## Existing slice and ownership

The demo supplies an optional English/Afrikaans pair lookup to `Player`; `LanguageExplorer` renders the comparison and its static replays. Mummy's Party builds the lookup from authored content and an exact-clip timing manifest. The [task 0 contract review](contract-review.md) inventories the first-piece clips. The versioned host record is implemented, but this is not educator acceptance. The Engine still owns the current Step and progression; the learning layer observes its scene and line and cannot submit an Answer.

The data path for the reusable design is:

```text
authored language resources -> host or Engine presentation adapter
                           -> optional pair for current Step and line
                           -> comparison, phrase, readalong controls
story Answer and transition -> Engine only
```

## Presentation contract

The frozen technical version 1 presentation record is keyed by scene ID and line index. It contains each locale's exact displayed text and static clip identity, curated phrase spans with a shared connection ID, and optional timing data tied to the clip. Validate lengths, span boundaries, uniqueness and resource references at import. At render, compare the record with the active Step text and clip identity; a mismatch suppresses the relevant layer. The host may supply records without depending on Mummy's Party fixture code. Host data is the first reusable source; a later Story YAML representation would be mapped into it by an adapter. The optional `soundSpelling` extension within version 1 requires `reviewed: true`, an exact Afrikaans word span, allowed age groups, and separate sound-group, blend, whole-word and letter-name clip URLs. Invalid or incomplete actions are omitted without suppressing comparison. Mummy's Party supplies a provisional `binne` exercise for demo; educator review remains open. Breaking contract changes require a new version.

Only one audio owner plays at a time. Starting a comparison replay stops scene narration; closing the panel or moving to another line or scene cancels playback and clears the highlight. Replay never calls `Engine.answer` or `Engine.next`. Mute and failed playback preserve readable text and normal navigation. Opening video stays outside pair lookup until paired clips and timing have their own verified mapping.

## Layer layout

Keep story dialogue and interaction controls in their existing places. Place the optional comparison control below the scene/dialogue area, with two language-labelled replay cards. Expanding a curated phrase gives one connection at a time using a visible connection symbol, text label and focus treatment. Do not draw arrows over artwork or target regions. On narrow screens, stack the language cards and keep the story's Next/choice controls reachable without scrolling through a long exercise.

## Timing and later learning tools

Use recorded clip time as the source for readalong. A timing record binds the scene, line, locale, exact text and clip identity; highlight only while the corresponding clip is active. Generic dialogue reads validated host timing from the active pair, updates from `HTMLAudioElement.currentTime`, and clears on pause, stop, mute and line change. Validate monotonic non-overlapping ranges inside clip duration where duration is known. The existing `narration_timestamps` authoring field is schema validated but remains outside this host record; its current shape lacks explicit clip identity and an audible-verification flag. Video remains separate. The product owner accepted the four exact Mummy pilot timing records for a provisional demo, so readalong is enabled for those clips only. Audible word-boundary and educator review remain open before expanding coverage or claiming teaching acceptance.

Sound it out plays host-supplied grapheme-group clips in order, a separate blend clip, then the whole-word clip. Spell plays letter-name clips independently. Both use an age-scoped host record and the same stop/mute lifecycle as comparison replay. The Mummy fixture enables the provisional `binne` set for demo; an Afrikaans-speaking educator has not approved it. Sentence building still requires authored cards, accepted order and explanation. These optional exercises do not change the Engine's fire-safety check state.

## Verification boundary

Task 0 first records current demo evidence and gets product, Afrikaans-speaker and educator decisions on phrases and pronunciation. Implementation tasks then establish the reusable contract, extend verified readalong, and add reviewed exercises one layer at a time. Tests cover pure validation and playback lifecycle; a browser pass checks both child paths, desktop and narrow layouts, keyboard, mute and reduced motion. Report implementation, pedagogical review and host acceptance separately.
