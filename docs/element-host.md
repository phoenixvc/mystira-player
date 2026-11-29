# Embedding the player

Build with `pnpm build`, then serve `dist/`. The plain HTML host example is at `/element-host.html`; it loads `/mystira-player.js`. The element bundle includes React and its shadow styles, so the host does not load the generated CSS file. React hosts can also import the `Player` export from `src/element/index.ts` in this source repository.

```html
<script type="module" src="/mystira-player.js"></script>
<mystira-player theme="mystira-light" music="host" locale="en" second-language="none" notes="off">
  <div slot="end-cta">Host end action</div>
</mystira-player>
<script type="module">
  const player = document.querySelector('mystira-player');
  player.engine = hostEngine; // Implements startSession, resumeSession and respond.
  player.presentation = { version: 1, pairs: [
    { sceneId: 'gate', lineIndex: 0,
      en: { text: 'Fire', clipUrl: '/clips/fire-en.mp3' },
      af: { text: 'Vuur', clipUrl: '/clips/fire-af.mp3' },
      de: { text: 'Feuer' } }, // optional; no clipUrl means the browser's German voice
  ] };
  player.addEventListener('mp-node-enter', ({ detail }) => updateHostChrome(detail));
  player.start({ activityId: 'story', players: [{ type: 'Profile', profileId: 'selected-profile' }] });
</script>
```

The host supplies the authorized `Engine`, calls `start(request)` after an appropriate user gesture, or calls `resume(sessionId)` with its existing session. `muted` is a Boolean property. `notes="on"` means the host has authorized grown-up notes. The element owns only its scene surface; the host owns authentication, session persistence, page chrome, navigation, awards, music and telemetry. A removed element aborts requests and stops its media; the host should call `resume` after remount.

`presentation` is an optional host-supplied `BilingualPresentationV1` property. Each pair identifies a scene and displayed zero-based line index, exact English and Afrikaans text, and two recorded clip URLs. The active Step's text and audio URL must match one side before Compare appears. Missing, malformed, duplicate or stale pairs leave ordinary playback intact. Optional links use stable IDs and exact UTF-16 `{start,end,text}` spans in each sentence; invalid links are omitted. Optional timing names its clip URL, supplies ordered word spans with millisecond bounds, and needs the host's `verified: true` assertion before moving highlights appear. The host must retain separate evidence of audible review or label provisional demo use clearly. Invalid or unverified timing leaves the pair readable without moving highlights. A host should serve the referenced clips itself; the player never generates or fetches narration from a voice service. `src/element/index.ts` exports the TypeScript record type for source consumers. The element also forwards `locale="af"` to available Afrikaans controls, but its full UI chrome is not yet a complete locale pack.

Timing marked `verified: true` also highlights the active word in ordinary dialogue while its exact recorded clip plays. Pause, mute, line changes and stop clear the highlight. The player also reads `wordTimings` on a Step line that has a recorded `audioUrl`, mapping each word to the line text in order; a missing word or backwards timing disables the highlight for that line. Every highlight is checked against the duration of the clip actually playing: timing whose last word ends more than 100 ms after the clip, or before half of it, is treated as made for a different recording and is not shown. A host claiming pedagogical acceptance must check word boundaries against audible playback and the clip duration; matching a file's metadata duration alone does not establish alignment. The Mummy's Party demo uses product-owner accepted pilot timing while that review remains open. Video has no readalong layer yet.

An optional `soundSpelling` item can name an exact Afrikaans word span, `reviewed: true`, and allowed `ageGroups`. `sound.groups` supplies separate ordered grapheme clips that concatenate to the word, followed by `blendClipUrl` and `wordClipUrl`; `spell` supplies one letter-name clip per letter. Either action can be provided independently. The player omits incomplete actions and hides both outside the specified age groups. The host is responsible for approval evidence behind `reviewed: true`; the bundled Mummy's Party `binne` exercise is enabled only as provisional demo content pending Afrikaans-speaking educator review. The tools appear wherever the Afrikaans line is shown: inside Compare when Afrikaans is the second language, and below the dialogue when Afrikaans is the story language and no second language is chosen. A clip that fails to load or play shows "This sound is not available right now." and resets the control.

## Second language

The Player shows a **Second language** selector whenever the host supplies `presentation` and the scene has no video and is not a check. It starts at **None**, lists the languages other than the story language (English, Afrikaans, German), and the child's choice lasts for the browser session (`sessionStorage` key `mp:second-language`, within the `mp:` prefix the element is allowed to use). The host can set the starting value with the `second-language` attribute (`en`, `af` or `de`; any other value means none), the `secondLanguage` prop on the React `Player`, or `?second=` in the standalone demo. An explicit host value wins when the player starts; without one, the session choice is restored. Compare appears only when the chosen language exists on the current pair.

German is an optional, additive `de: { text, clipUrl? }` entry inside version 1; it does not change the version. Invalid German is dropped on its own and never removes the English/Afrikaans pair, and a German clip must differ from both other clips. Without `clipUrl` the player speaks the text with the browser's `de-DE` speech voice; whether that voice exists, and how it sounds, depends on the device. If the device lists no German voice (checked again when the browser reports its voices), the German replay is disabled and the panel says so. German comparison shows no English–Afrikaans phrase links and no Afrikaans word tools. The bundled Mummy's Party German for the first piece is unreviewed demo text and needs a German speaker's review before it is used as teaching content.

The element emits bubbling, composed `mp-ready`, `mp-node-enter`, `mp-answer`, `mp-complete` and `mp-error` events. `mp-answer` contains the answer **kind** only, never values or participant identity. Treat `mp-complete` as a notification and read authoritative completion and awards from the host session; repeated completion after Back is possible. The current element supports host-owned music (`music="host"`) and English UI chrome (`locale="en"`). Self-owned music, locale packs, typed unsupported-node details and the Blazor bridge remain in later integration work.

The four built-in themes are `manor`, `mystira-light`, `mystira-dark` and `mystira-bright`. The host can override `--mp-bg`, `--mp-surface`, `--mp-text`, `--mp-muted`, `--mp-accent`, `--mp-overlay`, `--mp-radius` and `--mp-glow` on the element. Size the element in host CSS. The player does not change the host URL or install global event listeners.

For the legacy Blazor story bridge and host-owned roll protocol, see [Blazor interop](./blazor-interop.md). Roll is an opt-in host capability; the bundled local demo does not author or resolve rolls.
