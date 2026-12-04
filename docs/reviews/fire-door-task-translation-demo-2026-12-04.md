# Fire Door provisional task translations

The dev demo binds eight task instructions to exact scene IDs and English `task.text` values from Player `origin/dev` at `864c6ff`. The lookup returns only text. The five languages are Afrikaans, German, Mexican Spanish, French and isiZulu. The UI labels this copy as a provisional demo translation pending review.

Source packets are the five `fire-door-*-first-demo-translation-proposed-2026-12-04.csv` receipts in the isolated Story worktrees. Every entry was copied from a `field_path=task.text` row. No private MP3, clip URL, voice, or synthesized fallback is bound by this slice. A changed English task, missing scene, or unlisted task returns no translation.

The screenshot scenes `spot_corner`, `spot_backdoor`, and `spot_lights` have no corresponding task rows in those packets. They show no second language until Story supplies exact per-scene translations. Twenty-seven current Player tasks remain outside the eight-row packet.

For Story to extend coverage, provide a versioned receipt with scene ID, `task.text` field path, exact source English, locale, translated text, speaker, review status, and an explicit decision on whether task narration is required. Audio requires a separate immutable clip pin, speaker and text match, rights, authorized delivery, and audible acceptance. Dialogue comparison uses a different `sceneId + lineIndex + exact text/audio` contract; these task rows do not imply translated dialogue or a whole localized lesson.
