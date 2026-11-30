# Story authoring change request: audio in Fire Door
To: the Mystira Story team, through Jurie, for review before any implementation.
From: the Player audio spec draft (`.kiro/specs/player-audio`). Status: DRAFT. Nothing here changes a schema or a content file.
No Story authoring brief on audio was found. The nearest documents are `.agents/traces/trace-2026-11-28-story-authoring-priority.md` and `.agents/traces/2026-11-28-dev-story-authoring-friction.md` in `mystira-workspace` at b8dae83. They set Story's priorities and describe authoring friction, and say nothing about video or music classification. This request is therefore new guidance, not a change to an existing brief.
## 1. What Fire Door authors must classify or supply now
These need no schema change and can be answered in a note beside the story file.
1. **Each of the two videos** (`opening_video.mp4`, `end_video.mp4`): is its sound `silent`, or does it hold speech, music or effects (any mix)? If it holds speech, in which language? Both files have an audio track (a `soun` track, AAC, about 320 kbit/s), but nobody has said what is in it.
2. **The opening video's captions.** The Afrikaans preview keeps the English sound with Afrikaans text. Confirm that is the intent, and supply the caption text for each language shown.
3. **Narration for scenes.** Fire Door has no `media.audio`. Recorded lines come from a Player demo manifest, not the YAML. Say whether any scene should use a scene recording (`media.audio`) instead of per-line clips.
4. **The smoke alarm.** The narrator line "BEEP! BEEP! BEEP!" in scenes `zoe_s3_07`, `max_s3_11` and `q3` is read by browser speech today. Supply an alarm sound to replace it, and say whether the text should stay as a caption.
5. **Intended music and effects per scene.** Which scenes want music (profile, continuity, ducking), which want an effect, which are meant to be silent, and whether any effect should loop.
6. **The closing video length.** The notes say about 16 seconds. The file measures 12.46 seconds, and so does the opening video. Confirm both are the intended cuts.
7. **File size.** The videos are 24.0 MB and 22.7 MB. Say whether a smaller encode is acceptable for phones.
## 2. What the current YAML can already represent
From `schema/story-schema-2.1.json` (the Player mirror) and the Mystira authoring schema (`apps/admin/ui/src/schemas/story-schema.json`):
- `scenes[].media.audio`: one scene recording, a string or `null`. The Player uses it only when a scene has no `lines`.
- `scenes[].lines[].audio` and `scenes[].task.audio`: a clip per line and per task, strings or `null`. An alarm sound can be supplied as the `audio` of the narrator "BEEP!" line today.
- `scenes[].music`: `profile`, `continuity`, and optional `priority`, `transition_hint`, `energy`, `ducking`. A story-level `music_palette.tracks_by_profile` lists candidate tracks. The Player only passes the profile to the Host.
- `scenes[].sound_effects[]`: `track`, `energy`, `loopable`, all required in the Mystira schema. The Player ignores it.
- `scenes[].narration_timestamps` and `media.timestamps`: word timing for a scene recording.
Explicit `null` is not valid for `music` or (in the Mystira schema) `sound_effects`; omit them.
## 3. What waits for a schema or import change
**Video sound classification (PROPOSAL, needs your decision).** Today `media.video` is a string and nothing says what its sound holds. Mystira ADR 0039 and 0040 define `silent` and `baked_audio` but at b8dae83 neither is in the schema or code, and neither names speech, music or effects. Proposed, as an optional sibling of `media.video`:
```yaml
media:
  video: assets/opening_video.mp4
  video_audio:
    track: baked           # silent | baked
    contains: [speech]     # speech | music | effects; required when baked
    speech_language: en    # required when contains has speech
```
Absent means unclassified, and the Player then treats the video as possibly holding speech: it starts no other voice and asks the Host to pause or duck music. No migration is needed. Alternatives are in `design.md`, Open decision O1.
**Import path gaps found by reading the code.**
- The Core path carries `music`, `music_url`, `sound_effects`, `music_palette` and narration timing from YAML to the request DTO, the response and the PWA model (`SceneParser.cs`, `ScenarioParser.cs`, `ScenarioContentMapper.cs`, `ScenarioContentResponse.cs`).
- The Story Generator `ScenarioFactory.cs` maps media only. `YamlScenario.ToDomainModel()` drops `Music` and `SoundEffects`.
- `lines`, `task` and `auto_advance` appear in no parser, mapper, contract or authoring file searched, and not in the admin authoring schema. Per-line audio therefore has no verified route from uploaded YAML to the Player. Not read: the API endpoint and persistence between DTO and response.
**Questions for Story** (full list with owners in `design.md`):
- How should a loop be stopped? An empty `sound_effects` list does not stop one in the PWA (`SceneAudioOrchestrator.cs` lines 181 to 188).
- How should a line be marked as a sound cue so it is never read by browser speech, and a scene as silent on purpose?
- Should the classification live in `media.video_audio`, in the ADR 0040 object form of `media.video`, or elsewhere?
